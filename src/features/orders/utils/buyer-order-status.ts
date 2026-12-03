import {
  NOT_SHIPPED_REPORT_AFTER_DAYS,
  VERIFICATION_WINDOW_DAYS,
  canBuyerReportNotShipped,
  canBuyerReportProblem,
  notShippedReportOpensAt,
} from '@/features/orders/utils/lifecycle';
import { formatDate } from '@/features/shared/utils/dates';

/**
 * The buyer's words for an order, in one place: the orders list row and the order page both read
 * from here. The escrow ledger (`paid → shipped → delivered → released`) stays in the database; the
 * buyer is told about their gear and their money — who it is waiting on, what happens next, and
 * the one thing they can do now.
 */

export type BuyerOrderInput = {
  status: string;
  escrow_status: string;
  fulfillment_method: string | null;
  created_at: string;
  shipped_at: string | null;
  delivered_at: string | null;
  verification_deadline: string | null;
  released_at: string | null;
  buyer_accepted_at: string | null;
  carrier: string | null;
  /** The shop's name when a shop sold it, otherwise the member's. */
  sellerName: string;
  /** "City, ST" for a pickup order, as the listing published it. Never a street address. */
  pickupPlace?: string | null;
  /** The seller deleted their account ("Former member"): there is no one to message. */
  sellerGone?: boolean;
};

export type BuyerOrderAction =
  | 'message_seller'
  | 'confirm_collected'
  | 'confirm_arrived'
  | 'accept'
  | 'leave_review';

/** Drives the pill color: waiting on someone else, the buyer's move, done, trouble, closed. */
export type BuyerOrderTone = 'waiting' | 'action' | 'done' | 'attention' | 'neutral';

export type BuyerOrderView = {
  /** Two or three words for the pill on the list row and the page. */
  label: string;
  tone: BuyerOrderTone;
  headline: string;
  /** One sentence: what happens next. */
  nextStep: string;
  /** The one full-width primary button, if the buyer has a move. */
  primary: BuyerOrderAction | null;
  /** Quieter buttons, in order. */
  secondary: BuyerOrderAction[];
  /** Which report the "Report a problem" link opens, or none. */
  report: 'problem' | 'not_shipped' | null;
  /** The line beside the report link (or in its place, before it opens). */
  reportNote: string | null;
};

function shortDate(iso: string | Date): string {
  return formatDate(iso, { style: 'short' });
}

export function describeBuyerOrder(order: BuyerOrderInput, now: Date = new Date()): BuyerOrderView {
  const view = describeBuyerOrderStage(order, now);
  if (!order.sellerGone) return view;
  // No one to message: drop the action, and a sentence that asks for one.
  const secondary = view.secondary.filter((a) => a !== 'message_seller');
  const primary = view.primary === 'message_seller' ? (secondary.shift() ?? null) : view.primary;
  return {
    ...view,
    primary,
    secondary,
    nextStep: view.nextStep.replace(/ by message/g, ''),
  };
}

