import { enforceServerQuota, jsonResponse, type SaasEnv } from '../_lib/saas';
import { isSafePublicUrl } from './fetch-url';

interface WpPublishRequest {
  siteUrl: string;
  username: string;
  appPassword: string;
  title: string;
  htmlContent: string;
  slug?: string;
  excerpt?: string;
  status?: 'draft' | 'publish';
}

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  let body: WpPublishRequest;
  try {
    body = (await request.json()) as WpPublishRequest;
  } catch {
    return jsonResponse({ error: 'Dữ liệu JSON không hợp lệ.' }, 400);
  }

  const gate = await enforceServerQuota({
    request,
    env,
    kind: 'fetch_url',
    consume: false,
  });
  if (!gate.ok) return gate.response;

  if (gate.user && gate.user.role !== 'admin' && !gate.user.limits.allowWordPressPush) {
    return jsonResponse(
      {
        error: 'Tính năng Đăng bài 1 chạm sang WordPress dành cho gói Pro / Premium / Agency. Nâng cấp để kích hoạt ngay!',
        code: 'UPGRADE_REQUIRED',
      },
      403
    );
  }

  const rawSite = (body.siteUrl || '').trim().replace(/\/+$/, '');
  const username = (body.username || '').trim();
  const appPassword = (body.appPassword || '').trim();
  const title = (body.title || '').trim();
  const htmlContent = (body.htmlContent || '').trim();

  if (!rawSite || !username || !appPassword) {
    return jsonResponse({ error: 'Vui lòng nhập đầy đủ Địa chỉ Website WordPress, Tên đăng nhập và Application Password.' }, 400);
  }
  if (!title || htmlContent.length < 30) {
    return jsonResponse({ error: 'Bài viết chưa có tiêu đề hoặc nội dung quá ngắn.' }, 400);
  }

  const normalizedSite = /^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`;
  const safeSite = isSafePublicUrl(normalizedSite);
  if (!safeSite) {
    return jsonResponse({ error: 'Địa chỉ Website WordPress không hợp lệ hoặc thuộc mạng nội bộ không được phép.' }, 400);
  }

  const endpoint = `${safeSite.origin}${safeSite.pathname.replace(/\/+$/, '')}/wp-json/wp/v2/posts`;
  const basicAuth = btoa(`${username}:${appPassword}`);
  const postStatus = body.status === 'publish' ? 'publish' : 'draft';

  try {
    const wpRes = await fetch(endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'VietHumanizerStudio/7.0 (+https://viethumanizer.io.vn)',
      },
      body: JSON.stringify({
        title,
        content: htmlContent,
        status: postStatus,
        ...(body.slug ? { slug: body.slug.trim().slice(0, 100) } : {}),
        ...(body.excerpt ? { excerpt: body.excerpt.trim().slice(0, 220) } : {}),
      }),
    });

    const rawText = await wpRes.text();
    let parsed: { id?: number; link?: string; message?: string; code?: string } = {};
    try {
      parsed = JSON.parse(rawText) as typeof parsed;
    } catch {
      parsed = { message: rawText.slice(0, 200) };
    }

    if (!wpRes.ok || !parsed.id) {
      const hint =
        wpRes.status === 401 || wpRes.status === 403
          ? 'Sai tên đăng nhập hoặc Application Password (hãy tạo mật khẩu ứng dụng trong WordPress → Thành viên → Hồ sơ → Application Passwords).'
          : wpRes.status === 404
            ? 'Không tìm thấy WordPress REST API (/wp-json/wp/v2/posts). Hãy kiểm tra Permalink hoặc plugin bảo mật.'
            : parsed.message || `WordPress trả về mã HTTP ${wpRes.status}`;
      return jsonResponse({ error: `Không đẩy được bài lên WordPress: ${hint}` }, wpRes.status >= 400 && wpRes.status < 500 ? 400 : 502);
    }

    const editUrl = `${safeSite.origin}${safeSite.pathname.replace(/\/+$/, '')}/wp-admin/post.php?post=${parsed.id}&action=edit`;
    return jsonResponse(
      {
        ok: true,
        postId: parsed.id,
        status: postStatus,
        link: parsed.link || '',
        editUrl,
        message:
          postStatus === 'publish'
            ? `Đã xuất bản bài viết #${parsed.id} trực tiếp lên WordPress!`
            : `Đã đẩy bản nháp #${parsed.id} sang WordPress thành công!`,
      },
      201
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Timeout kết nối tới website WordPress';
    return jsonResponse({ error: `Không thể kết nối tới WordPress: ${msg}` }, 502);
  }
};
