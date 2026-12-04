import { describe, it, expect } from 'vitest';
import { dialogsForTarget } from '../deferred-dialogs';

function el(html: string): Element {
  const host = document.createElement('div');
  host.innerHTML = html;
  return host.querySelector('[data-target]')!;
}

describe('dialogsForTarget', () => {
  it('names the dialogs a trigger opens', () => {
    expect(dialogsForTarget(el('<button data-target data-preload-dialog="sell auth">'))).toEqual([
      'sell',
      'auth',
    ]);
  });

  it('reads the attribute from an ancestor (an icon inside the button)', () => {
    expect(
      dialogsForTarget(el('<button data-preload-dialog="search"><svg data-target></svg></button>')),
    ).toEqual(['search']);
  });

  it('ignores elements that open nothing, and names it does not know', () => {
    expect(dialogsForTarget(el('<a data-target href="/">'))).toEqual([]);
    expect(dialogsForTarget(el('<button data-target data-preload-dialog="nope">'))).toEqual([]);
    expect(dialogsForTarget(null)).toEqual([]);
  });
});
