import { cache } from 'react';
import { getMemberBySlugServer } from '@/features/members/services/member-server';
import { isBlockedByServer } from '@/features/blocks';
import { createClient } from '@/libs/supabase/server';

/**
 * Everything that decides whether `/member/[slug]` exists for this viewer: the member, and no
 * block between viewer and member. `null` means 404.
 *
 * Cached per request, so the segment layout (which 404s before anything streams) and the page
 * share one lookup.
 */
export const loadMemberPage = cache(async (slug: string) => {
  const member = await getMemberBySlugServer(slug);
  if (!member) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const currentUserId = user?.id ?? null;

  if (await isBlockedByServer(currentUserId, member.id)) return null;
  return { member, currentUserId };
});
