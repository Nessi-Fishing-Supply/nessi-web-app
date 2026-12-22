import { cache } from 'react';
import { createAdminClient } from '@/libs/supabase/admin';

/**
 * The invite behind `/invite/[token]`, with the shop, role and inviter the page shows. `null`
 * means no invite has this token: 404.
 *
 * The admin client bypasses RLS, because the invitee is not a member of the shop yet. Cached per
 * request, so the segment layout (which 404s before anything streams), `generateMetadata` and the
 * page share one lookup.
 */
export const loadInvitePage = cache(async (token: string) => {
  const { data } = await createAdminClient()
    .from('shop_invites')
    .select(
      `
      token,
      status,
      expires_at,
      shops ( shop_name, avatar_url ),
      shop_roles ( name ),
      members!shop_invites_invited_by_fkey ( first_name, last_name )
    `,
    )
    .eq('token', token)
    .single();
  return data ?? null;
});
