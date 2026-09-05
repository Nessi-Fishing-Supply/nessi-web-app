/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import TrustStatRow from '../index';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('TrustStatRow', () => {
  const defaultProps = {
    sellerName: 'Jane Fisher',
    rating: 4.5,
    salesCount: 37,
    responseTime: '< 1 hour',
    joinedDate: 'March 2023',
  };

  it('renders all three stats with their values', () => {
    render(<TrustStatRow {...defaultProps} />);
    expect(screen.getByText('< 1 hour')).toBeInTheDocument();
    expect(screen.getByText('March 2023')).toBeInTheDocument();
    expect(screen.getByText('37')).toBeInTheDocument();
  });

  it('fires onMessage when message button is clicked', () => {
    const onMessage = vi.fn();
    render(<TrustStatRow {...defaultProps} onMessage={onMessage} />);
    const btn = screen.getByRole('button', { name: /message jane fisher/i });
    fireEvent.click(btn);
    expect(onMessage).toHaveBeenCalledTimes(1);
  });

  it('does not render message button when onMessage is not provided', () => {
    render(<TrustStatRow {...defaultProps} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders star rating accessible label', () => {
    render(<TrustStatRow {...defaultProps} rating={4.5} />);
    expect(screen.getByLabelText('4.5 out of 5 stars')).toBeInTheDocument();
  });

  it('renders avatar with seller name', () => {
    render(<TrustStatRow {...defaultProps} />);
    // Avatar renders a span with role=img and aria-label matching the name
    expect(screen.getByRole('img', { name: 'Jane Fisher' })).toBeInTheDocument();
  });

  it('draws a half star as clipped geometry, not as a paler whole glyph', () => {
    render(<TrustStatRow {...defaultProps} rating={4.5} />);
    const half = screen.getByTestId('star-half');
    expect(half).toBeInTheDocument();
    // Two stacked glyphs: the empty star and the 50%-wide clip of a filled one.
    expect(half.querySelectorAll('svg')).toHaveLength(2);
  });

  it('draws no half star for a whole rating', () => {
    render(<TrustStatRow {...defaultProps} rating={4} />);
    expect(screen.queryByTestId('star-half')).not.toBeInTheDocument();
    expect(screen.getByLabelText('4 out of 5 stars')).toBeInTheDocument();
  });

  it('clamps a rating above five', () => {
    render(<TrustStatRow {...defaultProps} rating={7} />);
    expect(screen.getByLabelText('5 out of 5 stars')).toBeInTheDocument();
    expect(screen.queryByTestId('star-half')).not.toBeInTheDocument();
  });

  it('keeps the stat dividers out of the accessible tree', () => {
    render(<TrustStatRow {...defaultProps} />);
    // Two vertical dividers separate the three stats; neither may add a list item
    // or a separator role that a screen reader would announce between them.
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryAllByRole('separator')).toHaveLength(0);
  });
});
