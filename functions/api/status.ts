import { getAuthenticatedUser, type SaasEnv } from '../_lib/saas';

interface Env extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  DEFAULT_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  SERPER_API_KEY?: string;
  Serper?: string;
  SERPER?: string;
  GOOGLE_CLIENT_ID?: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const providers = {
    gemini: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 10),
    openai: Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 10),
    openrouter: Boolean(env.OPENROUTER_API_KEY && env.OPENROUTER_API_KEY.trim().length > 10),
  };

  const defaultProvider =
    (env.DEFAULT_PROVIDER as 'gemini' | 'openai' | 'openrouter' | undefined) ||
    (providers.gemini ? 'gemini' : providers.openrouter ? 'openrouter' : providers.openai ? 'openai' : 'gemini');

  const serperConfigured = Boolean(
    (env.SERPER_API_KEY && env.SERPER_API_KEY.trim().length > 10) ||
      (env.Serper && env.Serper.trim().length > 10) ||
      (env.SERPER && env.SERPER.trim().length > 10)
  );

  const caller = env.DB ? await getAuthenticatedUser(request, env) : null;
  const isAdmin = caller?.role === 'admin';

  const growthConfig = {
    zaloUrl: 'https://zalo.me/0919113630',
    ga4Id: '',
    clarityId: '',
    googleClientId: (env.GOOGLE_CLIENT_ID || '').trim(),
  };
  if (env.DB) {
    try {
      const gRes = await env.DB.prepare(
        "SELECT key, value FROM app_settings WHERE key IN ('growth_zalo_url', 'growth_ga4_id', 'growth_clarity_id', 'growth_google_client_id')"
      ).all<{ key: string; value: string }>();
      for (const row of gRes.results || []) {
        const val = (row.value || '').trim();
        if (row.key === 'growth_zalo_url' && val) growthConfig.zaloUrl = val;
        if (row.key === 'growth_ga4_id') growthConfig.ga4Id = val;
        if (row.key === 'growth_clarity_id') growthConfig.clarityId = val;
        if (row.key === 'growth_google_client_id' && val && !growthConfig.googleClientId) {
          growthConfig.googleClientId = val;
        }
      }
    } catch {
      // Ignore if settings rows don't exist yet
    }
  }

  // White-label response for guests & normal customers: never leak internal AI models, providers, or relay names!
  if (!isAdmin) {
    return new Response(
      JSON.stringify({
        version: '7.3.17',
        saasAuthEnabled: Boolean(env.DB),
        ready: providers.gemini || providers.openai || providers.openrouter,
        webSearchReady: serperConfigured,
        serverKeyConfigured: providers.gemini || providers.openai || providers.openrouter,
        serperConfigured,
        providers: { gemini: true, openai: false, openrouter: false },
        defaultProvider: 'gemini',
        defaultModels: { gemini: '', openai: '', openrouter: '' },
        growthConfig,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  return new Response(
    JSON.stringify({
      version: '7.3.17',
      saasAuthEnabled: Boolean(env.DB),
      ready: providers.gemini || providers.openai || providers.openrouter,
      webSearchReady: serperConfigured,
      serverKeyConfigured: providers.gemini || providers.openai || providers.openrouter,
      usRelayActive: Boolean(env.GEMINI_RELAY),
      serperConfigured,
      providers,
      defaultProvider,
      defaultModels: {
        gemini: env.GEMINI_MODEL || 'gemini-4-hydrogen',
        openai: env.OPENAI_MODEL || 'gpt-4o-mini',
        openrouter: env.OPENROUTER_MODEL || 'google/gemini-3.8-flash',
      },
      growthConfig,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    }
  );
};
