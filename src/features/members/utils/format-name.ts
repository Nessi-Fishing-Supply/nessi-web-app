export function formatMemberName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`;
}

export function getMemberInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

/**
 * What the app calls a person whose account is gone. One name everywhere — orders, sales,
 * reviews, messages, shop members — never "Unknown", "Unknown Member" or an empty string.
 */
export const FORMER_MEMBER = 'Former member';

type NameParts = { first_name?: string | null; last_name?: string | null } | null | undefined;

/** "Ana Ruiz" for a member, or "Former member" when the row is missing or nameless. */
export function memberDisplayName(member: NameParts): string {
  const name = [member?.first_name, member?.last_name]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  return name || FORMER_MEMBER;
}

type Participant =
  | {
      context_type?: string | null;
      shop?: { shop_name: string } | null;
      member?: NameParts;
    }
  | null
  | undefined;

/**
 * The name to show for the other side of a conversation or order: the shop's name when they act
 * as a shop, their own name otherwise, "Former member" when they have left.
 */
export function participantDisplayName(participant: Participant): string {
  if (participant?.context_type === 'shop' && participant.shop?.shop_name) {
    return participant.shop.shop_name;
  }
  return memberDisplayName(participant?.member);
}
