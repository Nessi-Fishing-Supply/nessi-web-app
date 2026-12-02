import type { Database } from '@/types/database';

export type Message = Database['public']['Tables']['messages']['Row'];

export type MessageInsert = Omit<
  Database['public']['Tables']['messages']['Insert'],
  'id' | 'created_at' | 'edited_at' | 'is_filtered' | 'original_content'
>;

export type MessageType = Database['public']['Enums']['message_type'];

export type MessageWithSender = Message & {
  sender: { id: string; first_name: string; last_name: string; avatar_url: string | null };
};

/** A photo as the client receives it: `url` is a short-lived signed URL made by the server. */
export type ImageAttachment = {
  url: string;
  width: number;
  height: number;
  alt?: string;
};

/** A photo as stored in `messages.metadata.images`: its path in the private bucket. */
export type StoredImageAttachment = {
  path: string;
  width: number;
  height: number;
  alt?: string;
};

export type ImageMessageMetadata = {
  images: ImageAttachment[];
};
