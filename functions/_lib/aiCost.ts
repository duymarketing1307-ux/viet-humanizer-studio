import type { SaasEnv } from './saas';

export interface GeminiUsage {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
}

export interface AiCostSummary {
  days: number;
  calls: number;
  costUsd: number;
  /** Calls to models missing from the price list. Their cost is not in `costUsd`. */
  unpricedCalls: number;
  byFeature: Array<{ feature: string; calls: number; costUsd: number }>;
}

/** USD per million tokens, input and output. Checked December 2026; 3.8 Flash uses its price from 1 January 2027. */
const PRICES: Record<string, [number, number]> = {
  'gemini-4-hydrogen': [1.5, 7.5],
  'gemini-3.8-flash': [1.5, 7.5],
  'gemini-3.5-flash-lite': [0.3, 2.5],
};

/** Adds one call on the server key to the daily totals. Never interrupts the customer's request. */
export async function recordAiUsage(
  env: SaasEnv,
  feature: string,
  model: string,
  usage: GeminiUsage | undefined
): Promise<void> {
  if (!env.DB || !usage) return;
  try {
    await env.DB.prepare(
      `INSERT INTO ai_usage_daily (day, feature, model, calls, input_tokens, output_tokens)
       VALUES (?, ?, ?, 1, ?, ?)
       ON CONFLICT(day, feature, model) DO UPDATE SET
         calls = calls + 1,
         input_tokens = input_tokens + excluded.input_tokens,
         output_tokens = output_tokens + excluded.output_tokens`
    )
      .bind(
        new Date().toISOString().slice(0, 10),
        feature,
        model,
        usage.promptTokenCount || 0,
        // Thinking tokens are billed as output.
        (usage.candidatesTokenCount || 0) + (usage.thoughtsTokenCount || 0)
      )
      .run();
  } catch (err) {
    console.error('ai usage not recorded', err instanceof Error ? err.message : err);
  }
}

export async function loadAiCostSummary(db: D1Database, days = 30): Promise<AiCostSummary> {
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const res = await db
    .prepare(
      `SELECT feature, model, SUM(calls) AS calls, SUM(input_tokens) AS input, SUM(output_tokens) AS output
       FROM ai_usage_daily WHERE day > ? GROUP BY feature, model`
    )
    .bind(since)
    .all<{ feature: string; model: string; calls: number; input: number; output: number }>()
    .catch(() => ({ results: [] }));
  const summary: AiCostSummary = { days, calls: 0, costUsd: 0, unpricedCalls: 0, byFeature: [] };
  for (const row of res.results || []) {
    const price = PRICES[row.model];
    const costUsd = price ? (row.input * price[0] + row.output * price[1]) / 1e6 : 0;
    summary.calls += row.calls;
    summary.costUsd += costUsd;
    if (!price) summary.unpricedCalls += row.calls;
    let item = summary.byFeature.find((f) => f.feature === row.feature);
    if (!item) summary.byFeature.push((item = { feature: row.feature, calls: 0, costUsd: 0 }));
    item.calls += row.calls;
    item.costUsd += costUsd;
  }
  summary.byFeature.sort((a, b) => b.costUsd - a.costUsd);
  return summary;
}
