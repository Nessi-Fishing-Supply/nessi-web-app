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
  PROBLEM_REASONS,
  canBuyerReportProblem,
  disputeUpdate,
  isProblemReason,
  problemReportStatuses,
  NOT_SHIPPED_REPORT_AFTER_DAYS,
  notShippedReportOpensAt,
  canBuyerReportNotShipped,
  availableProblemReasons,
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

describe('reporting a problem', () => {
  const order = (overrides: Record<string, unknown> = {}) => ({
    status: 'shipped',
    escrow_status: 'held',
    fulfillment_method: 'shipping',
    verification_deadline: null as string | null,
    ...overrides,
  });

  it('is open from shipment while the money is held', () => {
    expect(canBuyerReportProblem(order(), NOW)).toBe(true);
    expect(canBuyerReportProblem(order({ status: 'paid' }), NOW)).toBe(false);
  });

  it('is closed on a pickup order still awaiting pickup, and open once it was collected', () => {
    const open = new Date(NOW.getTime() + days(1)).toISOString();
    expect(
      canBuyerReportProblem(order({ status: 'paid', fulfillment_method: 'pickup' }), NOW),
    ).toBe(false);
    expect(
      canBuyerReportProblem(
        order({ status: 'delivered', fulfillment_method: 'pickup', verification_deadline: open }),
        NOW,
      ),
    ).toBe(true);
  });

  it('still lets the buyer confirm a pickup they collected while it is paid', () => {
    expect(canBuyerConfirmDelivery('paid', 'pickup')).toBe(true);
  });

  it('stays open through the 3-day check window and closes when it ends', () => {
    const open = new Date(NOW.getTime() + days(1)).toISOString();
    const closed = new Date(NOW.getTime() - 1).toISOString();
    expect(
      canBuyerReportProblem(order({ status: 'delivered', verification_deadline: open }), NOW),
    ).toBe(true);
    expect(
      canBuyerReportProblem(order({ status: 'delivered', verification_deadline: closed }), NOW),
    ).toBe(false);
  });

  it('is never open after release, refund or an earlier dispute', () => {
    expect(
      canBuyerReportProblem(order({ status: 'released', escrow_status: 'released' }), NOW),
    ).toBe(false);
    expect(
      canBuyerReportProblem(order({ status: 'refunded', escrow_status: 'refunded' }), NOW),
    ).toBe(false);
    expect(
      canBuyerReportProblem(order({ status: 'disputed', escrow_status: 'disputed' }), NOW),
    ).toBe(false);
    // Status not yet updated, but the money has moved.
    expect(
      canBuyerReportProblem(order({ status: 'delivered', escrow_status: 'released' }), NOW),
    ).toBe(false);
  });

  it('freezes item reports only once the buyer could have the item', () => {
    expect(problemReportStatuses('shipping')).toEqual(['shipped', 'delivered', 'verification']);
    expect(problemReportStatuses('pickup')).toEqual(['delivered', 'verification']);
  });

  it('freezes the order and its escrow together', () => {
    expect(disputeUpdate()).toEqual({ status: 'disputed', escrow_status: 'disputed' });
  });

  it('offers a fixed list of reasons, each with a label', () => {
    expect(PROBLEM_REASONS.map((r) => r.value)).toEqual([
      'not_as_described',
      'damaged',
      'wrong_item',
      'never_arrived',
      'not_shipped',
      'other',
    ]);
    expect(isProblemReason('damaged')).toBe(true);
    expect(isProblemReason('changed_my_mind')).toBe(false);
  });
});

describe("the seller never ships (the buyer's way out of a stalled order)", () => {
  const paidAt = (daysAgo: number) => new Date(NOW.getTime() - days(daysAgo)).toISOString();
  const order = (overrides: Record<string, unknown> = {}) => ({
    status: 'paid',
    escrow_status: 'held',
    fulfillment_method: 'shipping',
    verification_deadline: null as string | null,
    created_at: paidAt(1),
    ...overrides,
  });

  it('waits 5 days after payment for a shipped order and 7 for a pickup', () => {
    expect(NOT_SHIPPED_REPORT_AFTER_DAYS).toEqual({ shipping: 5, pickup: 7 });
    expect(notShippedReportOpensAt(order({ created_at: '2026-12-01T12:00:00Z' }))).toEqual(
      new Date('2026-12-06T12:00:00Z'),
    );
    expect(
      notShippedReportOpensAt(
        order({ created_at: '2026-12-01T12:00:00Z', fulfillment_method: 'pickup' }),
      ),
    ).toEqual(new Date('2026-12-08T12:00:00Z'));
  });

  it('is closed before the wait is over and open after it', () => {
    expect(canBuyerReportNotShipped(order({ created_at: paidAt(4.9) }), NOW)).toBe(false);
    expect(canBuyerReportNotShipped(order({ created_at: paidAt(5) }), NOW)).toBe(true);
    expect(
      canBuyerReportNotShipped(order({ created_at: paidAt(6), fulfillment_method: 'pickup' }), NOW),
    ).toBe(false);
    expect(
      canBuyerReportNotShipped(order({ created_at: paidAt(7), fulfillment_method: 'pickup' }), NOW),
    ).toBe(true);
  });

  it('closes once the seller ships, or once the money has moved', () => {
    expect(canBuyerReportNotShipped(order({ created_at: paidAt(9), status: 'shipped' }), NOW)).toBe(
      false,
    );
    expect(
      canBuyerReportNotShipped(
        order({ created_at: paidAt(9), status: 'disputed', escrow_status: 'disputed' }),
        NOW,
      ),
    ).toBe(false);
  });

  it('offers only "seller hasn\'t shipped" on a stalled shipped order', () => {
    expect(availableProblemReasons(order({ created_at: paidAt(1) }), NOW)).toEqual([]);
    expect(
      availableProblemReasons(order({ created_at: paidAt(6) }), NOW).map((r) => r.value),
    ).toEqual(['not_shipped']);
  });

  it('offers the item reasons once it has shipped, without "not shipped"', () => {
    expect(
      availableProblemReasons(order({ status: 'shipped', created_at: paidAt(9) }), NOW).map(
        (r) => r.value,
      ),
    ).toEqual(['not_as_described', 'damaged', 'wrong_item', 'never_arrived', 'other']);
  });

  it('adds "not arranged" to a pickup order only after its 7 days, and names it for pickup', () => {
    const early = availableProblemReasons(
      order({ fulfillment_method: 'pickup', created_at: paidAt(2) }),
      NOW,
    );
    expect(early.map((r) => r.value)).not.toContain('not_shipped');
    const late = availableProblemReasons(
      order({ fulfillment_method: 'pickup', created_at: paidAt(8) }),
      NOW,
    );
    expect(late.find((r) => r.value === 'not_shipped')?.label).toBe(
      'Seller Hasn\u2019t Arranged the Pickup',
    );
    expect(late.map((r) => r.value)).not.toContain('never_arrived');
  });

  it('offers a pickup order awaiting pickup no item reason, even after the 7 days', () => {
    const late = availableProblemReasons(
      order({ fulfillment_method: 'pickup', created_at: paidAt(8) }),
      NOW,
    );
    expect(late.map((r) => r.value)).toEqual(['not_shipped']);
  });
});
