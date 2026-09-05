/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import FeeCalculator from '../index';

beforeEach(() => {
  cleanup();
});

describe('FeeCalculator — static breakdown', () => {
  it('displays listing price formatted correctly', () => {
    render(<FeeCalculator price={5000} feeRate={0.06} />);
    expect(screen.getByText('$50.00')).toBeInTheDocument();
  });

  it('calculates fee from price * feeRate and shows net payout', () => {
    // price=10000 cents ($100), feeRate=0.06 → fee=600 ($6.00), net=9400 ($94.00)
    render(<FeeCalculator price={10000} feeRate={0.06} />);
    expect(screen.getByText('−$6.00')).toBeInTheDocument();
    expect(screen.getByText('$94.00')).toBeInTheDocument();
  });

  it('keeps a fractional rate honest rather than rounding it to a whole percent', () => {
    render(<FeeCalculator price={14000} feeRate={0.045} />);
    expect(screen.getByText('(4.5%)')).toBeInTheDocument();
  });

  it("falls back to Nessi's tiered fee when no feeRate is given", () => {
    // calculateFee floors at 99 cents below $15, so a $10 listing is charged $0.99.
    render(<FeeCalculator price={1000} />);
    expect(screen.getByText('−$0.99')).toBeInTheDocument();
    expect(screen.getByText('$9.01')).toBeInTheDocument();
    expect(screen.getByText('(9.9%)')).toBeInTheDocument();
  });

  it('renders shop discount banner when isShop is true', () => {
    render(<FeeCalculator price={5000} feeRate={0.05} isShop />);
    expect(screen.getByRole('note')).toBeInTheDocument();
    expect(screen.getByText(/reduced fee rate/i)).toBeInTheDocument();
  });

  it('does not render shop banner when isShop is false', () => {
    render(<FeeCalculator price={5000} feeRate={0.06} isShop={false} />);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('renders no heading, field or table by default', () => {
    render(<FeeCalculator price={5000} feeRate={0.06} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('FeeCalculator — heading', () => {
  it('renders the title and description when given', () => {
    render(
      <FeeCalculator
        price={5000}
        feeRate={0.06}
        title="See what you keep"
        description="Enter your listing price to see the exact fee and your payout."
      />,
    );
    expect(screen.getByRole('heading', { name: 'See what you keep' })).toBeInTheDocument();
    expect(screen.getByText(/exact fee and your payout/i)).toBeInTheDocument();
  });
});

describe('FeeCalculator — editable mode', () => {
  it('names the price field by its visible label', () => {
    render(<FeeCalculator editable />);
    expect(screen.getByLabelText('Listing price')).toBeInTheDocument();
  });

  it('prompts for a price before anything has been entered', () => {
    render(<FeeCalculator editable />);
    expect(screen.getByText(/enter a price above/i)).toBeInTheDocument();
    expect(screen.queryByText('You receive')).not.toBeInTheDocument();
  });

  it('announces the payout politely once a price is entered', () => {
    render(<FeeCalculator editable />);
    const field = screen.getByLabelText('Listing price');
    fireEvent.change(field, { target: { value: '100' } });

    expect(screen.getByText('−$6.00')).toBeInTheDocument();
    expect(screen.getByText('$94.00')).toBeInTheDocument();

    const results = document.getElementById(field.getAttribute('aria-describedby') ?? '');
    expect(results).not.toBeNull();
    expect(results).toHaveAttribute('aria-live', 'polite');
    expect(results).toHaveTextContent('$94.00');
  });

  it('ignores a non-numeric or negative entry', () => {
    render(<FeeCalculator editable />);
    const field = screen.getByLabelText('Listing price');

    fireEvent.change(field, { target: { value: 'abc' } });
    expect(screen.getByText(/enter a price above/i)).toBeInTheDocument();

    fireEvent.change(field, { target: { value: '-20' } });
    expect(screen.getByText(/enter a price above/i)).toBeInTheDocument();
  });

  it('seeds the field from the price prop', () => {
    render(<FeeCalculator editable price={2500} />);
    expect(screen.getByLabelText('Listing price')).toHaveValue(25);
    expect(screen.getByText('$25.00')).toBeInTheDocument();
  });
});

describe('FeeCalculator — comparison table', () => {
  it('labels the table and lists the compared platforms', () => {
    render(<FeeCalculator price={10000} feeRate={0.06} comparison />);
    const table = screen.getByRole('table', { name: /fee comparison/i });
    expect(within(table).getByText('eBay')).toBeInTheDocument();
    expect(within(table).getByText('Tackle Traders')).toBeInTheDocument();
    expect(within(table).getByText('Nessi')).toBeInTheDocument();
  });

  it('computes each platform fee from the entered price', () => {
    render(<FeeCalculator price={10000} feeRate={0.06} comparison />);
    const table = screen.getByRole('table', { name: /fee comparison/i });
    // eBay at 13.25% of $100 → $13.25 fee, $86.75 kept.
    expect(within(table).getByText('$13.25')).toBeInTheDocument();
    expect(within(table).getByText('$86.75')).toBeInTheDocument();
    // Tackle Traders at 10% → $10.00 fee, $90.00 kept.
    expect(within(table).getByText('$10.00')).toBeInTheDocument();
    expect(within(table).getByText('$90.00')).toBeInTheDocument();
  });

  it('falls back to advertised rates before a price is entered', () => {
    render(<FeeCalculator editable comparison />);
    const table = screen.getByRole('table', { name: /fee comparison/i });
    expect(within(table).getByText('~13.25%')).toBeInTheDocument();
    expect(within(table).getByText('as low as 6%')).toBeInTheDocument();
  });

  it('accepts a custom set of platforms', () => {
    render(
      <FeeCalculator
        price={10000}
        feeRate={0.06}
        comparison
        competitors={[{ name: 'Reel Swap', rateLabel: '~15%', rate: 0.15 }]}
      />,
    );
    const table = screen.getByRole('table', { name: /fee comparison/i });
    expect(within(table).getByText('Reel Swap')).toBeInTheDocument();
    expect(within(table).queryByText('eBay')).not.toBeInTheDocument();
    expect(within(table).getByText('$15.00')).toBeInTheDocument();
  });
});
