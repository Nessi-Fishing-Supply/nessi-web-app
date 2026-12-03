import { describe, expect, it } from 'vitest';
import { endSentence, periodAfter } from '../sentence';

describe('ending a sentence with a name', () => {
  it('adds the period a name lacks', () => {
    expect(endSentence('You are now following Osprey Tackle')).toBe(
      'You are now following Osprey Tackle.',
    );
  });

  it('never doubles one a name already ends with', () => {
    expect(endSentence("You are now following Kyle's Creek Co.")).toBe(
      "You are now following Kyle's Creek Co.",
    );
    expect(endSentence('Hooked!')).toBe('Hooked!');
    expect(endSentence('Who made this?')).toBe('Who made this?');
  });

  it('ignores trailing spaces', () => {
    expect(endSentence('Gulfside Salt Co.  ')).toBe('Gulfside Salt Co.');
  });

  it('gives the bare punctuation for JSX that renders the name itself', () => {
    expect(periodAfter("Kyle's Creek Co.")).toBe('');
    expect(periodAfter('Osprey Tackle')).toBe('.');
  });
});
