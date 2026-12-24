import { sendVerificationEmail, sendWelcomeTrialEmail, type EmailEnv } from '../../_lib/email';
import {
  getAccountSecurity,
  grantTrialOnce,
  issueVerificationCode,
  redeemVerificationCode,
  withinRateLimit,
} from '../../_lib/security';
import { getAuthenticatedUser, jsonResponse, rateLimitedResponse } from '../../_lib/saas';

/** POST { code } confirms the signed-in account's mailbox. POST { resend: true } sends a new code. */
export const onRequestPost: PagesFunction<EmailEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'Hệ thống tài khoản chưa sẵn sàng.' }, 503);
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ error: 'Vui lòng đăng nhập trước.', code: 'AUTH_REQUIRED' }, 401);

  let body: { code?: string; resend?: boolean };
  try {
    body = (await request.json()) as { code?: string; resend?: boolean };
  } catch {
    return jsonResponse({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
  }

  const row = await getAccountSecurity(env.DB, user.id);
  if (!row || row.verified_at) {
    return jsonResponse({ user, message: 'Email của tài khoản này đã được xác nhận.' }, 200);
  }

  if (body.resend) {
    if (!(await withinRateLimit(env.DB, [{ scope: 'verify-send', id: user.id, limit: 5, windowSeconds: 3600 }]))) {
      return rateLimitedResponse('Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau một giờ.');
    }
    const code = await issueVerificationCode(env.DB, user.id);
    const sent = await sendVerificationEmail(env, { to: user.email, fullName: user.fullName, code });
    return sent
      ? jsonResponse({ user, message: 'Đã gửi mã mới. Hãy kiểm tra cả mục Spam.' }, 200)
      : jsonResponse({ error: 'Chưa gửi được email. Bạn có thể đăng nhập bằng Google với cùng email để xác nhận.' }, 503);
  }

  const code = String(body.code || '').replace(/\D/g, '');
  if (code.length !== 6) return jsonResponse({ error: 'Mã xác nhận gồm 6 chữ số.' }, 400);
  if (!(await withinRateLimit(env.DB, [{ scope: 'verify-try', id: user.id, limit: 20, windowSeconds: 3600 }]))) {
    return rateLimitedResponse('Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau một giờ.');
  }
  if (!(await redeemVerificationCode(env.DB, user.id, code))) {
    return jsonResponse({ error: 'Mã không đúng hoặc đã hết hạn. Hãy bấm gửi lại mã.' }, 400);
  }

  const days = await grantTrialOnce(env.DB, user.id);
  if (days) {
    await sendWelcomeTrialEmail(env, { to: user.email, fullName: user.fullName, trialDays: days }).catch(() => {});
  }
  return jsonResponse(
    {
      user: await getAuthenticatedUser(request, env),
      trialDays: days,
      message: days
        ? `Đã xác nhận email. Bạn có ${days} ngày Dùng thử Pro miễn phí!`
        : 'Đã xác nhận email. Hộp thư này đã nhận gói dùng thử trước đó, nên tài khoản tiếp tục ở gói Free.',
    },
    200
  );
};
