import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Remove everything the suite created, after every run.
 *
 * The journeys register dozens of members and publish listings with a placeholder photo. Left in
 * place they fill Home's "Just listed" and "Recently sold" with test rows, which looks exactly
 * like the app losing its images. The SQL is one transaction and only touches rows it can tie to
 * an `e2e-…@nessi.test` account (see `support/cleanup.sql`, also printed in the README).
 *
 * Local database only: it runs through the local Supabase container and does nothing when that
 * container is not there. Set `E2E_KEEP_DATA=1` to keep the data for debugging a failed run.
 */
export default function globalTeardown(): void {
  if (process.env.E2E_KEEP_DATA === '1') return;
  const container = process.env.E2E_DB_CONTAINER ?? 'supabase_db_nessi-web-app';
  const sql = readFileSync(path.join(__dirname, 'support', 'cleanup.sql'), 'utf8');
  try {
    execFileSync(
      'docker',
      ['exec', '-i', container, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'],
      { input: sql, stdio: ['pipe', 'ignore', 'pipe'] },
    );
  } catch (error) {
    console.warn(
      `[e2e] Could not clean up test data (${error instanceof Error ? error.message.split('\n')[0] : error}). ` +
        'Run the SQL in e2e/support/cleanup.sql against the local database.',
    );
  }
}
