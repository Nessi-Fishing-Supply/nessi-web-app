/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ShopHeroBanner from '../index';

afterEach(() => cleanup());

describe('ShopHeroBanner', () => {
  it('shows the shop’s banner', () => {
    render(
      <ShopHeroBanner src="https://example.test/banner.webp" shopName="Ozark Bait & Barrel" />,
    );
    expect(screen.getByRole('img', { name: 'Ozark Bait & Barrel banner' })).toBeInTheDocument();
  });

  it('steps aside when the banner fails to load, leaving no broken image', () => {
    const { container } = render(
      <ShopHeroBanner src="https://example.test/missing.webp" shopName="Ozark Bait & Barrel" />,
    );
    fireEvent.error(screen.getByRole('img'));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });
});
