import {
  HiChat,
  HiTag,
  HiCheckCircle,
  HiXCircle,
  HiClock,
  HiShoppingBag,
  HiTruck,
  HiStar,
  HiTrendingDown,
  HiSwitchHorizontal,
  HiCash,
  HiShieldCheck,
  HiHand,
  HiBell,
  HiExclamationCircle,
  HiUserAdd,
  HiKey,
} from 'react-icons/hi';
import type { NotificationType } from '@/features/notifications/types/notification';

export interface NotificationConfig {
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  label: string;
  colorClass: string;
}

const notificationConfig: Record<NotificationType, NotificationConfig> = {
  new_message: { Icon: HiChat, label: 'Message', colorClass: 'message' },
  offer_received: { Icon: HiTag, label: 'Offer', colorClass: 'offer' },
  offer_countered: { Icon: HiSwitchHorizontal, label: 'Counter-Offer', colorClass: 'offer' },
  offer_accepted: { Icon: HiCheckCircle, label: 'Offer Accepted', colorClass: 'offerAccepted' },
  offer_declined: { Icon: HiXCircle, label: 'Offer Declined', colorClass: 'offerDeclined' },
  offer_expired: { Icon: HiClock, label: 'Offer Expired', colorClass: 'offerExpired' },
  item_sold: { Icon: HiShoppingBag, label: 'Sale', colorClass: 'sale' },
  order_shipped: { Icon: HiTruck, label: 'Order Shipped', colorClass: 'orderShipped' },
  order_picked_up: { Icon: HiHand, label: 'Picked Up', colorClass: 'orderDelivered' },
  order_delivered: { Icon: HiCheckCircle, label: 'Delivered', colorClass: 'orderDelivered' },
  order_released: { Icon: HiCash, label: 'Payment Released', colorClass: 'sale' },
  order_problem_reported: {
    Icon: HiExclamationCircle,
    label: 'Problem Reported',
    colorClass: 'orderProblem',
  },
  order_problem_received: {
    Icon: HiShieldCheck,
    label: 'Report Received',
    colorClass: 'orderProblem',
  },
  review_received: { Icon: HiStar, label: 'Review', colorClass: 'review' },
  price_drop: { Icon: HiTrendingDown, label: 'Price Drop', colorClass: 'priceDrop' },
  shop_invite: { Icon: HiUserAdd, label: 'Shop Invite', colorClass: 'message' },
  shop_ownership_transfer: { Icon: HiKey, label: 'Shop Ownership', colorClass: 'message' },
};

/**
 * Short type names that predate the canonical `NotificationType` union. `NotificationRow` was
 * catalogued against the design system's five example types ("Sale, Offer received, Message,
 * Price drop, Review") and its showcase still passes those, so they resolve here rather than
 * being redeclared as a second icon map inside the component.
 *
 * New callers pass a `NotificationType` — the aliases exist for compatibility, not for growth.
 */
export type NotificationTypeAlias = 'sale' | 'offer' | 'message' | 'price-drop' | 'review';

const typeAliases: Record<NotificationTypeAlias, NotificationType> = {
  sale: 'item_sold',
  offer: 'offer_received',
  message: 'new_message',
  'price-drop': 'price_drop',
  review: 'review_received',
};

/** Everything the shared notification row will accept for its `type` prop. */
export type NotificationRowType = NotificationType | NotificationTypeAlias;

/**
 * Notification types arrive from the database, so an unrecognized one is reachable in production
 * the moment a new type ships server-side ahead of the client. A generic bell beats a crash that
 * takes the whole activity list down with it.
 */
const fallbackConfig: NotificationConfig = {
  Icon: HiBell,
  label: 'Notification',
  colorClass: 'message',
};

export function resolveNotificationType(type: NotificationRowType): NotificationType {
  return typeAliases[type as NotificationTypeAlias] ?? (type as NotificationType);
}

export function getNotificationConfig(type: NotificationRowType): NotificationConfig {
  return notificationConfig[resolveNotificationType(type)] ?? fallbackConfig;
}
