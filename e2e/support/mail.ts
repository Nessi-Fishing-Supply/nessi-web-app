/**
 * Reads auth emails from the local Supabase mail catcher (Mailpit), as scripts/prove-auth-email.ts
 * does. The suite never talks to the database: the code a member would read in their inbox is the
 * only thing it takes from outside the browser.
 */
const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:54424';

interface MailSummary {
  ID: string;
  Subject: string;
  Created: string;
}

export interface AuthMail {
  code: string;
  link: string | null;
}

/** Waits for the newest email to `to` with `subject` sent at or after `after` (ms epoch). */
export async function waitForAuthMail(
  to: string,
  subject: string,
  after: number,
  timeoutMs = 30_000,
): Promise<AuthMail> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    if (res.ok) {
      const { messages } = (await res.json()) as { messages: MailSummary[] };
      const hit = messages.find(
        (m) => m.Subject === subject && new Date(m.Created).getTime() >= after - 2_000,
      );
      if (hit) {
        const full = (await (await fetch(`${MAILPIT}/api/v1/message/${hit.ID}`)).json()) as {
          HTML: string;
          Text: string;
        };
        const code = (full.Text.match(/^\s*(\d{8})\s*$/m) ??
          full.HTML.match(/>\s*(\d{8})\s*</))?.[1];
        if (!code) throw new Error(`"${subject}" to ${to} carries no 8-digit code`);
        const link = full.HTML.match(/href="([^"]*token_hash[^"]*)"/)?.[1]?.replace(/&amp;/g, '&');
        return { code, link: link ?? null };
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No "${subject}" email to ${to} within ${timeoutMs}ms`);
}
