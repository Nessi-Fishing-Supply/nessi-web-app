import { describe, expect, it } from 'vitest';
import { OTHER_GROUP, groupTokens, isPaintable } from '../token-groups';

function groupOf(name: string): string | undefined {
  return groupTokens([name])[0]?.id;
}

describe('groupTokens', () => {
  it('files a role under its own group, not under the ramp it is built from', () => {
    expect(groupOf('--surface-page')).toBe('surfaces');
    expect(groupOf('--surface-band')).toBe('surfaces');
    expect(groupOf('--ground-paper')).toBe('grounds');
    expect(groupOf('--band-oat')).toBe('grounds');
    expect(groupOf('--text-secondary')).toBe('text');
    expect(groupOf('--color-paper-300')).toBe('palette');
  });

  // The two radius families and the two border families share a prefix; the order of the
  // matchers is what keeps them apart.
  it('tells a named radius from a step of the radius scale', () => {
    expect(groupOf('--radius-card')).toBe('radius-roles');
    expect(groupOf('--radius-500')).toBe('radius-scale');
  });

  it('tells a border color from a border width', () => {
    expect(groupOf('--border-subtle')).toBe('borders');
    expect(groupOf('--border-width-hairline')).toBe('scales');
  });

  it('tells a named stacking layer from a step of the z scale', () => {
    expect(groupOf('--z-modal')).toBe('z-roles');
    expect(groupOf('--z-400')).toBe('time');
  });

  it('puts the page width with the layout measures', () => {
    expect(groupOf('--width-page-max')).toBe('layout');
  });

  it('keeps a token no group claims, so a new one is never dropped from the page', () => {
    expect(groupOf('--something-nobody-planned-for')).toBe(OTHER_GROUP.id);
  });

  it('returns only groups that have tokens, each token once, in the order given', () => {
    const groups = groupTokens(['--spacing-200', '--surface-raised', '--spacing-100']);

    expect(groups.map((group) => group.id)).toEqual(['surfaces', 'spacing']);
    expect(groups[1].names).toEqual(['--spacing-200', '--spacing-100']);
    expect(groups.flatMap((group) => group.names)).toHaveLength(3);
  });

  it('returns nothing for no tokens', () => {
    expect(groupTokens([])).toEqual([]);
  });
});

describe('isPaintable', () => {
  const supportsColor = (value: string) => value.startsWith('#') || value.startsWith('rgb');

  it('accepts a color the browser understands', () => {
    expect(isPaintable('#fbfaf8', supportsColor)).toBe(true);
  });

  it('accepts a gradient, which is not a color but still paints', () => {
    expect(isPaintable('linear-gradient(to bottom, #000, #fff)', supportsColor)).toBe(true);
  });

  it('rejects a length and an empty value', () => {
    expect(isPaintable('16px', supportsColor)).toBe(false);
    expect(isPaintable('', supportsColor)).toBe(false);
  });
});
