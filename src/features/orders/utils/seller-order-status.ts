import {
  AUTO_DELIVER_AFTER_DAYS,
  VERIFICATION_WINDOW_DAYS,
  notShippedReportOpensAt,
} from '@/features/orders/utils/lifecycle';
import { formatDate } from '@/features/shared/utils/dates';
import { countLabel } from '@/features/shared/utils/format';

/**
 * The seller's words for an order, in one place: the Sales row, the seller's order panel, the
 * Payouts page and the hub all read from here, as the buyer's side reads `describeBuyerOrder`.
 *
 * Two questions a seller asks of every sale: what do I do now, and where is my money. The money
 * line never says "paid" while the seller has no payout account: released money is released from
 * the hold, and waits for payouts to be set up.
 */

export type SellerOrderInput = {
  id: string;
  status: string;
  escrow_status: string;
  fulfillment_method: string | null;
  amount_cents: number;
  nessi_fee_cents: number;
  shipping_cost_cents: number;
  created_at: string;
  shipped_at: string | null;
  delivered_at: string | null;
  verification_deadline: string | null;
  released_at: string | null;
  release_claimed_at?: string | null;
  buyer_accepted_at: string | null;
  /** The buyer's name, or null when they deleted their account. */
  buyerName: string | null;
};

export type PayoutReadiness = {
  /** The seller has a connected payout account, so released money actually reaches them. */
  payoutsReady: boolean;
};

export type SellerMoneyState =
  | 'held'
  | 'releasing'
  | 'paid_out'
  | 'awaiting_payouts'
  | 'review'
  | 'refunded';

export type SellerMoney = {
  state: SellerMoneyState;
  /** A few words for a row: "Held", "Releasing", "Paid out on Nov 28". */
  label: string;
  /** One sentence for the panel. */
  sentence: string;
};

export type SellerOrderAction = 'ship' | 'mark_picked_up' | 'message_buyer';
export type SellerOrderTone = 'waiting' | 'action' | 'done' | 'attention' | 'neutral';

