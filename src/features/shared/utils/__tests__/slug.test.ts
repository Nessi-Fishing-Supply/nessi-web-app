import { describe, expect, it } from 'vitest';
import { generateSlug } from '../slug';

describe('generateSlug', () => {
  // Audit SS-P1: "Kyle's Creek Co." became "kyle-s-creek-co".
  it('drops apostrophes instead of turning them into a hyphen', () => {
    expect(generateSlug("Kyle's Creek Co.")).toBe('kyles-creek-co');
    expect(generateSlug('Kyle’s Creek Co.')).toBe('kyles-creek-co');
  });

  it('spells an ampersand as "and"', () => {
    expect(generateSlug('Ozark Bait & Barrel')).toBe('ozark-bait-and-barrel');
  });

  it('keeps the existing behavior for plain names', () => {
    expect(generateSlug('  North Shore Rod Works ')).toBe('north-shore-rod-works');
  });
});
