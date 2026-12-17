import { getAuthenticatedUser, jsonResponse, type SaasEnv } from '../_lib/saas';

interface Env extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface GoogleModelItem {
  name: string;
  displayName?: string;
  description?: string;
  supportedGenerationMethods?: string[];
  inputTokenLimit?: number;
}

export interface DiscoveredModel {
  id: string;
  displayName: string;
  tierHint: 'recommended' | 'pro' | 'fast' | 'other';
  description: string;
}

const EXCLUDE_PATTERNS = [
  /embedding/i,
  /imagen/i,
  /veo/i,
  /tts/i,
  /audio/i,
  /live/i,
  /robotics/i,
  /computer-use/i,
  /deep-research/i,
  /aqa/i,
  /bison/i,
  /gecko/i,
  /learnlm/i,
  /gemma/i,
  /image/i,
  /vision/i,
  /nano/i,
  /decision/i,
  /transcribe/i,
  /customtools/i,
  /argon/i,
  /omni/i,
  /gemini-1\./i,
  /gemini-2\./i,
];

function scoreModelRank(id: string): number {
  const low = id.toLowerCase();
  // Prefer stable / newest flagship free-capable Gemini models first
  let score = 0;
  const verMatch = low.match(/gemini-(\d+)(?:\.(\d+))?/);
  if (verMatch) {
    const major = parseInt(verMatch[1], 10);
    const minor = verMatch[2] ? parseInt(verMatch[2], 10) : 0;
    score += major * 100 + minor * 10;
  }
  if (low.includes('hydrogen')) score += 45;
  else if (low.includes('flash') && !low.includes('lite')) score += 40;
  else if (low.includes('pro') || low.includes('neon') || low.includes('carbon')) score += 32;
  else if (low.includes('flash-lite') || low.includes('lite')) score += 20;

  // Slightly prefer clean alias over dated snapshots like -001 or -preview-12-2025
  if (/-\d{2}-\d{2}$|-\d{3}$/.test(low)) score -= 8;
  if (low.includes('exp') || low.includes('thinking')) score -= 4;
  return score;
}

function classifyTier(id: string): DiscoveredModel['tierHint'] {
  const low = id.toLowerCase();
  if (low.includes('pro') || low.includes('neon') || low.includes('carbon')) return 'pro';
  if (low.includes('hydrogen') || (low.includes('flash') && !low.includes('lite'))) return 'recommended';
  if (low.includes('lite')) return 'fast';
  return 'other';
}

async function relayedFetch(env: Env, url: string): Promise<Response> {
  if (env.GEMINI_RELAY) {
    return env.GEMINI_RELAY.fetch('https://relay.internal/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, method: 'GET' }),
    });
  }
  return fetch(url, { method: 'GET' });
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  // Admin-only endpoint: hide internal AI model inventory from regular customers & guests
  if (env.DB) {
    const caller = await getAuthenticatedUser(request, env);
    if (!caller || caller.role !== 'admin') {
      return jsonResponse({ error: 'Chỉ quản trị viên mới có quyền truy cập.' }, 403);
    }
  }
  const customKey = (request.headers.get('X-Custom-Api-Key') || '').trim();
  const apiKey = customKey || (env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    return new Response(
      JSON.stringify({
        models: [],
        recommendedModel: env.GEMINI_MODEL || 'gemini-4-hydrogen',
        error: 'Chưa có GEMINI_API_KEY',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}`;
    const upstream = await relayedFetch(env, url);
    const data = (await upstream.json()) as { models?: GoogleModelItem[]; error?: { message?: string } };

    if (!upstream.ok) {
      return new Response(
        JSON.stringify({
          models: [],
          recommendedModel: env.GEMINI_MODEL || 'gemini-4-hydrogen',
          error: data?.error?.message || `HTTP ${upstream.status}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    const filtered: DiscoveredModel[] = (data.models || [])
      .filter((m) => {
        const id = m.name.replace(/^models\//, '');
        const supportsGen = (m.supportedGenerationMethods || []).includes('generateContent');
        if (!supportsGen) return false;
        if (!id.toLowerCase().startsWith('gemini')) return false;
        if (EXCLUDE_PATTERNS.some((pat) => pat.test(id))) return false;
        return true;
      })
      .map((m) => {
        const id = m.name.replace(/^models\//, '');
        return {
          id,
          displayName: m.displayName || id,
          tierHint: classifyTier(id),
          description: (m.description || '').slice(0, 140),
        };
      })
      .sort((a, b) => scoreModelRank(b.id) - scoreModelRank(a.id));

    // Pick best recommended model (prefer newest non-lite Flash / Hydrogen, fallback to first available)
    const bestRecommended =
      (env.GEMINI_MODEL && filtered.find((m) => m.id === env.GEMINI_MODEL)?.id) ||
      filtered.find((m) => m.tierHint === 'recommended')?.id ||
      filtered[0]?.id ||
      'gemini-4-hydrogen';

    return new Response(
      JSON.stringify({
        models: filtered.slice(0, 18),
        recommendedModel: bestRecommended,
        usRelayActive: Boolean(env.GEMINI_RELAY),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, max-age=120',
        },
      }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải danh sách model';
    return new Response(
      JSON.stringify({
        models: [],
        recommendedModel: env.GEMINI_MODEL || 'gemini-4-hydrogen',
        error: msg,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }
};
