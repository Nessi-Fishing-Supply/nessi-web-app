import type { ThreadType } from '@/features/messaging/types/thread';

/** `useThreads`' key: thread type (or none for every type) and the identity acted as. */
export function threadsListKey(type: ThreadType | undefined, contextKey: string) {
  return ['messages', 'threads', type ?? null, contextKey] as const;
}
