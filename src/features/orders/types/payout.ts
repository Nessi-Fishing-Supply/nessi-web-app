import type { SellerWorkCounts } from '@/features/orders/utils/seller-order-status';
export type SellerBalance = {
  available: number;
  pending: number;
};

export type TransferItem = {
  id: string;
  amount: number;
  nessiFeeCents: number;
  netAmount: number;
  createdAt: string;
  orderId: string | null;
};

export type PayoutHistoryResponse = {
  transfers: TransferItem[];
  hasMore: boolean;
  nextCursor: string | null;
};

/** What stands behind "released": see `getSellerEarningsServer`. */
export type PayoutMode = 'live' | 'test' | 'not_connected';

/** One order behind an earnings figure. */
export type EarningsOrder = {
  id: string;
  title: string;
  buyerName: string | null;
  /** What the seller receives: the total less Nessi's fee. */
  netCents: number;
  /** The row's money line, from `describeSellerMoney`. */
  moneyLabel: string;
  createdAt: string;
  releasedAt: string | null;
};

export type EarningsBucketResponse = { cents: number; orders: EarningsOrder[] };

/** `GET /api/stripe/earnings`: where the seller's money is, computed from orders. */
export type SellerEarningsResponse = {
  mode: PayoutMode;
  payoutsReady: boolean;
  held: EarningsBucketResponse;
  releasing: EarningsBucketResponse;
  review: EarningsBucketResponse;
  released: EarningsBucketResponse & { state: 'paid_out' | 'awaiting_payouts' };
  /** Sales in progress by what they wait on (ship, hand over, the buyer). */
  work?: SellerWorkCounts;
  /** Recorded test transfers (test payments only), newest first. */
  transfers: TransferItem[];
};
