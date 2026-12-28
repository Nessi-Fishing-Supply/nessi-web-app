import { describe, it, expect } from 'vitest';

import { planPhotoSync } from '../photo-sync';

const BASE = 'http://127.0.0.1:54421/storage/v1/object/public/listing-images';

function photo(id: string, user = 'user-1') {
  return {
    id,
    image_url: `${BASE}/${user}/listing-1/${id}.webp`,
    thumbnail_url: `${BASE}/${user}/listing-1/thumbs/${id}.webp`,
  };
}

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

describe('planPhotoSync', () => {
  it('orders the kept photos, removes the rest with both storage objects, and picks the cover', () => {
    const plan = planPhotoSync([photo(A), photo(B), photo(C)], [C, A], 'user-1');
    if (!plan.ok) throw new Error(plan.error);

    expect(plan.positions).toEqual([
      { id: C, position: 0 },
      { id: A, position: 1 },
    ]);
    expect(plan.removeIds).toEqual([B]);
    expect(plan.removePaths).toEqual([
      `user-1/listing-1/${B}.webp`,
      `user-1/listing-1/thumbs/${B}.webp`,
    ]);
    expect(plan.coverUrl).toBe(photo(C).thumbnail_url);
  });

  it('clears the cover when no photo is kept', () => {
    const plan = planPhotoSync([photo(A)], [], 'user-1');
    expect(plan.ok && plan.coverUrl).toBeNull();
  });

  it('refuses a photo that is not on this listing, a repeat, or more than 12', () => {
    expect(planPhotoSync([photo(A)], [B], 'user-1').ok).toBe(false);
    expect(planPhotoSync([photo(A)], [A, A], 'user-1').ok).toBe(false);
    const many = Array.from(
      { length: 13 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    expect(
      planPhotoSync(
        many.map((id) => photo(id)),
        many,
        'user-1',
      ).ok,
    ).toBe(false);
  });

  it('never deletes a storage object outside the seller’s own folder', () => {
    const plan = planPhotoSync([photo(A, 'someone-else')], [], 'user-1');
    expect(plan.ok && plan.removePaths).toEqual([]);
    expect(plan.ok && plan.removeIds).toEqual([A]);
  });
});
