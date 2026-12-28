/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Grid from '../index';

beforeEach(() => {
  cleanup();
});

function grid() {
  return screen.getByTestId('child').parentElement as HTMLElement;
}

describe('Grid', () => {
  it('defaults to a two-column schedule', () => {
    render(
      <Grid>
        <span data-testid="child">Rod</span>
      </Grid>,
    );
    expect(grid()).toHaveAttribute('data-columns', '2');
  });

  it('carries the requested column count', () => {
    render(
      <Grid columns={4}>
        <span data-testid="child">Rod</span>
      </Grid>,
    );
    expect(grid()).toHaveAttribute('data-columns', '4');
  });

  it('defaults to the design system browse-grid gutter', () => {
    render(
      <Grid>
        <span data-testid="child">Rod</span>
      </Grid>,
    );
    expect(grid()).toHaveAttribute('data-gap', 'sm');
  });

  it('carries an explicit gap', () => {
    render(
      <Grid gap="lg">
        <span data-testid="child">Rod</span>
      </Grid>,
    );
    expect(grid()).toHaveAttribute('data-gap', 'lg');
  });

  it('applies the listings preset', () => {
    render(
      <Grid preset="listings">
        <span data-testid="child">Rod</span>
      </Grid>,
    );
    expect(grid()).toHaveAttribute('data-preset', 'listings');
  });

  it('drops the column schedule when a preset is set, so the two cannot fight', () => {
    render(
      <Grid preset="listings" columns={4}>
        <span data-testid="child">Rod</span>
      </Grid>,
    );
    expect(grid()).not.toHaveAttribute('data-columns');
  });
});
