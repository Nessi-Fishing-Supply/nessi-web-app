import { describe, expect, it } from 'vitest';
import { orderParticipantsForViewer } from '../thread-counterpart';

const HANK = 'hank'; // owns the shop; the shop's participant row carries his member id
const EARL = 'earl'; // shop staff
const DEV = 'dev'; // the buyer
const SHOP = 'shop-ozark';

const row = (member_id: string, context_type: 'member' | 'shop', context_id: string) => ({
  member_id,
  context_type,
  context_id,
  member: { id: member_id },
});

// What the row and the header read: the first participant who is not the viewer.
const firstOther = (rows: ReturnType<typeof row>[], viewer: string) =>
  rows.find((p) => p.member.id !== viewer);

describe('orderParticipantsForViewer (verify-seller #5)', () => {
  const shopFirst = [row(HANK, 'shop', SHOP), row(DEV, 'member', DEV)];

  it('in shop context the counterpart is the buyer, for staff who have not replied', () => {
    const ordered = orderParticipantsForViewer(shopFirst, EARL, { type: 'shop', shopId: SHOP });
    expect(firstOther(ordered, EARL)?.member_id).toBe(DEV);
  });

  it('in shop context the counterpart is the buyer, after staff replied and joined', () => {
    const rows = [row(HANK, 'shop', SHOP), row(EARL, 'shop', SHOP), row(DEV, 'member', DEV)];
    const ordered = orderParticipantsForViewer(rows, EARL, { type: 'shop', shopId: SHOP });
    expect(firstOther(ordered, EARL)?.member_id).toBe(DEV);
    expect(firstOther(ordered, HANK)?.member_id).toBe(DEV);
  });

  it('in the buyer’s inbox the counterpart is the shop', () => {
    const rows = [row(DEV, 'member', DEV), row(EARL, 'shop', SHOP), row(HANK, 'shop', SHOP)];
    const ordered = orderParticipantsForViewer(rows, DEV, { type: 'member' });
    const other = firstOther(ordered, DEV)!;
    expect(other.context_type).toBe('shop');
    expect(other.context_id).toBe(SHOP);
  });

  it('a member-to-member thread keeps the other member as the counterpart', () => {
    const rows = [row(DEV, 'member', DEV), row(EARL, 'member', EARL)];
    const ordered = orderParticipantsForViewer(rows, DEV, { type: 'member' });
    expect(firstOther(ordered, DEV)?.member_id).toBe(EARL);
  });

  it('keeps every participant', () => {
    expect(
      orderParticipantsForViewer(shopFirst, EARL, { type: 'shop', shopId: SHOP }),
    ).toHaveLength(2);
  });
});
