export const IMAGE_MESSAGE_PREVIEW = 'Sent a photo';

/**
 * Why a conversation cannot be written in when a block stands either way. Shown to both sides, so
 * it names no one: the blocked member is never told they were blocked.
 */
export const THREAD_UNAVAILABLE_MESSAGE = "You can't send messages in this conversation.";

/**
 * Shown to both sides of a conversation a block would close while an order between them is still
 * in flight: it stays open for the order (text and photos), and nothing else. Names no one.
 */
export const ORDER_ONLY_THREAD_NOTICE = 'Messages here are limited to this order.';
