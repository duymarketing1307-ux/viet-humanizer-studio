import { getAuthenticatedUser, jsonResponse, randomHex, type SaasEnv } from '../_lib/saas';

interface CreateReportBody {
  title: string;
  brandName?: string;
  articleText: string;
  humanScore: number;
  falseFlagRiskPct: number;
  axes: Record<string, number>;
  plagiarismSummary?: {
    uniquePct: number;
    overallPlagiarismPct: number;
    sourcesScannedCount: number;
  } | null;
}

interface ReportRow {
  slug: string;
  brand_name: string;
  title: string;
  article_text: string;
  human_score: number;
  false_flag_risk_pct: number;
  axes_json: string;
  plagiarism_json: string | null;
  views: number;
  created_at: string;
  expires_at: string;
}

/**
 * GET /api/reports?slug=rpt_XXXXXX
 * Public read-only White-Label Scorecard endpoint (zero auth needed for client/boss approval).
 */
export const onRequestGet: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'Database chưa sẵn sàng.' }, 503);
  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');

  // If no slug, return current user's recent shared reports
  if (!slug) {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return jsonResponse({ error: 'Thiếu mã báo cáo (slug).' }, 400);
    const list = await env.DB.prepare(
      `SELECT slug, brand_name, title, human_score, false_flag_risk_pct, views, created_at, expires_at
       FROM shared_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
    )
      .bind(user.id)
      .all<Omit<ReportRow, 'article_text' | 'axes_json' | 'plagiarism_json'>>();
    return jsonResponse({ reports: list.results || [] }, 200);
  }

  const row = await env.DB.prepare(
    `SELECT slug, brand_name, title, article_text, human_score, false_flag_risk_pct, axes_json, plagiarism_json, views, created_at, expires_at
     FROM shared_reports WHERE slug = ?`
  )
    .bind(slug)
    .first<ReportRow>();

  if (!row) {
    return jsonResponse({ error: 'Không tìm thấy link báo cáo này hoặc báo cáo đã bị xóa.' }, 404);
  }
  if (Date.parse(row.expires_at) < Date.now()) {
    return jsonResponse({ error: 'Link báo cáo duyệt bài này đã hết hạn lưu trữ (90 ngày).' }, 410);
  }

  // Increment view counter non-blockingly
  await env.DB.prepare('UPDATE shared_reports SET views = views + 1 WHERE slug = ?')
    .bind(slug)
    .run()
    .catch(() => {});

  let axes: Record<string, number> = {};
  let plagiarismSummary = null;
  try {
    axes = JSON.parse(row.axes_json) as Record<string, number>;
  } catch {
    axes = {};
  }
  try {
    plagiarismSummary = row.plagiarism_json ? JSON.parse(row.plagiarism_json) : null;
  } catch {
    plagiarismSummary = null;
  }

  return jsonResponse(
    {
      report: {
        slug: row.slug,
        brandName: row.brand_name || 'Viet Humanizer Studio',
        title: row.title,
        articleText: row.article_text,
        humanScore: row.human_score,
        falseFlagRiskPct: row.false_flag_risk_pct,
        axes,
        plagiarismSummary,
        views: (row.views || 0) + 1,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
      },
    },
    200
  );
};

/**
 * POST /api/reports
 * Creates a clean white-label public approval link stored on D1 (valid 90 days).
 */
export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'Database chưa sẵn sàng.' }, 503);
  const user = await getAuthenticatedUser(request, env);
  if (!user) {
    return jsonResponse(
      { error: 'Vui lòng đăng nhập để tạo link báo cáo duyệt bài chia sẻ công khai.', code: 'AUTH_REQUIRED' },
      401
    );
  }
  if (user.role !== 'admin' && !user.limits.allowPublicReport) {
    return jsonResponse(
      {
        error: 'Tính năng Tạo link báo cáo duyệt bài dành cho gói Dùng thử Pro / Pro / Premium / Agency.',
        code: 'UPGRADE_REQUIRED',
      },
      403
    );
  }

  let body: CreateReportBody;
  try {
    body = (await request.json()) as CreateReportBody;
  } catch {
    return jsonResponse({ error: 'Payload JSON không hợp lệ.' }, 400);
  }

  const articleText = (body.articleText || '').trim();
  if (articleText.length < 40) {
    return jsonResponse({ error: 'Nội dung bài viết quá ngắn để tạo báo cáo duyệt bài.' }, 400);
  }
  if (articleText.length > 65000) {
    return jsonResponse({ error: 'Bài viết vượt quá giới hạn lưu trữ báo cáo (65.000 ký tự).' }, 413);
  }

  const title = (body.title || 'Báo cáo chất lượng bài viết SEO').trim().slice(0, 160);
  const brandName = (body.brandName || user.fullName || 'Viet Humanizer Studio').trim().slice(0, 80);
  const slug = `rpt_${randomHex(16)}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString();

  await env.DB.prepare(
    `INSERT INTO shared_reports
       (slug, user_id, brand_name, title, article_text, human_score, false_flag_risk_pct, axes_json, plagiarism_json, views, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  )
    .bind(
      slug,
      user.id,
      brandName,
      title,
      articleText,
      Math.max(0, Math.min(100, Math.round(Number(body.humanScore) || 0))),
      Math.max(0, Math.min(100, Math.round(Number(body.falseFlagRiskPct) || 0))),
      JSON.stringify(body.axes || {}),
      body.plagiarismSummary ? JSON.stringify(body.plagiarismSummary) : null,
      now.toISOString(),
      expiresAt
    )
    .run();

  const origin = new URL(request.url).origin;
  return jsonResponse(
    {
      slug,
      shareUrl: `${origin}/#report=${slug}`,
      expiresAt,
      message: 'Đã tạo link báo cáo duyệt bài công khai (hiệu lực 90 ngày)!',
    },
    201
  );
};
