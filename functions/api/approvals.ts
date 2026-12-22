import { getAuthenticatedUser, jsonResponse, randomHex, sha256Hex, type SaasEnv } from '../_lib/saas';

interface ReviewRow {
  version: number;
  title: string;
  text: string;
  permission: 'read' | 'comment' | 'review';
  brand: string;
  logo: string;
  createdAt: number;
  expiresAt: number;
  revokedAt: number | null;
  decision: 'approved' | 'changes' | null;
  decidedAt: number | null;
  comments_json: string;
}

const columns = `version, title, article_text AS text, permission, brand, logo,
  created_at AS createdAt, expires_at AS expiresAt, revoked_at AS revokedAt,
  decision, decided_at AS decidedAt, comments_json`;

// Keep the validity check inside the write. A concurrent decision, revocation
// or replacement must make a response to an older snapshot fail atomically.
const active = `token_hash = ? AND revoked_at IS NULL AND expires_at > ?
  AND version = (SELECT MAX(v.version) FROM editorial_approvals v
    WHERE v.user_id = editorial_approvals.user_id AND v.article_id = editorial_approvals.article_id)`;

function present({ comments_json, ...row }: ReviewRow) {
  return { ...row, comments: JSON.parse(comments_json) };
}

function fail(error: string, status = 400) {
  return jsonResponse({ error }, status);
}

