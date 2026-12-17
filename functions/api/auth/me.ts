import { getAuthenticatedUser, jsonResponse, type SaasEnv } from '../../_lib/saas';

export const onRequestGet: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ authenticated: false, saasAuthEnabled: false, user: null }, 200);
  }
  try {
    const user = await getAuthenticatedUser(request, env);
    return jsonResponse(
      {
        authenticated: Boolean(user),
        saasAuthEnabled: true,
        user,
      },
      200
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi kiểm tra phiên đăng nhập';
    return jsonResponse({ authenticated: false, saasAuthEnabled: true, user: null, error: msg }, 200);
  }
};
