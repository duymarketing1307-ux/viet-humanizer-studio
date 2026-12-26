import { loadEmailConfig, sendExpiryReminderEmail, type EmailEnv } from './email';

const HOUR_MS = 60 * 60 * 1000;
const WINDOW_MS = 48 * HOUR_MS;
/** Keeps one run within the outgoing request limit. The next run takes the rest. */
const MAX_PER_RUN = 20;

export interface ReminderResult {
  sentCount: number;
  failedCount: number;
}

/** Emails accounts whose plan ends within 48 hours, once per plan end date. */
export async function sendDueExpiryReminders(env: EmailEnv): Promise<ReminderResult> {
  const result: ReminderResult = { sentCount: 0, failedCount: 0 };
  const db = env.DB;
  if (!db) return result;
  const now = Date.now();
  const due = await db
    .prepare(
      `SELECT id, email, full_name, plan, plan_expires_at
       FROM users
       WHERE role != 'admin' AND plan IN ('trial', 'pro', 'premium', 'agency')
         AND plan_expires_at > ? AND plan_expires_at <= ?
         AND NOT EXISTS (
           SELECT 1 FROM email_log WHERE dedupe_key = 'expiry:' || users.id || ':' || users.plan_expires_at
         )
       ORDER BY plan_expires_at
       LIMIT ?`
    )
    .bind(new Date(now).toISOString(), new Date(now + WINDOW_MS).toISOString(), MAX_PER_RUN)
    .all<{ id: string; email: string; full_name: string; plan: string; plan_expires_at: string }>();

  for (const u of due.results || []) {
    // Claim before sending, so two visits at the same moment cannot both send.
    const key = `expiry:${u.id}:${u.plan_expires_at}`;
    const claimed = await db
      .prepare('INSERT OR IGNORE INTO email_log (dedupe_key, sent_at) VALUES (?, ?) RETURNING dedupe_key')
      .bind(key, new Date().toISOString())
      .first();
    if (!claimed) continue;
    const out = await sendExpiryReminderEmail(env, {
      to: u.email,
      fullName: u.full_name,
      plan: u.plan,
      hoursLeft: Math.max(1, Math.round((Date.parse(u.plan_expires_at) - now) / HOUR_MS)),
    });
    if (out.sent) {
      result.sentCount++;
    } else {
      result.failedCount++;
      await db.prepare('DELETE FROM email_log WHERE dedupe_key = ?').bind(key).run();
    }
  }
  return result;
}

/**
 * Cloudflare Pages has no timer, so site visits drive the reminders. The check runs at
 * most once an hour, between 8:00 and 20:59 Vietnam time.
 */
export async function runScheduledReminders(env: EmailEnv, now = new Date()): Promise<void> {
  if (!env.DB) return;
  const vietnamHour = (now.getUTCHours() + 7) % 24;
  if (vietnamHour < 8 || vietnamHour > 20) return;
  try {
    const slot = now.toISOString().slice(0, 13);
    const claimed = await env.DB.prepare(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ('reminder_last_slot', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
         WHERE app_settings.value != excluded.value
       RETURNING value`
    )
      .bind(slot, now.toISOString())
      .first();
    if (!claimed || !(await loadEmailConfig(env)).configured) return;
    const out = await sendDueExpiryReminders(env);
    if (out.failedCount) console.error('expiry reminders failed', out.failedCount);
  } catch (err) {
    console.error('expiry reminders unavailable', err instanceof Error ? err.message : err);
  }
}
