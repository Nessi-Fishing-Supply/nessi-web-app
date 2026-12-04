import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { CheckoutError } from '@/features/checkout/services/errors';
import type { CheckoutErrorBody } from '@/features/checkout/types/checkout';

export interface CheckoutUser {
  id: string;
  email: string;
}

function errorResponse(body: CheckoutErrorBody, status: number) {
  return NextResponse.json(body, { status, headers: AUTH_CACHE_HEADERS });
}

/**
 * Shared shell for every `/api/checkout` handler: a signed-in member (not acting as a shop), and
 * every failure answered as `{ error, code, problems? }` — a `CheckoutError` with its own status,
 * anything else as a logged 500 with no stack in the body.
 */
export async function withCheckoutUser(
  request: Request,
  handler: (user: CheckoutUser) => Promise<unknown>,
): Promise<NextResponse> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return errorResponse({ error: 'Sign in to check out.', code: 'unauthorized' }, 401);
    }

    // Shops sell; members buy. Same rule as the cart, which sends a shop context home.
    if (request.headers.get('X-Nessi-Context')?.startsWith('shop:')) {
      return errorResponse(
        { error: 'Switch to your personal account to buy.', code: 'invalid_request' },
        400,
      );
    }

    const result = await handler({ id: user.id, email: user.email ?? '' });
    return NextResponse.json(result ?? { success: true }, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return errorResponse(error.toBody(), error.status);
    }
    console.error('[checkout] unexpected error:', error);
    return errorResponse(
      {
        error: 'Couldn’t complete checkout on our end. Nothing was charged.',
        code: 'server_error',
      },
      500,
    );
  }
}
