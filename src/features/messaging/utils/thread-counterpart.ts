/**
 * The order a thread's participants are listed in for one viewer: the counterpart first, the
 * viewer's own side last. The inbox row and the thread header both take the first participant
 * who is not the viewer, so this decides who a thread is "with".
 *
 * - Acting as a shop, the viewer's side is every participant row for that shop (the owner's row
 *   and any staff who replied); the counterpart is the buyer, never the shop itself.
 * - As a member, the viewer's side is their own member row; a shop participant is preferred over
 *   the shop's individual staff, so a buyer always sees the shop.
 */
type ParticipantLike = {
  member_id: string;
  context_type: string;
  context_id: string;
};

export function orderParticipantsForViewer<T extends ParticipantLike>(
  participants: T[],
  userId: string,
  context?: { type: 'member' } | { type: 'shop'; shopId: string },
): T[] {
  const isMine = (p: T) =>
    context?.type === 'shop'
      ? p.context_type === 'shop' && p.context_id === context.shopId
      : p.context_type === 'member' && p.member_id === userId;

  const rank = (p: T) => {
    if (isMine(p)) return 3;
    if (context?.type === 'shop') return p.context_type === 'member' ? 0 : 1;
    return p.context_type === 'shop' ? 0 : 1;
  };

  return participants
    .map((p, index) => ({ p, index }))
    .sort((a, b) => rank(a.p) - rank(b.p) || a.index - b.index)
    .map(({ p }) => p);
}
