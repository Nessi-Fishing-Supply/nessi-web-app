import { describe, expect, it } from 'vitest';
import { sellerNextSteps } from '../seller-next-steps';

describe('sellerNextSteps', () => {
  it('puts sales to ship first, then the newest draft', () => {
    const steps = sellerNextSteps({
      toShip: 2,
      drafts: [
        { id: 'd1', title: 'Old draft', updated_at: '2026-11-01T00:00:00Z' },
        { id: 'd2', title: 'Newer draft', updated_at: '2026-11-20T00:00:00Z' },
      ],
    });
    expect(steps).toEqual([
      { id: 'ship', label: '2 sales to ship', href: '/dashboard/sales' },
      {
        id: 'draft',
        label: 'Finish Your Draft: Newer draft',
        href: '/dashboard/listings/new?draftId=d2',
      },
    ]);
  });

  it('says one sale in the singular and names an untitled draft plainly', () => {
    const steps = sellerNextSteps({
      toShip: 1,
      drafts: [{ id: 'd1', title: '', updated_at: '2026-11-01T00:00:00Z' }],
    });
    expect(steps[0].label).toBe('1 sale to ship');
    expect(steps[1].label).toBe('Finish Your Draft');
  });

  it('is empty when there is nothing waiting', () => {
    expect(sellerNextSteps({ toShip: 0, drafts: [] })).toEqual([]);
  });
});
