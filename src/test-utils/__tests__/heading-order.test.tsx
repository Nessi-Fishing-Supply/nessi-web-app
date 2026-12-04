/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { headingOrderProblems } from '../heading-order';

afterEach(cleanup);

describe('headingOrderProblems', () => {
  it('passes one h1 followed by an outline that never skips a level going down', () => {
    const { container } = render(
      <div>
        <h1>Page</h1>
        <h2>Section</h2>
        <h3>Sub</h3>
        <h2>Next section</h2>
      </div>,
    );
    expect(headingOrderProblems(container)).toEqual([]);
  });

  it('reports a missing or repeated h1, a heading before it, and a skipped level', () => {
    const { container } = render(
      <div>
        <h2>Before</h2>
        <h1>Page</h1>
        <h1>Again</h1>
        <h4>Skipped</h4>
      </div>,
    );
    expect(headingOrderProblems(container)).toEqual([
      'expected one <h1>, found 2: Page | Again',
      'the first heading is <h2> "Before", not the <h1>',
      '<h1> "Again" is followed by <h4> "Skipped"',
    ]);
  });

  it('checks a section without requiring an h1', () => {
    const { container } = render(
      <section>
        <h2>Activity</h2>
        <h3>No activity yet</h3>
      </section>,
    );
    expect(headingOrderProblems(container, { page: false })).toEqual([]);
  });
});