function describeBuyerOrderStage(order: BuyerOrderInput, now: Date): BuyerOrderView {
  const seller = order.sellerName;
  const isPickup = order.fulfillment_method === 'pickup';
  const canReport = canBuyerReportProblem(order, now);
  const notShippedOpen = canBuyerReportNotShipped(order, now);
  const notShippedDate = shortDate(notShippedReportOpensAt(order));

  switch (order.status) {
    case 'paid': {
      if (isPickup) {
        const where = order.pickupPlace ? ` in ${order.pickupPlace}` : '';
        return {
          label: 'Arrange pickup',
          tone: 'action',
          headline: `Arrange the pickup with ${seller}`,
          nextStep: `Agree a time and place${where} by message, then tell us once you have it. Your payment stays held until then.`,
          primary: 'message_seller',
          secondary: ['confirm_collected'],
          // Nothing about the item can be reported before the handover: there is no item yet.
          report: notShippedOpen ? 'not_shipped' : null,
          reportNote: notShippedOpen
            ? `Still not arranged after ${NOT_SHIPPED_REPORT_AFTER_DAYS.pickup} days? Report it and we’ll look into it.`
            : `If you can’t arrange the pickup by ${notShippedDate}, you can report it here.`,
        };
      }
      return {
        label: 'Waiting to ship',
        tone: 'waiting',
        headline: `Waiting for ${seller} to ship`,
        nextStep:
          'Your payment is held until the gear reaches you. You’ll see tracking here once it ships.',
        primary: 'message_seller',
        secondary: [],
        report: notShippedOpen ? 'not_shipped' : null,
        reportNote: notShippedOpen
          ? `It hasn’t shipped yet, ${NOT_SHIPPED_REPORT_AFTER_DAYS.shipping} days after you paid. You can report it and we’ll look into it.`
          : `If it hasn’t shipped by ${notShippedDate}, you can report it here.`,
      };
    }

    case 'shipped': {
      const shipped = order.shipped_at ? ` on ${shortDate(order.shipped_at)}` : '';
      const carrier = order.carrier ? ` with ${order.carrier}` : '';
      return {
        label: 'On its way',
        tone: 'waiting',
        headline: 'On its way',
        nextStep: `${seller} shipped it${shipped}${carrier}. When it arrives, tell us and you’ll have ${VERIFICATION_WINDOW_DAYS} days to check it over.`,
        primary: 'confirm_arrived',
        secondary: ['accept', 'message_seller'],
        report: canReport ? 'problem' : null,
        reportNote: canReport ? 'Not as described, damaged or missing?' : null,
      };
    }

    case 'delivered':
    case 'verification': {
      const deadline = order.verification_deadline;
      const open = deadline !== null && new Date(deadline).getTime() > now.getTime();
      const headline = isPickup ? 'You have it. Check it over' : 'It arrived. Check it over';
      if (!open) {
        return {
          label: 'Paying seller',
          tone: 'waiting',
          headline: isPickup ? 'You have it' : 'It arrived',
          nextStep: deadline
            ? `The check period ended on ${shortDate(deadline)}, so ${seller} is being paid.`
            : `${seller} is being paid.`,
          primary: null,
          secondary: ['message_seller'],
          report: null,
          reportNote: null,
        };
      }
      return {
        label: 'Check it over',
        tone: 'action',
        headline,
        nextStep: `If it’s as described, confirm it and ${seller} gets paid. You have until ${shortDate(deadline)} to report a problem; after that they’re paid automatically.`,
        primary: 'accept',
        secondary: ['message_seller'],
        report: canReport ? 'problem' : null,
        reportNote: canReport ? 'Not as described, damaged or wrong?' : null,
      };
    }

    case 'released': {
      const when = order.released_at ? ` on ${shortDate(order.released_at)}` : '';
      return {
        label: 'Complete',
        tone: 'done',
        headline: 'Complete',
        nextStep: order.buyer_accepted_at
          ? `You confirmed it${when}, and ${seller} has been paid.`
          : `The check period ended${when}, and ${seller} has been paid.`,
        primary: 'leave_review',
        secondary: [],
        report: null,
        reportNote: null,
      };
    }

    case 'disputed':
      return {
        label: 'Under review',
        tone: 'attention',
        headline: 'Under review',
        nextStep: `Your payment is on hold and ${seller} hasn’t been paid. We’re reviewing it and will email you.`,
        primary: null,
        secondary: ['message_seller'],
        report: null,
        reportNote: null,
      };

    case 'refunded':
      return {
        label: 'Refunded',
        tone: 'neutral',
        headline: 'Refunded',
        nextStep:
          'Your payment was refunded to the card you paid with. Banks can take 5 to 10 business days to show it.',
        primary: null,
        secondary: [],
        report: null,
        reportNote: null,
      };

    default:
      return {
        label: 'In progress',
        tone: 'waiting',
        headline: 'In progress',
        nextStep: 'We’ll update this page as the order moves.',
        primary: null,
        secondary: ['message_seller'],
        report: null,
        reportNote: null,
      };
  }
}

export type BuyerTimelineStep = { label: string; date: Date | null };

/**
 * One line per step, each with its date once. `currentStep` follows `OrderTimeline`'s contract:
 * steps before it are done, it is the one in progress, and `steps.length` means all done.
 */
