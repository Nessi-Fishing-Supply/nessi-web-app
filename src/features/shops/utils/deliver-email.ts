/**
 * Send an email and report whether it actually went. Resend answers a refused message with
 * `{ error }` rather than throwing, and a missing key throws; both are "not sent", and the caller
 * tells the person so instead of claiming success (audit SS-S10).
 */
export async function deliverEmail(
  send: () => Promise<{ error?: unknown } | null | undefined>,
  context = 'email',
): Promise<boolean> {
  try {
    const result = await send();
    if (result?.error) {
      console.error(`[${context}] email refused`, result.error);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`[${context}] email failed`, String(error));
    return false;
  }
}
