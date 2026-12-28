import { findRefusedField } from '@/libs/moderation';
import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { SYSTEM_ROLE_IDS } from '@/features/shops/constants/roles';
import { checkMemberShopLimit } from '@/features/shops/utils/check-member-shop-limit';
import { NextResponse } from 'next/server';

const SLUG_TAKEN = {
  error: 'That handle is taken. Try another.',
  code: 'SLUG_TAKEN',
} as const;

// Creates a new shop and registers the creator as its owner.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Check shop membership limit before parsing body
  const { withinLimit } = await checkMemberShopLimit(user.id);
  if (!withinLimit) {
    return NextResponse.json(
      { error: 'SHOP_LIMIT_REACHED', message: 'Members can belong to a maximum of 5 shops' },
      { status: 409, headers: AUTH_CACHE_HEADERS },
    );
  }

  const body = await request.json();
  const { shopName, slug, description, ownerId } = body ?? {};

  if (!shopName || !slug || !ownerId) {
    return NextResponse.json(
      { error: 'shopName, slug, and ownerId are required' },
      { status: 400, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Ensure the authenticated user is the owner being assigned
  if (ownerId !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: AUTH_CACHE_HEADERS });
  }

  const refused = findRefusedField(
    { shopName, handle: String(slug).replaceAll('-', ' '), description },
    {
      labels: { shopName: 'shop name', handle: 'handle', description: 'description' },
      context: 'shop',
      memberId: user.id,
    },
  );
  if (refused) {
    return NextResponse.json({ error: refused }, { status: 422, headers: AUTH_CACHE_HEADERS });
  }

  const admin = createAdminClient();

  // Step 1: Insert the shop row — reserve_slug will finalize the slug column
  const { data: shop, error: insertError } = await admin
    .from('shops')
    .insert({
      shop_name: shopName,
      slug,
      description: description ?? null,
      owner_id: ownerId,
      avatar_url: null,
    })
    .select()
    .single();

  if (insertError) {
    // A live shop already holds this handle (the unique index covers live shops only).
    if (insertError.code === '23505') {
      return NextResponse.json(SLUG_TAKEN, { status: 409, headers: AUTH_CACHE_HEADERS });
    }
    console.error('Shop insert error:', insertError);
    return NextResponse.json(
      { error: 'Couldn’t create shop' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Step 2: Atomically reserve the slug and link it to the shop
  const { error: slugError } = await admin.rpc('reserve_slug', {
    p_slug: slug,
    p_entity_type: 'shop',
    p_entity_id: shop.id,
  });

  if (slugError) {
    // Rollback: delete the shop row since slug reservation failed
    await admin.from('shops').delete().eq('id', shop.id);

    if (slugError.code === '23505') {
      return NextResponse.json(SLUG_TAKEN, { status: 409, headers: AUTH_CACHE_HEADERS });
    }

    if (slugError.message?.includes('Invalid slug format')) {
      return NextResponse.json(
        { error: 'Invalid slug format' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    console.error('Shop slug reservation error:', slugError);
    return NextResponse.json(
      { error: 'Couldn’t reserve slug' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Step 3: The owner's Owner membership. The database already adds it when the shop row is
  // inserted (trigger on_shop_created_add_owner); the upsert keeps this step idempotent.
  const { error: memberError } = await admin.from('shop_members').upsert(
    {
      shop_id: shop.id,
      member_id: ownerId,
      role_id: SYSTEM_ROLE_IDS.OWNER,
    },
    { onConflict: 'shop_id,member_id' },
  );

  if (memberError) {
    // Rollback: release slug and delete shop row
    await admin.from('slugs').delete().eq('entity_type', 'shop').eq('entity_id', shop.id);
    await admin.from('shops').delete().eq('id', shop.id);

    console.error('Shop member insert error:', memberError);
    return NextResponse.json(
      { error: 'Couldn’t add shop member' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Re-fetch the shop so the slug column reflects the value set by reserve_slug
  const { data: createdShop, error: fetchError } = await admin
    .from('shops')
    .select('*')
    .eq('id', shop.id)
    .single();

  if (fetchError || !createdShop) {
    return NextResponse.json(
      { error: 'Shop created but could not be retrieved' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  return NextResponse.json({ shop: createdShop }, { status: 201, headers: AUTH_CACHE_HEADERS });
}
