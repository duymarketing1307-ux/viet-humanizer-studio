import { execSync } from 'node:child_process';

// Accounts now start on Free until their email is confirmed. These browser tests
// need Pro features, so open the trial directly in Wrangler's local D1.
export function openLocalTrial(email) {
  if (!/^[a-z0-9-]+@example\.test$/.test(email)) throw new Error('Test accounts only: ' + email);
  execSync(
    `npx wrangler d1 execute viet-humanizer-db --local --command "UPDATE users SET plan='trial', plan_expires_at='2099-01-01T00:00:00.000Z' WHERE email='${email}'"`,
    { stdio: 'pipe' },
  );
}
