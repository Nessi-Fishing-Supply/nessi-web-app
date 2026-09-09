/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import CategoryHero from '../index';
import { CATEGORY_MAP } from '@/features/listings/config/categories';

vi.mock('next/image', () => ({
  default: ({ src, alt, ...rest }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} {...rest} />
  ),
}));

describe('CategoryHero', () => {
  beforeEach(cleanup);

  it('names the category in the page heading', () => {
    render(<CategoryHero category={CATEGORY_MAP.rods} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Rods' })).toBeInTheDocument();
  });

  it('shows the photograph when the category has one, marked decorative', () => {
    render(<CategoryHero category={CATEGORY_MAP.rods} />);
    const image = screen.getByRole('presentation', { hidden: true });
    expect(image).toHaveAttribute('src', '/categories/rods.jpg');
    // The heading beside it already names the category — alt text here would announce it twice.
    expect(image).toHaveAttribute('alt', '');
  });

  it('renders no image at all for a category without one', () => {
    const { container } = render(<CategoryHero category={CATEGORY_MAP.line} />);
    // A near-right stock photo is worse than none: the front door shipped a "flies" tile showing
    // wall decor and the owner caught it, not a gate.
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Line' })).toBeInTheDocument();
  });

  it('shows the reader-facing tagline, never the metadata description', () => {
    render(<CategoryHero category={CATEGORY_MAP.rods} />);
    expect(screen.getByText(CATEGORY_MAP.rods.tagline)).toBeInTheDocument();
    // The description is keyword copy written for a result snippet. It never belongs on the page.
    expect(screen.queryByText(CATEGORY_MAP.rods.description)).not.toBeInTheDocument();
  });
});
