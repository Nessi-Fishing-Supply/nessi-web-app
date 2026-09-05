/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import ListingGrid from '../index';

beforeEach(() => {
  cleanup();
});

function grid() {
  return screen.getByTestId('card').parentElement as HTMLElement;
}

describe('ListingGrid', () => {
  it('lays listings out on the design system listings schedule', () => {
    render(
      <ListingGrid>
        <article data-testid="card">Shimano reel</article>
      </ListingGrid>,
    );
    expect(grid()).toHaveAttribute('data-preset', 'listings');
  });
});
