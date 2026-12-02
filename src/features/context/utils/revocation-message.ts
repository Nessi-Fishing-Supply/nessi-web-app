/** The revocation toast's sentence, without a second period after a name like "Co." (SS-P2). */
export function revocationMessage(shopName: string): string {
  const name = shopName.trim();
  return `You no longer have access to ${name}${/[.!?]$/.test(name) ? '' : '.'}`;
}
