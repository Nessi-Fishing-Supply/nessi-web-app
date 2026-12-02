import { describe, it, expect } from 'vitest';
import { buildPrefixTsQuery, sanitizeIlikeTerm } from '../search-query';

describe('buildPrefixTsQuery', () => {
  it('turns a single word into a prefix query', () => {
    expect(buildPrefixTsQuery('ree')).toBe('ree:*');
  });

  it('ANDs every word, each as a prefix', () => {
    expect(buildPrefixTsQuery('penn battle')).toBe('penn:* & battle:*');
  });

  it('drops tsquery operators and punctuation a shopper might type', () => {
    expect(buildPrefixTsQuery("reel's & | ! (rod):*")).toBe('reel:* & s:* & rod:*');
  });

  it('keeps digits and letters with diacritics', () => {
    expect(buildPrefixTsQuery('Mitchell 300 café')).toBe('mitchell:* & 300:* & café:*');
  });

  it('returns null when nothing searchable is left', () => {
    expect(buildPrefixTsQuery('  &&  !! ')).toBeNull();
  });
});

describe('sanitizeIlikeTerm', () => {
  it('removes characters that would break a PostgREST or-filter or act as wildcards', () => {
    expect(sanitizeIlikeTerm('a,b(c)%d*e\\f')).toBe('a b c d e f');
  });

  it('removes double quotes, which PostgREST reads as value quoting in an or-filter', () => {
    expect(sanitizeIlikeTerm('"penn" battle')).toBe('penn battle');
  });

  it('removes underscores, which ilike treats as a single-character wildcard', () => {
    expect(sanitizeIlikeTerm('fly_line')).toBe('fly line');
  });

  it('leaves nothing to search for punctuation-only input', () => {
    expect(sanitizeIlikeTerm('"_%*,()\\"')).toBe('');
    expect(sanitizeIlikeTerm('___')).toBe('');
    expect(sanitizeIlikeTerm(' " " ')).toBe('');
  });
});
