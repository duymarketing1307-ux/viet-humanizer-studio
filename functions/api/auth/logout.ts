import {
  buildSessionCookie,
  deleteSessionFromRequest,
  jsonResponse,
  type SaasEnv,
} from '../../_lib/saas';

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (env.DB) {
    try {
      await deleteSessionFromRequest(env.DB, request);
    } catch {
      // Ignore cleanup errors on logout
    }
  }
  return jsonResponse(
    { authenticated: false, ok: true },
    200,
    { 'Set-Cookie': buildSessionCookie(request, '', true) }
  );
};