async function publicAction(db: D1Database, body: Record<string, unknown>) {
  const { token, action, kind, start, end } = body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return fail('Liên kết không hợp lệ.');
  const hash = await sha256Hex(token);
  const row = await db
    .prepare(`SELECT ${columns} FROM editorial_approvals WHERE ${active}`)
    .bind(hash, Date.now())
    .first<ReviewRow>();
  if (!row) return fail('Liên kết đã hết hạn, bị thu hồi hoặc được thay bằng phiên bản mới.', 410);
  if (action === 'open') return jsonResponse({ review: present(row) });

  if (kind !== 'comment' && kind !== 'approved' && kind !== 'changes') return fail('Phản hồi không hợp lệ.');
  if (row.decision) return fail('Phiên bản này đã có quyết định. Hãy tải lại trang.', 409);
  if (row.permission === 'read' || (row.permission === 'comment' && kind !== 'comment')) {
    return fail('Liên kết này không cấp quyền thực hiện thao tác đó.', 403);
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (!name || name.length > 80) return fail('Hãy nhập tên người phản hồi (tối đa 80 ký tự).');
  if (note.length > 1500 || (!note && kind !== 'approved'))
    return fail('Hãy nhập nhận xét từ 1 đến 1.500 ký tự.');
  if (start !== undefined || end !== undefined) {
    if (
      typeof start !== 'number' ||
      typeof end !== 'number' ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end > row.text.length ||
      end <= start ||
      end - start > 500
    ) {
      return fail('Hãy chọn tối đa 500 ký tự trong bài viết.');
    }
  }

  const now = Date.now();
  const comment = JSON.stringify({ kind, name, note, start, end, at: now });
  const decision = kind === 'comment' ? null : kind;
  const updated = await db
    .prepare(
      `UPDATE editorial_approvals
     SET comments_json = json_insert(comments_json, '$[#]', json(?)), decision = ?, decided_at = ?
     WHERE ${active} AND decision IS NULL AND (? IS NOT NULL OR json_array_length(comments_json) < 50)
     RETURNING ${columns}`,
    )
    .bind(comment, decision, decision ? now : null, hash, now, decision)
    .first<ReviewRow>();
  if (!updated) return fail('Liên kết đã thay đổi hoặc đã đủ 50 nhận xét. Hãy tải lại trang.', 409);
  return jsonResponse({ review: present(updated) });
}

async function handle(request: Request, env: SaasEnv) {
  const db = env.DB;
  if (!db) return fail('Dịch vụ duyệt bài chưa sẵn sàng.', 503);
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return fail('Nguồn yêu cầu không hợp lệ.', 403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) {
    return fail('Yêu cầu cần định dạng JSON.', 415);
  }
  if (Number(request.headers.get('Content-Length')) > 512_000) return fail('Dữ liệu quá lớn.', 413);
  const body = await request.json<Record<string, unknown>>().catch(() => null);
  if (!body || typeof body !== 'object') return fail('Dữ liệu không hợp lệ.');
  const { action, articleId } = body;
  if (action === 'open' || action === 'respond') return publicAction(db, body);

  const user = await getAuthenticatedUser(request, env);
  if (!user) return fail('Vui lòng đăng nhập để quản lý các bản duyệt.', 401);
  if (typeof articleId !== 'string' || !/^[a-zA-Z0-9_:-]{1,128}$/.test(articleId))
    return fail('Mã bài không hợp lệ.');
  const canBrand = user.role === 'admin' || user.plan === 'agency';
  const canCreate = user.role === 'admin' || user.limits.allowPublicReport;
  // Owners keep access to history and revocation if their subscription lapses.
  if (action === 'history') {
    const before = body.before ?? 2_147_483_647;
    if (typeof before !== 'number' || !Number.isInteger(before) || before <= 0)
      return fail('Phiên bản không hợp lệ.');
    const rows = await db
      .prepare(
        `SELECT ${columns} FROM editorial_approvals
       WHERE user_id = ? AND article_id = ? AND version < ? ORDER BY version DESC LIMIT 5`,
      )
      .bind(user.id, articleId, before)
      .all<ReviewRow>();
    return jsonResponse({ reviews: rows.results.map(present), canBrand, canCreate });
  }
  if (action === 'revoke') {
    const { version } = body;
    if (typeof version !== 'number' || !Number.isInteger(version) || version <= 0)
      return fail('Phiên bản không hợp lệ.');
    const revoked = await db
      .prepare(
        `UPDATE editorial_approvals SET revoked_at = ?
       WHERE user_id = ? AND article_id = ? AND version = ? AND revoked_at IS NULL RETURNING version`,
      )
      .bind(Date.now(), user.id, articleId, version)
      .first();
    if (!revoked) return fail('Không tìm thấy liên kết còn hiệu lực.', 404);
    return jsonResponse({ revoked: true });
  }
  if (action !== 'create') return fail('Thao tác không hợp lệ.');
  if (!canCreate)
    return fail('Tạo liên kết duyệt bài dành cho tài khoản dùng thử Pro, Pro, Premium và Agency.', 403);

  const { baseVersion, title, text, days, permission, brand = '', logo = '' } = body;
  if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion) || baseVersion < 0)
    return fail('Thiếu phiên bản gốc.');
  if (typeof title !== 'string' || !title.trim() || title.length > 300)
    return fail('Tiêu đề cần từ 1 đến 300 ký tự.');
  if (typeof text !== 'string' || !text.trim() || text.length > 65_000)
    return fail('Nội dung cần từ 1 đến 65.000 ký tự.');
  if (typeof days !== 'number' || ![1, 3, 7, 14, 30].includes(days)) return fail('Thời hạn không hợp lệ.');
  if (permission !== 'read' && permission !== 'comment' && permission !== 'review')
    return fail('Quyền truy cập không hợp lệ.');
  if ((brand || logo) && !canBrand) return fail('Thay thương hiệu dành cho gói Agency.', 403);
  if (
    typeof brand !== 'string' ||
    brand.length > 80 ||
    typeof logo !== 'string' ||
    logo.length > 65000 ||
    (logo && !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/u.test(logo))
  ) {
    return fail('Tên thương hiệu hoặc logo không hợp lệ.');
  }

  const token = randomHex(32);
  const hash = await sha256Hex(token);
  const now = Date.now();
  const next = await db
    .prepare(
      `INSERT INTO editorial_approvals
      (user_id, article_id, version, token_hash, title, article_text, permission, brand, logo, created_at, expires_at)
     SELECT ?, ?, COALESCE(MAX(version), 0) + 1, ?, ?, ?, ?, ?, ?, ?, ?
     FROM editorial_approvals WHERE user_id = ? AND article_id = ?
     HAVING COALESCE(MAX(version), 0) = ?
     RETURNING ${columns}`,
    )
    .bind(
      user.id,
      articleId,
      hash,
      title,
      text,
      permission,
      brand.trim(),
      logo,
      now,
      now + days * 86_400_000,
      user.id,
      articleId,
      baseVersion,
    )
    .first<ReviewRow>();
  if (!next) return fail('Đã có bản mới hơn. Hãy tải lại lịch sử trước khi tạo liên kết.', 409);
  return jsonResponse({ review: present(next), token }, 201);
}

// Tokens are sent in JSON only, never in access-log URLs or query strings.
export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  try {
    return await handle(request, env);
  } catch {
    return fail('Chưa truy cập được dữ liệu duyệt bài. Hãy thử lại sau.', 503);
  }
};
