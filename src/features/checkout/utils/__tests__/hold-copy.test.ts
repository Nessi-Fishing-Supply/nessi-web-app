import { describe, expect, it } from 'vitest';
import { HOLD_EXTENSION_MINUTES, holdExplanation } from '../hold-copy';

describe('holdExplanation', () => {
  it('says before payment that reaching payment adds time, so the jump is expected', () => {
    expect(holdExplanation('review')).toBe(
      `No one else can buy these while you check out. You get ${HOLD_EXTENSION_MINUTES} more minutes when you reach payment. If time runs out, they go back on sale and nothing is charged.`,
    );
  });

  it('says on the pay step that the time was just added', () => {
    expect(holdExplanation('pay')).toBe(
      `We added ${HOLD_EXTENSION_MINUTES} minutes when you reached payment. If time runs out, they go back on sale and nothing is charged.`,
    );
  });
});
