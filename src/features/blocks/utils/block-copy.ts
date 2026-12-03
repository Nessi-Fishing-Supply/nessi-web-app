/**
 * What a block does, in the one sentence the confirmation shows. Every clause is enforced on the
 * server (see this feature's CLAUDE.md, "Block Enforcement"): new conversations and messages
 * (`/api/messaging/threads`, `.../messages`), offers and answers to them (`offers-server.ts`),
 * follows (`/api/follows`), the member's profile, shops and listings (`notFound()`), and the cart.
 */
export function blockEffectSentence(name: string): string {
  return `${name} won’t be able to message you, make or answer offers with you, follow you, see your profile, shops or listings, or buy from you.`;
}

/** Where blocks are made and undone, as the Blocked members page explains it. */
export const HOW_TO_BLOCK =
  'To block someone, open their profile and choose Block, or open your conversation with them and choose Block from the ⋮ menu at the top.';

/** The same effect, said of whoever is blocked, for the Blocked members page. */
export const BLOCK_EFFECT_GENERAL =
  'They can no longer message you, make or answer offers with you, follow you, see your profile, shops or listings, or buy from you. Unblock them here any time.';
