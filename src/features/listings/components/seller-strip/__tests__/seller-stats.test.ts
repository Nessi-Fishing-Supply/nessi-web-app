import { describe, it, expect } from 'vitest';
import { getSellerStats } from '../seller-stats';

describe('getSellerStats', () => {
  it('returns every stat that has a value', () => {
    expect(
      getSellerStats({
        average_rating: 4.9,
        review_count: 12,
        total_transactions: 140,
        location: 'MT',
        created_at: '2022-03-04T00:00:00Z',
      }),
    ).toEqual({
      rating: { average: 4.9, count: 12 },
      salesLabel: '140 sales',
      location: 'MT',
      memberSince: 'Member since 2022',
      isNew: false,
    });
  });

  it('hides a stat that is null or zero instead of showing zeros', () => {
    expect(
      getSellerStats({
        average_rating: null,
        review_count: 0,
        total_transactions: 0,
        location: null,
        created_at: '2022-03-04T00:00:00Z',
      }),
    ).toEqual({
      rating: null,
      salesLabel: null,
      location: null,
      memberSince: 'Member since 2022',
      isNew: true,
    });
  });

  it('uses the singular for one sale and ignores a rating with no reviews', () => {
    const stats = getSellerStats({
      average_rating: 5,
      review_count: 0,
      total_transactions: 1,
      location: null,
      created_at: 'not a date',
    });
    expect(stats.salesLabel).toBe('1 sale');
    expect(stats.rating).toBeNull();
    expect(stats.memberSince).toBeNull();
  });

  it('calls a seller new only with no completed sales and no reviews, however recent the account', () => {
    const recent = new Date().toISOString();
    expect(
      getSellerStats({
        average_rating: 5,
        review_count: 2,
        total_transactions: 0,
        created_at: recent,
      }).isNew,
    ).toBe(false);
    expect(
      getSellerStats({ review_count: 0, total_transactions: 3, created_at: recent }).isNew,
    ).toBe(false);
    expect(
      getSellerStats({ review_count: 0, total_transactions: 0, created_at: '2020-01-01T00:00:00Z' })
        .isNew,
    ).toBe(true);
  });
});