export function buyerOrderTimeline(order: BuyerOrderInput): {
  steps: BuyerTimelineStep[];
  currentStep: number;
} {
  const isPickup = order.fulfillment_method === 'pickup';
  const date = (iso: string | null) => (iso ? new Date(iso) : null);
  const base: BuyerTimelineStep[] = isPickup
    ? [
        { label: 'Paid', date: date(order.created_at) },
        { label: 'Collected', date: date(order.delivered_at) },
        { label: 'Complete', date: date(order.released_at) },
      ]
    : [
        { label: 'Paid', date: date(order.created_at) },
        { label: 'Shipped', date: date(order.shipped_at) },
        { label: 'Arrived', date: date(order.delivered_at) },
        { label: 'Complete', date: date(order.released_at) },
      ];

  if (order.status === 'disputed' || order.status === 'refunded') {
    // The steps reached before it stopped, then where it stopped.
    let reached = 1;
    while (reached < base.length - 1 && base[reached].date) reached += 1;
    const done = base.slice(0, reached);
    if (order.status === 'disputed') {
      return { steps: [...done, { label: 'Under review', date: null }], currentStep: done.length };
    }
    const steps = [...done, { label: 'Refunded', date: null }];
    return { steps, currentStep: steps.length };
  }

  const rank: Record<string, number> = isPickup
    ? { paid: 1, shipped: 1, delivered: 2, verification: 2, released: 3 }
    : { paid: 1, shipped: 2, delivered: 3, verification: 3, released: 4 };
  return { steps: base, currentStep: rank[order.status] ?? 1 };
}

/** Who sold it, as the cart and checkout named them: the shop when a shop sold it. */
export function orderSellerDisplay(order: {
  seller: { first_name: string; last_name: string; slug?: string | null } | null;
  listing: { shop?: { shop_name: string; slug: string } | null } | null;
}): { name: string; href: string | null } {
  const shop = order.listing?.shop;
  if (shop) return { name: shop.shop_name, href: `/shop/${shop.slug}` };
  const seller = order.seller;
  // No seller row: they deleted their account (orders.seller_id ON DELETE SET NULL). The order
  // keeps its listing and amounts; the person is named the way a deleted reviewer is.
  if (!seller) return { name: 'Former member', href: null };
  const name = `${seller.first_name} ${seller.last_name}`.trim() || 'The seller';
  return { name, href: seller.slug ? `/member/${seller.slug}` : null };
}

/** The pill color for each tone, from the semantic pill set. */
export const BUYER_TONE_PILL = {
  waiting: 'primary',
  action: 'warning',
  done: 'success',
  attention: 'error',
  neutral: 'default',
} as const satisfies Record<BuyerOrderTone, string>;

/** An order as loaded for the buyer, in the shape `describeBuyerOrder` reads. */
export function toBuyerOrderInput(order: {
  status: string;
  escrow_status: string;
  fulfillment_method: string | null;
  created_at: string;
  shipped_at: string | null;
  delivered_at: string | null;
  verification_deadline: string | null;
  released_at: string | null;
  buyer_accepted_at: string | null;
  carrier: string | null;
  seller: { first_name: string; last_name: string; slug?: string | null } | null;
  listing: {
    location_city?: string | null;
    location_state?: string | null;
    shop?: { shop_name: string; slug: string } | null;
  } | null;
}): BuyerOrderInput {
  const city = order.listing?.location_city?.trim();
  const state = order.listing?.location_state?.trim();
  const pickupPlace = [city, state].filter(Boolean).join(', ') || null;
  return {
    status: order.status,
    escrow_status: order.escrow_status,
    fulfillment_method: order.fulfillment_method,
    created_at: order.created_at,
    shipped_at: order.shipped_at,
    delivered_at: order.delivered_at,
    verification_deadline: order.verification_deadline,
    released_at: order.released_at,
    buyer_accepted_at: order.buyer_accepted_at,
    carrier: order.carrier,
    sellerName: orderSellerDisplay(order).name,
    pickupPlace,
    sellerGone: !order.seller && !order.listing?.shop,
  };
}
