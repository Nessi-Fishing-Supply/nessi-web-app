import { describe, expect, it } from 'vitest';
import { getMemberFacts, getMemberMeta, type MemberFactsSource } from '../member-facts';

const seller: MemberFactsSource = {
  is_seller: true,
  average_rating: 4.6667,
  review_count: 3,
  total_transactions: 4,
  follower_count: 22,
  created_at: '2026-04-11T15:00:00Z',
  home_state: 'CO',
  years_fishing: 8,
  response_time_hours: null,
};

describe('getMemberFacts', () => {
  it('lists rating, items, sales, followers and joined for a seller with a record', () => {
    expect(getMemberFacts(seller, 8, true)).toEqual([
      { id: 'rating', value: '4.7', label: '3 Reviews' },
      { id: 'items', value: '8', label: 'Items' },
      { id: 'sales', value: '4', label: 'Sales' },
      { id: 'followers', value: '22', label: 'Followers' },
      { id: 'joined', value: '2026', label: 'Joined' },
    ]);
  });

  it('uses the singular for one of anything', () => {
    const one = { ...seller, review_count: 1, total_transactions: 1, follower_count: 1 };
    expect(getMemberFacts(one, 1, true).map((fact) => fact.label)).toEqual([
      '1 Review',
      'Item',
      'Sale',
      'Follower',
      'Joined',
    ]);
  });

  it('never shows a zero: a new seller with nothing yet has only the year they joined', () => {
    const fresh = {
      ...seller,
      average_rating: null,
      review_count: 0,
      total_transactions: 0,
      follower_count: 0,
    };
    expect(getMemberFacts(fresh, 0, true)).toEqual([
      { id: 'joined', value: '2026', label: 'Joined' },
    ]);
  });

  it('leaves the rating out for a member who is reviewed through their shop', () => {
    expect(getMemberFacts(seller, 8, false).map((fact) => fact.id)).not.toContain('rating');
  });

  it('gives a member who does not sell no selling facts', () => {
    const buyer = { ...seller, is_seller: false };
    expect(getMemberFacts(buyer, 0, true).map((fact) => fact.id)).toEqual(['followers', 'joined']);
  });
});

describe('getMemberMeta', () => {
  it('names the state in full and counts the years', () => {
    expect(getMemberMeta(seller)).toEqual([
      { id: 'place', text: 'Based in Colorado' },
      { id: 'years', text: '8 years fishing' },
    ]);
  });

  it('adds the reply time for a seller who has one', () => {
    expect(getMemberMeta({ ...seller, response_time_hours: 4 }).at(-1)).toEqual({
      id: 'replies',
      text: 'Replies in about 4h',
    });
  });

  it('is empty when the profile says none of it', () => {
    expect(getMemberMeta({ ...seller, home_state: null, years_fishing: null })).toEqual([]);
  });
});
