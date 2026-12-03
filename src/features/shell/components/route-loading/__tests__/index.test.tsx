/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ListingLoading from '@/app/(frontend)/listing/[id]/loading';

describe('the listing route fallback', () => {
  it('is a skeleton announced as loading, never a bare "Loading…" line', () => {
    render(<ListingLoading />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/Loading(…|\.\.\.)/)).toBeNull();
  });
});
