import type { SaasEnv } from './saas';

export interface EmailEnv extends SaasEnv {
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

export interface EmailRuntimeConfig {
  apiKey: string;
  from: string;
  zaloUrl: string;
  configured: boolean;
}

const DEFAULT_ZALO_URL = 'https://zalo.me/0919113630';
const DEFAULT_FROM = 'Viet Humanizer <hello@viethumanizer.io.vn>';

export async function loadEmailConfig(env: EmailEnv): Promise<EmailRuntimeConfig> {
  const map = new Map<string, string>();
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        "SELECT key, value FROM app_settings WHERE key IN ('growth_resend_api_key', 'growth_email_from', 'growth_zalo_url')"
      ).all<{ key: string; value: string }>();
      for (const r of res.results || []) map.set(r.key, r.value);
    } catch {
      // ignore
    }
  }
  const apiKey = (env.RESEND_API_KEY || map.get('growth_resend_api_key') || '').trim();
  const from = (env.EMAIL_FROM || map.get('growth_email_from') || DEFAULT_FROM).trim() || DEFAULT_FROM;
  const zaloUrl = (map.get('growth_zalo_url') || DEFAULT_ZALO_URL).trim() || DEFAULT_ZALO_URL;
  return {
    apiKey,
    from,
    zaloUrl,
    configured: apiKey.length >= 10,
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapEmailLayout(title: string, bodyHtml: string, zaloUrl: string): string {
  return `<!doctype html>
<html lang="vi">
<body style="margin:0;padding:24px;background:#f8f6ff;font-family:Arial,Helvetica,sans-serif;color:#1e2430;line-height:1.65;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e6e0fb;border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#6347F5,#7444FD);padding:20px 26px;color:#ffffff;">
      <div style="font-size:18px;font-weight:800;">Viet Humanizer</div>
      <div style="font-size:12.5px;opacity:0.9;">viethumanizer.io.vn · Viết lại tự nhiên &amp; Kiểm tra Đạo văn SEO</div>
    </div>
    <div style="padding:24px 26px;">
      <h2 style="margin:0 0 12px;font-size:20px;color:#181c25;">${escapeHtml(title)}</h2>
      ${bodyHtml}
      <hr style="border:none;border-top:1px solid #eaecf2;margin:22px 0 14px;" />
      <p style="margin:0;font-size:12.5px;color:#667080;">
        Cần hỗ trợ nhanh về tài khoản hoặc gói Team/Agency? Nhắn trực tiếp qua
        <a href="${escapeHtml(zaloUrl)}" style="color:#7444fd;font-weight:700;">Zalo Hỗ trợ Viet Humanizer</a>
        hoặc truy cập <a href="https://viethumanizer.io.vn/" style="color:#7444fd;">viethumanizer.io.vn</a>.
      </p>
    </div>
  </div>
</body>
</html>`;
}

export async function sendTransactionalEmail(
  env: EmailEnv,
  to: string,
  subject: string,
  html: string
): Promise<{ sent: boolean; error?: string }> {
  const cfg = await loadEmailConfig(env);
  if (!cfg.configured) {
    return { sent: false, error: 'Resend API Key chưa được cấu hình.' };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [to],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { sent: false, error: `Resend HTTP ${res.status}: ${txt.slice(0, 140)}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function sendVerificationEmail(
  env: EmailEnv,
  params: { to: string; fullName: string; code: string }
): Promise<boolean> {
  const cfg = await loadEmailConfig(env);
  const html = wrapEmailLayout(
    'Mã xác nhận email của bạn',
    `<p style="margin:0 0 12px;">Xin chào <strong>${escapeHtml(params.fullName || 'bạn')}</strong>,</p>
     <p style="margin:0 0 12px;">Nhập mã sau trên Viet Humanizer để xác nhận email và nhận gói dùng thử Pro:</p>
     <p style="margin:0 0 12px;font-size:30px;font-weight:800;letter-spacing:6px;color:#181c25;">${params.code}</p>
     <p style="margin:0;">Mã có hiệu lực trong 15 phút. Nếu bạn không đăng ký, hãy bỏ qua email này và không gửi mã cho bất kỳ ai.</p>`,
    cfg.zaloUrl
  );
  const out = await sendTransactionalEmail(env, params.to, `${params.code} là mã xác nhận Viet Humanizer`, html);
  if (!out.sent) console.error('verification email not sent', out.error);
  return out.sent;
}

export async function sendWelcomeTrialEmail(
  env: EmailEnv,
  params: { to: string; fullName: string; trialDays: number }
): Promise<void> {
  const cfg = await loadEmailConfig(env);
  if (!cfg.configured) return;
  const name = escapeHtml(params.fullName || 'bạn');
  const html = wrapEmailLayout(
    `Chào mừng ${params.fullName || 'bạn'} đến với Viet Humanizer!`,
    `<p style="margin:0 0 12px;">Xin chào <strong>${name}</strong>,</p>
     <p style="margin:0 0 12px;">Tài khoản của bạn đã được kích hoạt sẵn <strong>${params.trialDays} ngày Dùng thử Pro miễn phí (0đ)</strong> gồm:</p>
     <ul style="margin:0 0 16px;padding-left:20px;">
       <li><strong>15 lượt Viết lại tự nhiên</strong> giữ trọn số liệu &amp; từ khóa SEO (≤ 3.000 từ/bài, mỗi 1.500 từ tính 1 lượt)</li>
       <li><strong>10 lượt Kiểm tra Đạo văn trực tuyến</strong> + loại trừ URL chính chủ</li>
       <li><strong>5 lượt Phân tích Đối thủ Top 5 Google</strong> &amp; lập dàn ý chuẩn E-E-A-T</li>
       <li>Nhập/xuất Word (.docx), PDF Scorecard &amp; 2 hồ sơ Brand Voice riêng</li>
     </ul>
     <p style="margin:0 0 18px;">
       <a href="https://viethumanizer.io.vn/" style="display:inline-block;padding:11px 20px;background:#7444fd;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;">
         Mở Viet Humanizer &amp; Thử bài đầu tiên →
       </a>
     </p>`,
    cfg.zaloUrl
  );
  await sendTransactionalEmail(
    env,
    params.to,
    `Tặng bạn ${params.trialDays} ngày dùng thử Pro miễn phí trên Viet Humanizer`,
    html
  );
}

export async function sendPlanActivatedEmail(
  env: EmailEnv,
  params: { to: string; fullName: string; planLabel: string; orderCode: string; expiresAt: string }
): Promise<void> {
  const cfg = await loadEmailConfig(env);
  if (!cfg.configured) return;
  const expText = new Date(params.expiresAt).toLocaleDateString('vi-VN');
  const html = wrapEmailLayout(
    `Gói ${params.planLabel} đã tự động kích hoạt!`,
    `<p style="margin:0 0 12px;">Xin chào <strong>${escapeHtml(params.fullName || 'bạn')}</strong>,</p>
     <p style="margin:0 0 12px;">Hệ thống đã nhận thanh toán thành công cho mã đơn <strong>${escapeHtml(params.orderCode)}</strong>.</p>
     <p style="margin:0 0 16px;">Tài khoản của bạn đã được nâng cấp lên gói <strong>${escapeHtml(params.planLabel)}</strong> (hạn sử dụng đến <strong>${escapeHtml(expText)}</strong>).</p>
     <p style="margin:0;">
       <a href="https://viethumanizer.io.vn/" style="display:inline-block;padding:11px 20px;background:#10b981;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;">
         Bắt đầu sử dụng ngay →
       </a>
     </p>`,
    cfg.zaloUrl
  );
  await sendTransactionalEmail(
    env,
    params.to,
    `[Viet Humanizer] Kích hoạt thành công gói ${params.planLabel} (${params.orderCode})`,
    html
  );
}

export async function sendExpiryReminderEmail(
  env: EmailEnv,
  params: { to: string; fullName: string; plan: string; hoursLeft: number }
): Promise<{ sent: boolean; error?: string }> {
  const cfg = await loadEmailConfig(env);
  const isTrial = params.plan === 'trial';
  const daysStr = params.hoursLeft <= 24 ? 'dưới 24 giờ' : `khoảng ${Math.ceil(params.hoursLeft / 24)} ngày`;
  const subject = isTrial
    ? `[Viet Humanizer] Gói dùng thử Pro của bạn còn ${daysStr} — Giữ ưu đãi gói Năm -20%`
    : `[Viet Humanizer] Gói ${params.plan.toUpperCase()} của bạn sắp hết hạn (${daysStr})`;
  const html = wrapEmailLayout(
    isTrial ? 'Gói dùng thử Pro của bạn sắp kết thúc' : `Nhắc gia hạn gói ${params.plan.toUpperCase()}`,
    `<p style="margin:0 0 12px;">Xin chào <strong>${escapeHtml(params.fullName || 'bạn')}</strong>,</p>
     <p style="margin:0 0 12px;">${
       isTrial
         ? `Gói <strong>Dùng thử Pro miễn phí</strong> của bạn trên Viet Humanizer chỉ còn <strong>${daysStr}</strong> trước khi chuyển về gói Free giới hạn 3 lượt/tháng.`
         : `Gói <strong>${escapeHtml(params.plan.toUpperCase())}</strong> của bạn trên Viet Humanizer còn <strong>${daysStr}</strong>. Gia hạn sớm sẽ tự động cộng dồn số ngày còn lại — không mất ngày nào.`
     }</p>
     <p style="margin:0 0 16px;">Nâng cấp gói <strong>Pro chỉ từ 119.000đ/tháng</strong> (trả năm tiết kiệm 20%) — quét VietQR tự động mở khóa trong 5 giây 24/7.</p>
     <p style="margin:0;">
       <a href="https://viethumanizer.io.vn/bang-gia/" style="display:inline-block;padding:11px 20px;background:#7444fd;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;">
         Xem bảng giá &amp; Gia hạn ngay →
       </a>
     </p>`,
    cfg.zaloUrl
  );
  return sendTransactionalEmail(env, params.to, subject, html);
}
