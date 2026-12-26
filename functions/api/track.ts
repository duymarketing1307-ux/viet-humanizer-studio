import type { EmailEnv } from '../_lib/email';
import { runScheduledReminders } from '../_lib/reminders';
import { getAuthenticatedUser, jsonResponse } from '../_lib/saas';

const ALLOWED_EVENTS = new Set([
  'page_view',
  'run_audit',
  'run_humanize',
  'run_plagiarism',
  'run_serp',
  'open_auth',
  'register_trial',
  'open_pricing',
  'create_qr_order',
  'payment_approved',
  'click_support',
  'click_before_after_cta',
]);

interface TrackPayload {
  event?: string;
  path?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  meta?: Record<string, string | number | boolean>;
}

export const onRequestPost: PagesFunction<EmailEnv> = async ({ request, env, waitUntil }) => {
  if (!env.DB) {
    return jsonResponse({ ok: false }, 200);
  }

  let body: TrackPayload;
  try {
    body = (await request.json()) as TrackPayload;
  } catch {
    return jsonResponse({ ok: false }, 400);
  }

  const eventName = String(body.event || '').trim().slice(0, 40);
  if (!ALLOWED_EVENTS.has(eventName)) {
    return jsonResponse({ ok: false, error: 'Unsupported event' }, 400);
  }

  const pagePath = String(body.path || '/').trim().slice(0, 160) || '/';
  const referrer = String(body.referrer || '').trim().slice(0, 200);
  const utmSource = String(body.utmSource || '').trim().slice(0, 60);
  const utmMedium = String(body.utmMedium || '').trim().slice(0, 60);
  const utmCampaign = String(body.utmCampaign || '').trim().slice(0, 80);
  let metaJson = '{}';
  try {
    if (body.meta && typeof body.meta === 'object') {
      metaJson = JSON.stringify(body.meta).slice(0, 400);
    }
  } catch {
    metaJson = '{}';
  }

  let userId: string | null = null;
  try {
    const user = await getAuthenticatedUser(request, env);
    userId = user?.id || null;
  } catch {
    userId = null;
  }

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO funnel_events (id, event_name, page_path, referrer, utm_source, utm_medium, utm_campaign, user_id, meta_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, eventName, pagePath, referrer, utmSource, utmMedium, utmCampaign, userId, metaJson, nowIso)
      .run();
  } catch {
    // Gracefully ignore if table isn't migrated yet
  }

  // After the reply, so the visitor never waits for it.
  waitUntil(runScheduledReminders(env));
  return jsonResponse({ ok: true }, 200);
};
