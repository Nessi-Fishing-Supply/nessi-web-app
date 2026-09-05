/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import SocialProofStrip from '../index';

beforeEach(() => {
  cleanup();
});

describe('SocialProofStrip — stats variant', () => {
  const stats = [
    { label: 'Listings', value: '12,400' },
    { label: 'Members', value: '3,200' },
    { label: 'Sellers', value: '840' },
  ];

  it('renders stat values and labels', () => {
    render(<SocialProofStrip variant="stats" stats={stats} />);
    expect(screen.getByText('12,400')).toBeInTheDocument();
    expect(screen.getByText('Listings')).toBeInTheDocument();
    expect(screen.getByText('3,200')).toBeInTheDocument();
    expect(screen.getByText('Members')).toBeInTheDocument();
  });

  it('exposes the strip as a labeled group so the label is not dropped', () => {
    render(<SocialProofStrip variant="stats" stats={stats} />);
    expect(screen.getByRole('group', { name: 'Marketplace statistics' })).toBeInTheDocument();
  });

  it('separates the stats with dividers that are hidden from assistive tech', () => {
    const { container } = render(<SocialProofStrip variant="stats" stats={stats} />);
    const group = screen.getByRole('group', { name: 'Marketplace statistics' });
    // Three stats means two separators, and none of them may be announced.
    expect(group.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
    expect(container.textContent).not.toContain('|');
  });

  it('renders null when variant is stats but no stats prop provided', () => {
    const { container } = render(<SocialProofStrip variant="stats" />);
    expect(container.firstChild).toBeNull();
  });
});

describe('SocialProofStrip — activity variant', () => {
  const activity = {
    userName: 'Marcus T.',
    location: 'Tennessee',
    itemName: 'Orvis Helios 3D',
    price: 49900,
    timeAgo: '2m ago',
  };

  it("uses the design system's sentence — sold, in, just", () => {
    const { container } = render(<SocialProofStrip variant="activity" activity={activity} />);
    expect(container.textContent).toContain('Marcus T. in Tennessee just sold Orvis Helios 3D for');
    expect(container.textContent).not.toContain('bought');
  });

  it('renders a round price without cents, as the design system writes it', () => {
    render(<SocialProofStrip variant="activity" activity={activity} />);
    expect(screen.getByText('$499')).toBeInTheDocument();
  });

  it('has aria-live="polite" on the activity strip', () => {
    const { container } = render(<SocialProofStrip variant="activity" activity={activity} />);
    expect(container.firstChild).toHaveAttribute('aria-live', 'polite');
  });

  it('renders null when variant is activity but no activity prop provided', () => {
    const { container } = render(<SocialProofStrip variant="activity" />);
    expect(container.firstChild).toBeNull();
  });
});
