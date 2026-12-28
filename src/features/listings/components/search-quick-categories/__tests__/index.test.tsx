/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import SearchQuickCategories from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SearchQuickCategories', () => {
  it('renders one chip per listing category', () => {
    render(<SearchQuickCategories onSelect={vi.fn()} />);
    const chips = screen.getAllByRole('button');
    expect(chips).toHaveLength(LISTING_CATEGORIES.length);
    expect(chips).toHaveLength(10);
    LISTING_CATEGORIES.forEach((category) => {
      expect(screen.getByRole('button', { name: category.label })).toBeInTheDocument();
    });
  });

  it('selects the category value on click (the path Enter/Space take)', () => {
    const onSelect = vi.fn();
    render(<SearchQuickCategories onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rods' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('rods');
  });

  it('prevents the mousedown default without selecting', () => {
    const onSelect = vi.fn();
    render(<SearchQuickCategories onSelect={onSelect} />);
    const notCancelled = fireEvent.mouseDown(screen.getByRole('button', { name: 'Reels' }));
    expect(notCancelled).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
