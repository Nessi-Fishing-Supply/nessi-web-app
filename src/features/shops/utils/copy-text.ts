/** Copy text to the clipboard; false when the browser refuses (no permission, insecure origin). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The accept link for an invite token, on this site. */
export function inviteLink(token: string): string {
  return `${window.location.origin}/invite/${token}`;
}
