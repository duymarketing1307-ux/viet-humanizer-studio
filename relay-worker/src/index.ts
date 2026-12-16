/**
 * Viet Humanizer US-Pinned Relay Worker (gcp:us-central1)
 * Guarantees outbound requests to Google Gemini API (and OpenAI / OpenRouter)
 * ALWAYS egress from a supported US region — permanently eliminating Cloudflare HKG
 * "400: User location is not supported for the API use" errors for users in Vietnam.
 *
 * Accessed privately from viet-humanizer-studio Cloudflare Pages via Service Binding (env.GEMINI_RELAY).
 */

interface RelayRequest {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

const ALLOWED_HOSTS = new Set([
  'generativelanguage.googleapis.com',
  'api.openai.com',
  'openrouter.ai',
]);

export default {
  async fetch(request: Request): Promise<Response> {
    const cf = (request as Request & { cf?: { colo?: string; country?: string } }).cf;
    const colo = cf?.colo || 'US';

    // Health check endpoint (returns both ingress colo AND real outbound egress colo via cdn-cgi/trace)
    if (request.method === 'GET') {
      let egressColo = 'unknown';
      let egressLoc = 'unknown';
      try {
        const trace = await (await fetch('https://1.1.1.1/cdn-cgi/trace')).text();
        egressColo = trace.match(/colo=([A-Z]+)/)?.[1] || 'unknown';
        egressLoc = trace.match(/loc=([A-Z]+)/)?.[1] || 'unknown';
      } catch {
        // ignore
      }
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'viet-humanizer-relay',
          ingressColo: colo,
          egressColo,
          egressLoc,
          regionTarget: 'gcp:us-central1',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    let payload: RelayRequest;
    try {
      payload = (await request.json()) as RelayRequest;
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid relay JSON' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(payload.url);
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid target URL' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    // Strict allowlist — prevents open-proxy abuse
    if (targetUrl.protocol !== 'https:' || !ALLOWED_HOSTS.has(targetUrl.hostname)) {
      return new Response(JSON.stringify({ error: `Host not allowed: ${targetUrl.hostname}` }), {
        status: 403,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    try {
      const upstream = await fetch(targetUrl.toString(), {
        method: payload.method || 'POST',
        headers: payload.headers || {},
        body: payload.method === 'GET' ? undefined : payload.body,
        signal: AbortSignal.timeout(Math.min(45000, Math.max(5000, payload.timeoutMs || 26000))),
      });

      const text = await upstream.text();
      return new Response(text, {
        status: upstream.status,
        headers: {
          'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
          'X-Relay-Colo': colo,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upstream timeout';
      return new Response(JSON.stringify({ error: { message: msg } }), {
        status: 504,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Relay-Colo': colo },
      });
    }
  },
};
