export type CartQuantityCheck = { ok: true } | { ok: false; reason: string };

/** Server-side gate: a cart quantity is a whole number from 1 up to what the listing has. */
export function checkCartQuantity(quantity: unknown, available: number): CartQuantityCheck {
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, reason: 'Quantity must be a whole number of at least 1' };
  }
  if (quantity > available) {
    return { ok: false, reason: `Only ${available} available` };
  }
  return { ok: true };
}

/** For untrusted bulk input (guest cart merge) where rejecting the whole item would lose it. */
export function clampCartQuantity(quantity: unknown, available: number): number {
  const whole =
    typeof quantity === 'number' && Number.isFinite(quantity) ? Math.floor(quantity) : 1;
  return Math.max(1, Math.min(whole, available));
}
