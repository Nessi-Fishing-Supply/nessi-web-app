/**
 * Every notification Nessi writes. Each one is dispatched from a real event (see the table in
 * `src/features/notifications/CLAUDE.md`) and links through `notificationLinks`.
 */
export type NotificationType =
  | 'new_message'
  | 'offer_received'
  | 'offer_countered'
  | 'offer_accepted'
  | 'offer_declined'
  | 'offer_expired'
  | 'item_sold'
  | 'order_shipped'
  | 'order_picked_up'
  | 'order_delivered'
  | 'order_released'
  | 'order_problem_reported'
  | 'order_problem_received'
  | 'review_received'
  | 'price_drop'
  | 'shop_invite'
  | 'shop_ownership_transfer';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string | null;
  body: string | null;
  data: Record<string, unknown> | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationInsert {
  user_id: string;
  type: NotificationType;
  title?: string | null;
  body?: string | null;
  data?: Record<string, unknown> | null;
  link?: string | null;
}

export interface NotificationsResponse {
  notifications: Notification[];
  total: number;
}
