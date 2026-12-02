import { describe, expect, it } from 'vitest';
import {
  AUTO_DELIVER_AFTER_DAYS,
  RELEASABLE_STATUSES,
  VERIFICATION_WINDOW_DAYS,
  acceptUpdate,
  buyerAcceptStatuses,
  canBuyerAccept,
  canSellerMarkPickedUp,
  isAutoDeliverable,
  canBuyerConfirmDelivery,
  deliveredUpdate,
  isReleasable,
} from '../lifecycle';

const NOW = new Date('2026-12-02T12:00:00Z');
const days = (n: number) => n * 24 * 60 * 60 * 1000;

describe('deliveredUpdate', () => {
  it('marks delivered and opens the 3-day check window from that moment', () => {
    expect(VERIFICATION_WINDOW_DAYS).toBe(3);
    expect(deliveredUpdate(NOW)).toEqual({
      status: 'delivered',
      delivered_at: NOW.toISOString(),
      verification_deadline: new Date(NOW.getTime() + days(3)).toISOString(),
    });
  });
});

describe('buyer actions — local pickup', () => {
  it('lets the buyer say they collected a pickup order as soon as it is paid', () => {
    expect(canBuyerConfirmDelivery('paid', 'pickup')).toBe(true);
    expect(canBuyerConfirmDelivery('delivered', 'pickup')).toBe(false);
    expect(canBuyerConfirmDelivery('paid', 'shipping')).toBe(false);
  });

  it('lets the buyer accept a collected order from payment onward', () => {
    expect(canBuyerAccept('paid', 'pickup')).toBe(true);
    expect(canBuyerAccept('delivered', 'pickup')).toBe(true);
    expect(canBuyerAccept('released', 'pickup')).toBe(false);
    expect(canBuyerAccept('paid', 'shipping')).toBe(false);
  });
});

describe('buyer actions', () => {
  it('lets the buyer say it arrived as soon as it has shipped', () => {
    expect(canBuyerConfirmDelivery('shipped')).toBe(true);
    expect(canBuyerConfirmDelivery('paid')).toBe(false);
    expect(canBuyerConfirmDelivery('delivered')).toBe(false);
  });

  it('lets the buyer accept on delivery, without waiting for the 30-day fallback', () => {
    expect(canBuyerAccept('shipped')).toBe(true);
    expect(canBuyerAccept('delivered')).toBe(true);
    expect(canBuyerAccept('verification')).toBe(true);
    expect(canBuyerAccept('paid')).toBe(false);
    expect(canBuyerAccept('disputed')).toBe(false);
    expect(canBuyerAccept('released')).toBe(false);
  });

  it('records delivery too when the buyer accepts straight from shipped', () => {
    const update = acceptUpdate({ delivered_at: null }, NOW);
    expect(update).toMatchObject({
      status: 'released',
      escrow_status: 'released',
      buyer_accepted_at: NOW.toISOString(),
      released_at: NOW.toISOString(),
      delivered_at: NOW.toISOString(),
    });
    expect(acceptUpdate({ delivered_at: '2026-11-30T00:00:00Z' }, NOW)).not.toHaveProperty(
      'delivered_at',
    );
  });
});

describe('isReleasable (the auto-release cron)', () => {
  const delivered = {
    status: 'delivered',
    escrow_status: 'held',
    buyer_accepted_at: null,
    verification_deadline: new Date(NOW.getTime() - 1000).toISOString(),
  };

  it('releases a delivered order once its 3-day window has passed', () => {
    expect(RELEASABLE_STATUSES).toContain('delivered');
    expect(isReleasable(delivered, NOW)).toBe(true);
  });

  it('still releases the legacy verification status', () => {
    expect(isReleasable({ ...delivered, status: 'verification' }, NOW)).toBe(true);
  });

  it('waits while the window is open', () => {
    const open = {
      ...delivered,
      verification_deadline: new Date(NOW.getTime() + 1000).toISOString(),
    };
    expect(isReleasable(open, NOW)).toBe(false);
  });

  it('never releases a disputed, accepted, unheld or undelivered order', () => {
    expect(isReleasable({ ...delivered, status: 'disputed' }, NOW)).toBe(false);
    expect(isReleasable({ ...delivered, escrow_status: 'disputed' }, NOW)).toBe(false);
    expect(isReleasable({ ...delivered, buyer_accepted_at: NOW.toISOString() }, NOW)).toBe(false);
    expect(isReleasable({ ...delivered, status: 'shipped' }, NOW)).toBe(false);
    expect(isReleasable({ ...delivered, verification_deadline: null }, NOW)).toBe(false);
  });

  it('keeps the 30-day auto-deliver fallback for buyers who never say it arrived', () => {
    expect(AUTO_DELIVER_AFTER_DAYS).toBe(30);
  });
});

describe('local pickup — the seller hands it over', () => {
  it('lets the seller mark a paid pickup order picked up, and nothing else', () => {
    expect(canSellerMarkPickedUp('paid', 'pickup')).toBe(true);
    expect(canSellerMarkPickedUp('paid', 'shipping')).toBe(false);
    expect(canSellerMarkPickedUp('delivered', 'pickup')).toBe(false);
    expect(canSellerMarkPickedUp('released', 'pickup')).toBe(false);
    expect(canSellerMarkPickedUp('disputed', 'pickup')).toBe(false);
  });

  it('starts the same 3-day window, after which auto-release pays the seller', () => {
    const update = deliveredUpdate(NOW);
    const later = new Date(NOW.getTime() + days(3) + 1000);
    expect(isReleasable({ ...update, escrow_status: 'held', buyer_accepted_at: null }, later)).toBe(
      true,
    );
  });
});

describe('isAutoDeliverable (the auto-deliver cron)', () => {
  const old = new Date(NOW.getTime() - days(31)).toISOString();
  const recent = new Date(NOW.getTime() - days(5)).toISOString();

  it('assumes a shipped order arrived 30 days after shipping', () => {
    expect(
      isAutoDeliverable(
        { status: 'shipped', fulfillment_method: 'shipping', shipped_at: old, created_at: old },
        NOW,
      ),
    ).toBe(true);
    expect(
      isAutoDeliverable(
        { status: 'shipped', fulfillment_method: 'shipping', shipped_at: recent, created_at: old },
        NOW,
      ),
    ).toBe(false);
  });

  it('does not strand a pickup order nobody marked: 30 days after payment it is assumed collected', () => {
    expect(
      isAutoDeliverable(
        { status: 'paid', fulfillment_method: 'pickup', shipped_at: null, created_at: old },
        NOW,
      ),
    ).toBe(true);
    expect(
      isAutoDeliverable(
        { status: 'paid', fulfillment_method: 'pickup', shipped_at: null, created_at: recent },
        NOW,
      ),
    ).toBe(false);
  });

  it('never auto-delivers an unshipped shipping order', () => {
    expect(
      isAutoDeliverable(
        { status: 'paid', fulfillment_method: 'shipping', shipped_at: null, created_at: old },
        NOW,
      ),
    ).toBe(false);
  });
});

describe('buyerAcceptStatuses (the escrow claim)', () => {
  it('matches canBuyerAccept for both methods', () => {
    for (const method of ['shipping', 'pickup']) {
      for (const status of [
        'paid',
        'shipped',
        'delivered',
        'verification',
        'released',
        'disputed',
      ]) {
        expect(buyerAcceptStatuses(method).includes(status)).toBe(canBuyerAccept(status, method));
      }
    }
  });
});
