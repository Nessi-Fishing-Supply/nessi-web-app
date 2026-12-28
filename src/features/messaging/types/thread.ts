import type { Database } from '@/types/database';

export type MessageThread = Database['public']['Tables']['message_threads']['Row'];
export type MessageThreadInsert = Omit<
  Database['public']['Tables']['message_threads']['Insert'],
  'id' | 'created_at' | 'updated_at' | 'last_message_at' | 'last_message_preview'
>;
export type ThreadType = Database['public']['Enums']['thread_type'];
export type ThreadStatus = Database['public']['Enums']['thread_status'];
export type ThreadParticipant = Database['public']['Tables']['message_thread_participants']['Row'];
export type ParticipantRole = Database['public']['Enums']['participant_role'];
export type ParticipantContextType = Database['public']['Enums']['participant_context_type'];

export type ThreadListingDetails = {
  id: string;
  title: string;
  price_cents: number;
  image_url: string | null;
  /** The cover's focal point (percent from the left / top); absent when it is the center. */
  image_focus?: { x: number; y: number };
  condition: string | null;
  /** `listing_status`; with `deleted_at`, says whether an accepted offer can still be used. */
  status?: string | null;
  deleted_at?: string | null;
};

export type ThreadWithParticipants = MessageThread & {
  participants: (ThreadParticipant & {
    context_type: ParticipantContextType;
    context_id: string;
    member: {
      id: string;
      first_name: string;
      last_name: string;
      avatar_url: string | null;
      slug: string | null;
      last_seen_at: string | null;
    };
    shop?: {
      id: string;
      shop_name: string;
      avatar_url: string | null;
      slug: string | null;
    } | null;
  })[];
  my_unread_count: number;
  listing?: ThreadListingDetails | null;
  /**
   * Single-thread reads only: false when a block either way stops either side from writing. Says
   * nothing about who blocked whom; the composer shows `THREAD_UNAVAILABLE_MESSAGE`.
   */
  can_send?: boolean;
  /**
   * Single-thread reads only: true when a block would close this conversation but an order between
   * the two is still in flight, so it stays open for that order. The thread shows
   * `ORDER_ONLY_THREAD_NOTICE` to both sides.
   */
  order_only?: boolean;
};

export type CreateThreadResult = {
  thread: ThreadWithParticipants;
  existing: boolean;
};
