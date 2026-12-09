import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // A member who has finished onboarding is sent from /onboarding to home. The members row is read
  // only on that path: reading it on every request put a Supabase round trip in front of the first
  // byte of every signed-in page, prefetch and API call (perf diagnosis 2026-12-09).
  if (user && request.nextUrl.pathname === '/onboarding') {
    const { data: member } = await supabase
      .from('members')
      .select('onboarding_completed_at')
      .eq('id', user.id)
      .single();

    if (member?.onboarding_completed_at) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  if (
    !user &&
    (request.nextUrl.pathname.startsWith('/dashboard') ||
      request.nextUrl.pathname.startsWith('/shop/transfer') ||
      request.nextUrl.pathname.startsWith('/checkout'))
  ) {
    // Guests land on the home page with the login modal open and continue to the
    // requested page after signing in (AuthQueryListener consumes both params).
    const url = new URL('/', request.url);
    url.searchParams.set('login', 'true');
    url.searchParams.set('returnTo', request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
