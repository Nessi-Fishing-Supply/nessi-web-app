import { describe, expect, it } from 'vitest';
import { chooseOverlayEdge } from '../context';

// A 390 x 844 phone. The stack is about 90px tall with its padding (one two-line toast).
const VIEWPORT = 844;
const STACK = 90;

describe('chooseOverlayEdge', () => {
  it('uses the top above a bottom sheet (max 85vh), clear of its grabber, title and close', () => {
    expect(chooseOverlayEdge({ top: VIEWPORT * 0.15, bottom: VIEWPORT }, STACK)).toBe('top');
  });

  it('uses the bottom over a full-height panel, whose close button and title are at the top', () => {
    expect(chooseOverlayEdge({ top: 0, bottom: VIEWPORT }, STACK)).toBe('bottom');
  });

  it('uses whichever edge a centered dialog leaves room at', () => {
    expect(chooseOverlayEdge({ top: 300, bottom: 544 }, STACK)).toBe('top');
    expect(chooseOverlayEdge({ top: 40, bottom: 700 }, STACK)).toBe('bottom');
  });

  it('defaults to the top when there is no dialog to measure', () => {
    expect(chooseOverlayEdge(null, STACK)).toBe('top');
  });
});
