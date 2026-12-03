import { describe, expect, it } from 'vitest';

import { FORMER_MEMBER, memberDisplayName, participantDisplayName } from '../format-name';

describe('memberDisplayName', () => {
  it('joins first and last name', () => {
    expect(memberDisplayName({ first_name: 'Ana', last_name: 'Ruiz' })).toBe('Ana Ruiz');
  });

  it('copes with one half missing', () => {
    expect(memberDisplayName({ first_name: 'Ana', last_name: null })).toBe('Ana');
    expect(memberDisplayName({ first_name: '', last_name: 'Ruiz' })).toBe('Ruiz');
  });

  it('names a deleted account "Former member", never "Unknown"', () => {
    expect(memberDisplayName(null)).toBe(FORMER_MEMBER);
    expect(memberDisplayName(undefined)).toBe('Former member');
    expect(memberDisplayName({ first_name: ' ', last_name: '' })).toBe('Former member');
  });
});

describe('participantDisplayName', () => {
  it('uses the shop name when the participant speaks as a shop', () => {
    expect(
      participantDisplayName({
        context_type: 'shop',
        shop: { shop_name: 'Tackle Box' },
        member: { first_name: 'Ana', last_name: 'Ruiz' },
      }),
    ).toBe('Tackle Box');
  });

  it('uses the member name otherwise', () => {
    expect(
      participantDisplayName({
        context_type: 'member',
        shop: null,
        member: { first_name: 'Ana', last_name: 'Ruiz' },
      }),
    ).toBe('Ana Ruiz');
  });

  it('falls back to "Former member" for a missing participant', () => {
    expect(participantDisplayName(undefined)).toBe('Former member');
  });
});
