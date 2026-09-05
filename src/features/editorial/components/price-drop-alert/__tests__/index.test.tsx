/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import PriceDropAlert from '../index';

const banner = {
  variant: 'banner' as const,
  itemName: 'G. Loomis NRX',
  oldPrice: 49900,
  newPrice: 39900,
};

const savedRow = {
  variant: 'saved-row' as const,
  itemName: 'Penn Battle III',
  oldPrice: 20000,
  newPrice: 14900,
};

beforeEach(() => {
  cleanup();
});

describe('PriceDropAlert — banner variant', () => {
  it('is a polite live region', () => {
    render(<PriceDropAlert {...banner} />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Price dropped. Was $499 → now $399');
  });

  it('does not carry the drop badge — that belongs to the saved row', () => {
    render(<PriceDropAlert {...banner} />);
    expect(screen.queryByText(/^-\d+%$/)).not.toBeInTheDocument();
  });
});

describe('PriceDropAlert — saved-row variant', () => {
  it('renders the drop percentage pill', () => {
    render(<PriceDropAlert {...savedRow} />);
    expect(screen.getByText('-26%')).toBeInTheDocument();
  });

  it('is a link to the listing when an href is given', () => {
    render(<PriceDropAlert {...savedRow} href="/listing/penn-battle-iii" />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/listing/penn-battle-iii');
    expect(link).toHaveTextContent('Penn Battle III');
  });

  it('spells out which price is which for screen readers', () => {
    render(<PriceDropAlert {...savedRow} href="/listing/penn-battle-iii" />);
    expect(screen.getByRole('link')).toHaveTextContent('Now $149, was $200');
  });

  it('is not a live region — a saved list would flood a screen reader on load', () => {
    render(<PriceDropAlert {...savedRow} href="/listing/penn-battle-iii" />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('renders inert rather than crashing when no href is given', () => {
    render(<PriceDropAlert {...savedRow} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Penn Battle III')).toBeInTheDocument();
  });

  it('does not divide by zero when the old price is missing', () => {
    render(<PriceDropAlert {...savedRow} oldPrice={0} newPrice={0} />);
    expect(screen.getByText('-0%')).toBeInTheDocument();
  });
});