export type SellerOrderView = {
  label: string;
  tone: SellerOrderTone;
  headline: string;
  nextStep: string;
  primary: SellerOrderAction | null;
  secondary: SellerOrderAction[];
  money: SellerMoney;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function shortDate(iso: string | Date): string {
  return formatDate(iso, { style: 'short' });
}

function addDays(iso: string, days: number): Date {
  return new Date(new Date(iso).getTime() + days * DAY_MS);
}

/** What the seller receives for an order: the total less Nessi's fee. */
export function sellerNetCents(order: { amount_cents: number; nessi_fee_cents: number }): number {
  return order.amount_cents - order.nessi_fee_cents;
}

export function describeSellerMoney(
  order: SellerOrderInput,
  { payoutsReady }: PayoutReadiness,
  now: Date = new Date(),
): SellerMoney {
  const isPickup = order.fulfillment_method === 'pickup';

  if (order.status === 'refunded' || order.escrow_status === 'refunded') {
    return {
      state: 'refunded',
      label: 'Refunded',
      sentence: 'The buyer was refunded, so nothing is paid out for this sale.',
    };
  }

  if (order.status === 'disputed' || order.escrow_status === 'disputed') {
    return {
      state: 'review',
      label: 'Under review',
      sentence: 'Held while we review the buyer’s report. We’ll email you either way.',
    };
  }

  if (order.escrow_status === 'released' || order.status === 'released') {
    const when = order.released_at ? shortDate(order.released_at) : null;
    if (payoutsReady) {
      return {
        state: 'paid_out',
        label: when ? `Paid out on ${when}` : 'Paid out',
        sentence: when
          ? `Released and paid out to your account on ${when}.`
          : 'Released and paid out to your account.',
      };
    }
    return {
      state: 'awaiting_payouts',
      label: 'Waiting: set up payouts',
      sentence: `${when ? `Released from the hold on ${when}. ` : 'Released from the hold. '}Nessi keeps it for you until payouts are set up, which is coming soon.`,
    };
  }

  // Still held.
  if (order.release_claimed_at) {
    return { state: 'releasing', label: 'Releasing', sentence: 'Being released to you now.' };
  }

  if (order.status === 'delivered' || order.status === 'verification') {
    const deadline = order.verification_deadline;
    if (deadline && new Date(deadline).getTime() > now.getTime()) {
      return {
        state: 'held',
        label: `Held until ${shortDate(deadline)}`,
        sentence: `Held until the buyer confirms, or ${shortDate(deadline)}.`,
      };
    }
    return {
      state: 'releasing',
      label: 'Releasing',
      sentence: 'The buyer’s check period has ended, so it’s being released to you.',
    };
  }

  if (order.status === 'shipped') {
    const releasesBy = order.shipped_at
      ? shortDate(addDays(order.shipped_at, AUTO_DELIVER_AFTER_DAYS + VERIFICATION_WINDOW_DAYS))
      : null;
    return {
      state: 'held',
      label: 'Held',
      sentence: releasesBy
        ? `Held until the buyer confirms, or ${releasesBy}.`
        : 'Held until the buyer confirms it arrived.',
    };
  }

  return {
    state: 'held',
    label: 'Held',
    sentence: isPickup
      ? 'Held by Nessi until the buyer collects it and confirms.'
      : 'Held by Nessi until you ship and the buyer confirms it arrived.',
  };
}

export function describeSellerOrder(
  order: SellerOrderInput,
  readiness: PayoutReadiness,
  now: Date = new Date(),
): SellerOrderView {
  const view = describeSellerOrderStage(order, readiness, now);
  if (order.buyerName) return view;
  // The buyer deleted their account ("Former member"): there is no one to message.
  const secondary = view.secondary.filter((a) => a !== 'message_buyer');
  const primary = view.primary === 'message_buyer' ? (secondary.shift() ?? null) : view.primary;
  return {
    ...view,
    primary,
    secondary,
    nextStep: view.nextStep
      .replace(/; reply to them by message if you can help\./, '.')
      .replace(/ by message/g, ''),
  };
}

/**
 * The "Local pickup" block on the seller's order page: an instruction while the handover is to
 * come, and what happened once it has. A finished pickup used to keep saying "Agree the time and
 * place with Former member by message". Null for a shipped order.
 */
export function sellerPickupNote(
  order: SellerOrderInput,
): { summary: string; hint: string | null } | null {
  if (order.fulfillment_method !== 'pickup') return null;
  const collected = order.delivered_at ? ` on ${shortDate(order.delivered_at)}` : '';
  switch (order.status) {
    case 'paid':
      return {
        summary: 'The buyer collects it from you.',
        hint: order.buyerName
          ? `Agree the time and place with ${order.buyerName} by message. Meet somewhere public, and hand it over once they’ve seen it.`
          : 'Meet somewhere public, and hand it over once they’ve seen it.',
      };
    case 'delivered':
    case 'verification':
    case 'disputed':
      return { summary: `Collected in person${collected}.`, hint: null };
    case 'released':
      return {
        summary: `Collected in person${collected}.`,
        hint: order.released_at
          ? `Complete on ${shortDate(order.released_at)}.`
          : 'This sale is complete.',
      };
    case 'refunded':
      return { summary: 'Local pickup. This order was refunded.', hint: null };
    default:
      return { summary: 'Local pickup.', hint: null };
  }
}

function describeSellerOrderStage(
  order: SellerOrderInput,
  readiness: PayoutReadiness,
  now: Date,
): SellerOrderView {
  const buyer = order.buyerName ?? 'the buyer';
  const isPickup = order.fulfillment_method === 'pickup';
  const money = describeSellerMoney(order, readiness, now);

  switch (order.status) {
    case 'paid': {
      const by = shortDate(notShippedReportOpensAt(order));
      if (isPickup) {
        return {
          label: 'Arrange pickup',
          tone: 'action',
          headline: `Arrange the pickup with ${buyer}`,
          nextStep: `Agree a time and place by message. Once they have it, mark it picked up and their ${VERIFICATION_WINDOW_DAYS}-day check begins. If it isn’t arranged by ${by}, the buyer can report it.`,
          primary: 'message_buyer',
          secondary: ['mark_picked_up'],
          money,
        };
      }
      return {
        label: 'To ship',
        tone: 'action',
        headline: `Ship it to ${buyer}`,
        nextStep: `Pack it, ship it to the address below and add the tracking number so the buyer can follow it. If it hasn’t shipped by ${by}, the buyer can report it.`,
        primary: 'ship',
        secondary: ['message_buyer'],
        money,
      };
    }
    case 'shipped':
      return {
        label: 'Shipped',
        tone: 'waiting',
        headline: 'On its way to the buyer',
        nextStep: `Nothing to do. When it arrives the buyer has ${VERIFICATION_WINDOW_DAYS} days to check it over.`,
        primary: null,
        secondary: ['message_buyer'],
        money,
      };
    case 'delivered':
    case 'verification':
      return {
        label: isPickup ? 'Collected' : 'Arrived',
        tone: 'waiting',
        headline: isPickup ? 'The buyer has it' : 'It arrived',
        nextStep:
          money.state === 'held' && order.verification_deadline
            ? `The buyer is checking it over. Your money releases when they confirm, or on its own on ${shortDate(order.verification_deadline)}.`
            : 'The check period has ended. Nothing to do.',
        primary: null,
        secondary: ['message_buyer'],
        money,
      };
    case 'released':
      return {
        label: 'Complete',
        tone: 'done',
        headline: 'Complete',
        nextStep: order.buyer_accepted_at
          ? 'The buyer confirmed it was as described.'
          : 'The buyer’s check period ended without a problem.',
        primary: null,
        secondary: [],
        money,
      };
    case 'disputed':
      return {
        label: 'Under review',
        tone: 'attention',
        headline: 'Under review',
        nextStep:
          'The buyer reported a problem. We review it and email you; reply to them by message if you can help.',
        primary: null,
        secondary: ['message_buyer'],
        money,
      };
    case 'refunded':
      return {
        label: 'Refunded',
        tone: 'neutral',
        headline: 'Refunded',
        nextStep: 'This order was refunded to the buyer.',
        primary: null,
        secondary: [],
        money,
      };
    default:
      return {
        label: 'In progress',
        tone: 'waiting',
        headline: 'In progress',
        nextStep: 'We’ll update this as the order moves.',
        primary: null,
        secondary: [],
        money,
      };
  }
}

/** The pill color for each tone, from the semantic pill set (same mapping as the buyer's). */
export const SELLER_TONE_PILL = {
  waiting: 'primary',
  action: 'warning',
  done: 'success',
  attention: 'error',
  neutral: 'default',
} as const satisfies Record<SellerOrderTone, string>;

// ─── Sales tabs ─────────────────────────────────────────────────────────────

export type SalesTab = 'action_required' | 'shipped' | 'under_review' | 'completed';

/**
 * The tabs read for both fulfillment methods: "To do" is shipping or handing over, and "With buyer"
 * holds a parcel on its way and a pickup already collected (it was "Shipped", which filed a
 * collected pickup under a word that does not describe it). `empty` is the line for an empty tab.
 */
export const SALES_TABS: { key: SalesTab; label: string; statuses: string[]; empty: string }[] = [
  {
    key: 'action_required',
    label: 'To do',
    statuses: ['paid'],
    empty: 'Nothing to ship or hand over right now.',
  },
  {
    key: 'shipped',
    label: 'With buyer',
    statuses: ['shipped', 'delivered', 'verification'],
    empty: 'Nothing on its way or with a buyer right now.',
  },
  {
    key: 'under_review',
    label: 'Under review',
    statuses: ['disputed'],
    empty: 'No sales under review.',
  },
  {
    key: 'completed',
    label: 'Completed',
    statuses: ['released', 'refunded'],
    empty: 'No completed sales yet.',
  },
];

export function salesTabFor(status: string): SalesTab {
  return SALES_TABS.find((tab) => tab.statuses.includes(status))?.key ?? 'action_required';
}

/** The tab Sales opens on: the first, in tab order, that has an order. */
export function firstSalesTabWithOrders(orders: { status: string }[]): SalesTab {
  for (const tab of SALES_TABS) {
    if (orders.some((o) => tab.statuses.includes(o.status))) return tab.key;
  }
  return 'action_required';
}

// ─── Earnings ───────────────────────────────────────────────────────────────

export type EarningsBucket<T> = { cents: number; orders: T[] };

export type SellerEarnings<T> = {
  held: EarningsBucket<T>;
  releasing: EarningsBucket<T>;
  review: EarningsBucket<T>;
  released: EarningsBucket<T> & { state: 'paid_out' | 'awaiting_payouts' };
};

/**
 * Where every sale's money is, totalled: what the seller receives (total less the fee) per state.
 * Computed from orders, so it works with no payment processor connected.
 */
export function summarizeSellerEarnings<T extends SellerOrderInput>(
  orders: T[],
  readiness: PayoutReadiness,
  now: Date = new Date(),
): SellerEarnings<T> {
  const empty = (): EarningsBucket<T> => ({ cents: 0, orders: [] });
  const summary: SellerEarnings<T> = {
    held: empty(),
    releasing: empty(),
    review: empty(),
    released: { ...empty(), state: readiness.payoutsReady ? 'paid_out' : 'awaiting_payouts' },
  };
  for (const order of orders) {
    const { state } = describeSellerMoney(order, readiness, now);
    const bucket =
      state === 'held'
        ? summary.held
        : state === 'releasing'
          ? summary.releasing
          : state === 'review'
            ? summary.review
            : state === 'paid_out' || state === 'awaiting_payouts'
              ? summary.released
              : null;
    if (!bucket) continue;
    bucket.cents += sellerNetCents(order);
    bucket.orders.push(order);
  }
  return summary;
}

/** An order as loaded for the seller, in the shape the functions above read. */
export function toSellerOrderInput(order: {
  id: string;
  status: string;
  escrow_status: string;
  fulfillment_method: string | null;
  amount_cents: number;
  nessi_fee_cents: number;
  shipping_cost_cents: number;
  created_at: string;
  shipped_at: string | null;
  delivered_at: string | null;
  verification_deadline: string | null;
  released_at: string | null;
  release_claimed_at?: string | null;
  buyer_accepted_at: string | null;
  buyer: { first_name: string; last_name: string } | null;
}): SellerOrderInput {
  const name = order.buyer ? `${order.buyer.first_name} ${order.buyer.last_name}`.trim() : '';
  return {
    id: order.id,
    status: order.status,
    escrow_status: order.escrow_status,
    fulfillment_method: order.fulfillment_method,
    amount_cents: order.amount_cents,
    nessi_fee_cents: order.nessi_fee_cents,
    shipping_cost_cents: order.shipping_cost_cents,
    created_at: order.created_at,
    shipped_at: order.shipped_at,
    delivered_at: order.delivered_at,
    verification_deadline: order.verification_deadline,
    released_at: order.released_at,
    release_claimed_at: order.release_claimed_at ?? null,
    buyer_accepted_at: order.buyer_accepted_at,
    buyerName: name || null,
  };
}

// ─── The seller's to-do ─────────────────────────────────────────────────────

/** Sales still in progress, by what they wait on: the seller (ship, hand over) or the buyer. */
export type SellerWorkCounts = {
  /** Paid, shipping: waiting for the seller to ship. */
  toShip: number;
  /** Paid, pickup: waiting for the seller to hand it over. */
  toHandOver: number;
  /** Shipped, or collected and in the buyer's check period. */
  withBuyer: number;
};

const WITH_BUYER_STATUSES = new Set(['shipped', 'delivered', 'verification']);

export function countSellerWork(
  orders: { status: string; fulfillment_method: string | null }[],
): SellerWorkCounts {
  const counts: SellerWorkCounts = { toShip: 0, toHandOver: 0, withBuyer: 0 };
  for (const order of orders) {
    if (order.status === 'paid') {
      if (order.fulfillment_method === 'pickup') counts.toHandOver += 1;
      else counts.toShip += 1;
    } else if (WITH_BUYER_STATUSES.has(order.status)) {
      counts.withBuyer += 1;
    }
  }
  return counts;
}

/** "2 waiting for you to ship, 1 to hand over, 3 sales with the buyer"; empty parts left out. */
export function describeSellerWork({ toShip, toHandOver, withBuyer }: SellerWorkCounts): string {
  const parts: string[] = [];
  if (toShip > 0) parts.push(`${toShip} waiting for you to ship`);
  if (toHandOver > 0) parts.push(`${toHandOver} to hand over`);
  if (withBuyer > 0) parts.push(`${countLabel(withBuyer, 'sale')} with the buyer`);
  return parts.join(', ');
}

/** The one next step a new sale asks of the seller, for its fulfillment method. */
export function soldNextStep(fulfillmentMethod: string | null): string {
  return fulfillmentMethod === 'pickup' ? 'Arrange the pickup.' : 'Ship it.';
}
