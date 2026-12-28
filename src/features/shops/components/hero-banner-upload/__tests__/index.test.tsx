/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import HeroBannerUpload from '../index';

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));

vi.mock('@/features/shops/services/shop', () => ({ uploadShopHeroBanner: vi.fn() }));

describe('HeroBannerUpload', () => {
  afterEach(cleanup);

  it('offers to change the banner when it can be edited', () => {
    render(
      <HeroBannerUpload
        shopId="s1"
        heroBannerUrl="https://x.supabase.co/b.webp"
        onUpload={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Upload Hero Banner Photo' })).toBeEnabled();
    // The prompt is on screen at rest, not only on hover.
    expect(screen.getByText('Change Banner')).toBeInTheDocument();
  });

  it('asks for a banner when there is none', () => {
    render(<HeroBannerUpload shopId="s1" heroBannerUrl={null} onUpload={vi.fn()} />);
    expect(screen.getByText('Upload Banner')).toBeInTheDocument();
    expect(screen.queryByText('Change Banner')).toBeNull();
  });

  it('shows a read-only banner with nothing to press', () => {
    const { container } = render(
      <HeroBannerUpload
        shopId="s1"
        heroBannerUrl="https://x.supabase.co/b.webp"
        onUpload={vi.fn()}
        readOnly
      />,
    );
    expect(screen.getByRole('img', { name: 'Shop hero banner' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText('Change Banner')).toBeNull();
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(container.querySelector('[tabindex]')).toBeNull();
  });
});
