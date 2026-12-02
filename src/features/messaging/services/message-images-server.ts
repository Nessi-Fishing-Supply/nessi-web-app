import { createAdminClient } from '@/libs/supabase/admin';
import type { ImageAttachment, MessageWithSender } from '@/features/messaging/types/message';

/**
 * Message photos live in the private `message-images` bucket. A message stores each photo's
 * storage path (`threads/{thread_id}/{message_id}/{uuid}.webp`); the reader receives a signed URL
 * that works for `MESSAGE_IMAGE_URL_TTL_SECONDS`, created here, on the server.
 *
 * Callers sign only messages the reader was allowed to read: `getMessagesServer` reads them under
 * row level security (`can_access_thread()`), and the upload route has just checked the sender.
 * Signing uses the service role because the storage read policy is evaluated per object and a
 * whole page of photos is signed in one call.
 */

export const MESSAGE_IMAGE_URL_TTL_SECONDS = 30 * 60;

const BUCKET = 'message-images';

/** A stored image: `path` today; rows written before 2026-12-03 carried a public `url`. */
type StoredImage = { path?: string; url?: string; width?: number; height?: number; alt?: string };

/** The storage path of a stored image, from `path` or from an old public / signed URL. */
export function messageImagePath(image: StoredImage): string | null {
  if (image.path) return image.path;
  if (!image.url) return null;
  const match = image.url.match(/\/storage\/v1\/object\/(?:public|sign)\/message-images\/([^?]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function storedImages(message: { type: string; metadata: unknown }): StoredImage[] | null {
  if (message.type !== 'image') return null;
  const images = (message.metadata as { images?: unknown } | null)?.images;
  return Array.isArray(images) ? (images as StoredImage[]) : null;
}

/** Replace each image message's stored paths with signed URLs. Unsignable photos are dropped. */
export async function signMessageImages<T extends Pick<MessageWithSender, 'type' | 'metadata'>>(
  messages: T[],
  admin: ReturnType<typeof createAdminClient> = createAdminClient(),
): Promise<T[]> {
  const paths = [
    ...new Set(
      messages.flatMap((m) => (storedImages(m) ?? []).map(messageImagePath)).filter(Boolean),
    ),
  ] as string[];
  if (paths.length === 0) return messages;

  const { data, error } = await admin.storage
    .from(BUCKET)
    .createSignedUrls(paths, MESSAGE_IMAGE_URL_TTL_SECONDS);
  if (error) throw new Error(`Failed to sign message photos: ${error.message}`);
  const signed = new Map(
    (data ?? [])
      .filter((row) => row.signedUrl && row.path)
      .map((row) => [row.path as string, row.signedUrl]),
  );

  return messages.map((message) => {
    const images = storedImages(message);
    if (!images) return message;
    const out: ImageAttachment[] = [];
    for (const image of images) {
      const path = messageImagePath(image);
      const url = path ? signed.get(path) : undefined;
      if (!url) continue;
      out.push({
        url,
        width: image.width ?? 0,
        height: image.height ?? 0,
        ...(image.alt ? { alt: image.alt } : {}),
      });
    }
    return {
      ...message,
      metadata: { ...(message.metadata as Record<string, unknown>), images: out },
    } as T;
  });
}
