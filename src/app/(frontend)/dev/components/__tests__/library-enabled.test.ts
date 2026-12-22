import { describe, expect, it } from 'vitest';
import { isComponentLibraryEnabled } from '../library-enabled';

describe('isComponentLibraryEnabled', () => {
  it('is on in development', () => {
    expect(isComponentLibraryEnabled('development', undefined)).toBe(true);
  });

  it('is off in a production build that does not ask for it', () => {
    expect(isComponentLibraryEnabled('production', undefined)).toBe(false);
    expect(isComponentLibraryEnabled('production', '0')).toBe(false);
    expect(isComponentLibraryEnabled('production', 'true')).toBe(false);
  });

  // `pnpm demo:build` sets the flag so a walkthrough served from a production build can show it.
  it('is on in a production build that sets the flag to 1', () => {
    expect(isComponentLibraryEnabled('production', '1')).toBe(true);
  });
});
