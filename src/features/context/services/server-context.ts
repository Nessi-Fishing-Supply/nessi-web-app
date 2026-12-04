import 'server-only';
import { cookies } from 'next/headers';
import { CONTEXT_COOKIE } from '@/features/context/constants';

/**
 * The kind of identity the browser last acted as (`member` or `shop`), from the cookie the
 * context store mirrors; `null` when it has not been written yet. A rendering hint only: it
 * authorizes nothing, and a page uses it solely to decide whether it can render the member's
 * view in the server HTML without the browser then swapping it for a shop's.
 */
export async function readServerContextType(): Promise<'member' | 'shop' | null> {
  const value = (await cookies()).get(CONTEXT_COOKIE)?.value;
  return value === 'member' || value === 'shop' ? value : null;
}
