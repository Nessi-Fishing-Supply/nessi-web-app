import { findRefusedField } from '@/libs/moderation';
import { createAdminClient } from '@/libs/supabase/admin';
import { validateRegisterInput } from '@/features/auth/validations/server';
import { TERMS_VERSION, authCallbackUrl } from '@/features/auth/constants';
import { NextResponse } from 'next/server';

const AUTH_HEADERS = { 'Cache-Control': 'private, no-store' };

// Creates a new member account and emails them a code to confirm the address.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { firstName, lastName, email, password, terms } = body;

    const validationError = validateRegisterInput({ firstName, lastName, email, password, terms });
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400, headers: AUTH_HEADERS });
    }

    const refused = findRefusedField(
      { firstName, lastName },
      {
        labels: { firstName: 'first name', lastName: 'last name' },
        context: 'member',
        memberId: null,
      },
    );
    if (refused) {
      return NextResponse.json({ error: refused }, { status: 422, headers: AUTH_HEADERS });
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { firstName, lastName },
        // Only the link in the email uses this; the code in the same email is entered in-app.
        emailRedirectTo: authCallbackUrl(),
      },
    });

    if (error) {
      if (error.message.includes('User already registered')) {
        return NextResponse.json(
          { error: 'DUPLICATE_EMAIL' },
          { status: 409, headers: AUTH_HEADERS },
        );
      }
      return NextResponse.json({ error: error.message }, { status: 400, headers: AUTH_HEADERS });
    }

    // With email confirmations on, an address that already has a confirmed account does not
    // error: Supabase returns an obfuscated user with no identities and sends nothing.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return NextResponse.json(
        { error: 'DUPLICATE_EMAIL' },
        { status: 409, headers: AUTH_HEADERS },
      );
    }

    if (data.user) {
      // The members row is created by the auth.users trigger in the same statement as the user.
      const { error: termsError } = await supabase
        .from('members')
        .update({ terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION })
        .eq('id', data.user.id);
      if (termsError) console.error('Registration: could not record terms acceptance', termsError);
    }

    // No session means the project confirms email addresses: the client shows the code step.
    // A session means it confirms automatically (the local stack can be set either way), and
    // the client signs straight in.
    return NextResponse.json(
      { needsVerification: !data.session },
      { status: 201, headers: AUTH_HEADERS },
    );
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500, headers: AUTH_HEADERS },
    );
  }
}
