/**
 * Which Gemini model does which job, chosen around the free tier. Read in Google AI Studio on 26 December 2026:
 * each writing model allows 20 requests a day and 5 a minute, each light model 500 a day and 15 a minute.
 * So the writing models only write articles, and every other step uses the light ones.
 */
export type ModelJob = 'write' | 'support';

export const DEFAULT_MODEL = 'gemini-4-hydrogen';
const WRITING = [DEFAULT_MODEL, 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview'];
const LIGHT = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

const DAILY_REST_MS = 30 * 60_000;
const MINUTE_REST_MS = 60_000;
/** An overloaded or silent model still uses up a daily request, so other parts should not ask it right away. */
const BUSY_REST_MS = 5 * 60_000;
/** Models over their limit or overloaded, until when. Kept in memory: losing it only costs a few refused calls. */
const restingUntil = new Map<string, number>();

/** Models to try, best first. A model named by an admin or a key owner goes first, unless it is the default. */
export function modelsFor(job: ModelJob, apiKey: string, chosen = '', now = Date.now()): string[] {
  const usual = job === 'write' ? [...WRITING, ...LIGHT] : [...LIGHT, ...WRITING];
  const first = chosen && chosen !== DEFAULT_MODEL ? [chosen] : [];
  const all = [...new Set([...first, ...usual])];
  const ready = all.filter((m) => (restingUntil.get(`${apiKey}|${m}`) || 0) <= now);
  return ready.length ? ready : all;
}

/** Remembers a "limit reached" answer, so the next calls skip that model instead of waiting for a refusal. */
export function noteLimit(model: string, apiKey: string, answer: string, now = Date.now()): void {
  const daily = /PerDay/i.test(answer);
  const wait = Number(answer.match(/retry(?:Delay"?\s*:\s*"| in )(\d+)/i)?.[1]) * 1000;
  const rest = daily ? DAILY_REST_MS : Math.min(DAILY_REST_MS, wait > 0 ? wait : MINUTE_REST_MS);
  restingUntil.set(`${apiKey}|${model}`, now + rest);
}

/** Remembers that a model was overloaded or gave no answer in time. */
export function noteBusy(model: string, apiKey: string, now = Date.now()): void {
  restingUntil.set(`${apiKey}|${model}`, now + BUSY_REST_MS);
}
