/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import SellerLine from '../index';

beforeEach(() => {
  cleanup();
});

describe('SellerLine', () => {
  it('renders a member name with no SHOP badge', () => {
    const { container } = render(<SellerLine seller={{ kind: 'member', name: 'Dale Hollow' }} />);

    expect(screen.getByText('Dale Hollow')).toBeInTheDocument();
    expect(screen.queryByText('Shop')).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toBeNull();
  });

  it('renders a shop name with the SHOP badge inline after it', () => {
    render(<SellerLine seller={{ kind: 'shop', name: 'Osprey Tackle' }} />);

    const name = screen.getByText('Osprey Tackle');
    const badge = screen.getByText('Shop');

    expect(name).toBeInTheDocument();
    expect(badge).toBeInTheDocument();
    // Inline after the name, not before it and not in a separate row.
    expect(name.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(name.parentElement).toBe(badge.parentElement);
  });

  it('names the relationship for assistive technology', () => {
    render(<SellerLine seller={{ kind: 'member', name: 'Dale Hollow' }} />);
    expect(screen.getByText(/sold by/i)).toBeInTheDocument();
  });

  it('renders nothing when the query did not ask for a seller', () => {
    const { container } = render(<SellerLine />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing rather than an empty line when the name is blank', () => {
    const { container } = render(<SellerLine seller={{ kind: 'shop', name: '   ' }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
