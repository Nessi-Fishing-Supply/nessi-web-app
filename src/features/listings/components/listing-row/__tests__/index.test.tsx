/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import ListingRow from '../index';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

beforeEach(() => {
  cleanup();
});

const DAY_MS = 1000 * 60 * 60 * 24;

function makeListing(overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  return {
    id: 'listing-1',
    title: 'St. Croix Mojo Bass 7′2" MH',
    status: 'active',
    price_cents: 14000,
    view_count: 0,
    watcher_count: 0,
    cover_photo_url: null,
    listing_photos: [],
    published_at: new Date(Date.now() - 3 * DAY_MS).toISOString(),
    created_at: new Date(Date.now() - 5 * DAY_MS).toISOString(),
    ...overrides,
  } as unknown as ListingWithPhotos;
}

function touch(x: number) {
  return { touches: [{ clientX: x, clientY: 0 }] };
}

describe('ListingRow', () => {
  it('renders the title, price and status pill', () => {
    render(<ListingRow listing={makeListing()} />);

    expect(screen.getByText('St. Croix Mojo Bass 7′2" MH')).toBeInTheDocument();
    expect(screen.getByText('$140')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('renders views, watching and age unconditionally, including zeros', () => {
    render(<ListingRow listing={makeListing()} />);

    expect(screen.getByText('0 views')).toBeInTheDocument();
    expect(screen.getByText('0 watching')).toBeInTheDocument();
    expect(screen.getByText('Listed 3d ago')).toBeInTheDocument();
  });

  it('hides the metric separators from the accessibility tree', () => {
    const { container } = render(
      <ListingRow listing={makeListing({ view_count: 12, watcher_count: 3 })} />,
    );

    const dots = [...container.querySelectorAll('span')].filter(
      (el) => el.textContent?.trim() === '\u00b7',
    );

    expect(dots).toHaveLength(2);
    dots.forEach((dot) => expect(dot).toHaveAttribute('aria-hidden', 'true'));
  });

  it('uses a singular label for a single view and says "Listed today" on day zero', () => {
    render(
      <ListingRow
        listing={makeListing({ view_count: 1, published_at: new Date().toISOString() })}
      />,
    );

    expect(screen.getByText('1 view')).toBeInTheDocument();
    expect(screen.getByText('Listed today')).toBeInTheDocument();
  });

  it('renders the price as a labeled button when the listing is active and editable', () => {
    const onPriceClick = vi.fn();
    const listing = makeListing();
    render(<ListingRow listing={listing} onPriceClick={onPriceClick} />);

    const button = screen.getByRole('button', { name: 'Edit price: $140' });
    fireEvent.click(button);
    expect(onPriceClick).toHaveBeenCalledWith(listing);
  });

  it('renders the price as static text — never a disabled control — when it is not editable', () => {
    render(<ListingRow listing={makeListing({ status: 'sold' })} onPriceClick={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /Edit price/ })).not.toBeInTheDocument();
    const price = screen.getByText('$140');
    expect(price.tagName).toBe('SPAN');
    expect(price).not.toHaveAttribute('disabled');
  });

  it('does not offer a price control when no handler is passed', () => {
    render(<ListingRow listing={makeListing()} />);

    expect(screen.queryByRole('button', { name: /Edit price/ })).not.toBeInTheDocument();
    expect(screen.getByText('$140').tagName).toBe('SPAN');
  });

  it('exposes the overflow menu as a labeled icon button', () => {
    const onActionsClick = vi.fn();
    const listing = makeListing();
    render(<ListingRow listing={listing} onActionsClick={onActionsClick} />);

    const menu = screen.getByRole('button', { name: `Actions for ${listing.title}` });
    expect(menu.textContent).toBe('');
    fireEvent.click(menu);
    expect(onActionsClick).toHaveBeenCalledWith(listing);
  });

  it('shows a draft pill and no "Continue editing" link on a draft', () => {
    render(<ListingRow listing={makeListing({ status: 'draft', published_at: null })} />);

    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.queryByText('Continue editing')).not.toBeInTheDocument();
  });

  it('links the title to the listing page only when the listing has one', () => {
    const { rerender } = render(<ListingRow listing={makeListing()} />);
    expect(screen.getByRole('link', { name: /St. Croix/ })).toHaveAttribute(
      'href',
      '/listing/listing-1',
    );

    rerender(<ListingRow listing={makeListing({ status: 'draft' })} />);
    expect(screen.queryByRole('link', { name: /St. Croix/ })).not.toBeInTheDocument();
  });

  it('keeps the swipe panel inert until the row is dragged left', () => {
    const { container } = render(<ListingRow listing={makeListing()} onActionsClick={vi.fn()} />);

    const panel = container.querySelector('[inert]');
    expect(panel).not.toBeNull();
    expect(panel?.textContent).toContain('Edit');
    expect(panel?.textContent).toContain('Delete');
  });

  it('reveals the swipe actions after a left drag past the threshold', () => {
    const { container } = render(<ListingRow listing={makeListing()} onActionsClick={vi.fn()} />);
    const surface = container.querySelector('[style*="translateX"]') as HTMLElement;

    fireEvent.touchStart(surface, touch(200));
    fireEvent.touchMove(surface, touch(80));
    fireEvent.touchEnd(surface);

    expect(surface.style.transform).toBe('translateX(-128px)');
    expect(container.querySelector('[inert]')).toBeNull();
  });

  it('snaps shut when the drag stops short of the threshold', () => {
    const { container } = render(<ListingRow listing={makeListing()} onActionsClick={vi.fn()} />);
    const surface = container.querySelector('[style*="translateX"]') as HTMLElement;

    fireEvent.touchStart(surface, touch(200));
    fireEvent.touchMove(surface, touch(180));
    fireEvent.touchEnd(surface);

    expect(surface.style.transform).toBe('translateX(0px)');
    expect(container.querySelector('[inert]')).not.toBeNull();
  });

  it('calls the delete handler from the revealed panel', () => {
    const onDeleteClick = vi.fn();
    const listing = makeListing();
    const { container } = render(
      <ListingRow listing={listing} onActionsClick={vi.fn()} onDeleteClick={onDeleteClick} />,
    );
    const surface = container.querySelector('[style*="translateX"]') as HTMLElement;

    fireEvent.touchStart(surface, touch(200));
    fireEvent.touchMove(surface, touch(40));
    fireEvent.touchEnd(surface);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDeleteClick).toHaveBeenCalledWith(listing);
    expect(surface.style.transform).toBe('translateX(0px)');
  });

  it('falls back to the overflow menu, which owns the confirm, when no delete handler is given', () => {
    const onActionsClick = vi.fn();
    const listing = makeListing();
    const { container } = render(<ListingRow listing={listing} onActionsClick={onActionsClick} />);
    const surface = container.querySelector('[style*="translateX"]') as HTMLElement;

    fireEvent.touchStart(surface, touch(200));
    fireEvent.touchMove(surface, touch(40));
    fireEvent.touchEnd(surface);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onActionsClick).toHaveBeenCalledWith(listing);
  });

  it('points the swipe edit action at the edit route, and at the draft wizard for a draft', () => {
    const { container, rerender } = render(
      <ListingRow listing={makeListing()} onActionsClick={vi.fn()} />,
    );
    expect(container.querySelector('[inert] a')).toHaveAttribute(
      'href',
      '/dashboard/listings/listing-1/edit',
    );

    rerender(<ListingRow listing={makeListing({ status: 'draft' })} onActionsClick={vi.fn()} />);
    expect(container.querySelector('[inert] a')).toHaveAttribute(
      'href',
      '/dashboard/listings/new?draftId=listing-1',
    );
  });

  it('renders no swipe panel when there is nothing for it to do', () => {
    const { container } = render(<ListingRow listing={makeListing()} />);
    expect(container.querySelector('[inert]')).toBeNull();
  });
});
