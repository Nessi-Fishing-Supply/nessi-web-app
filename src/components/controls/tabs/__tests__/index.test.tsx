/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Tabs, { type TabItem } from '../index';

const items: TabItem[] = [
  { label: 'Listings', count: 5 },
  { label: 'Reviews' },
  { label: 'About' },
];

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Tabs', () => {
  it('renders all tab labels', () => {
    render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /listings/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /reviews/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /about/i })).toBeInTheDocument();
  });

  it('marks the active tab with aria-selected="true"', () => {
    render(<Tabs items={items} activeIndex={1} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /reviews/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /listings/i })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  it('calls onChange with the correct index when a tab is clicked', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: /about/i }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('renders count in parentheses when provided', () => {
    render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /listings/i })).toHaveTextContent('(5)');
    expect(screen.getByRole('tab', { name: /reviews/i }).textContent).not.toContain('(');
  });

  it('navigates right with ArrowRight key', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('tab', { name: /listings/i }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('navigates left with ArrowLeft key and wraps around', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('tab', { name: /listings/i }), { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('has a tablist container', () => {
    render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tablist')).toBeInTheDocument();
  });

  it('names the tablist, defaulting to "Tabs"', () => {
    const { rerender } = render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tablist')).toHaveAccessibleName('Tabs');

    rerender(<Tabs items={items} activeIndex={0} onChange={vi.fn()} ariaLabel="Message folders" />);
    expect(screen.getByRole('tablist')).toHaveAccessibleName('Message folders');
  });

  it('speaks the count rather than its parentheses, and singularizes it', () => {
    render(<Tabs items={[{ label: 'Offers', count: 1 }]} activeIndex={0} onChange={vi.fn()} />);
    const tab = screen.getByRole('tab', { name: /offers/i });
    expect(tab).toHaveAccessibleName('Offers 1 item');
    expect(tab).toHaveTextContent('(1)');
  });

  it('keeps only the selected tab in the tab order', () => {
    render(<Tabs items={items} activeIndex={1} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /reviews/i })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: /listings/i })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tab', { name: /about/i })).toHaveAttribute('tabindex', '-1');
  });

  it('moves DOM focus onto the newly selected tab', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    const first = screen.getByRole('tab', { name: /listings/i });
    first.focus();

    fireEvent.keyDown(first, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /reviews/i }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('jumps to the first and last tab with Home and End', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={1} onChange={onChange} />);
    const active = screen.getByRole('tab', { name: /reviews/i });

    fireEvent.keyDown(active, { key: 'End' });
    expect(onChange).toHaveBeenCalledWith(2);
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /about/i }));

    fireEvent.keyDown(active, { key: 'Home' });
    expect(onChange).toHaveBeenCalledWith(0);
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /listings/i }));
  });

  it('ignores keys the tabs pattern does not own, leaving Tab to exit the tablist', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    const first = screen.getByRole('tab', { name: /listings/i });

    fireEvent.keyDown(first, { key: 'Tab' });
    fireEvent.keyDown(first, { key: 'ArrowDown' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not fire onChange when arrowing within a single tab', () => {
    const onChange = vi.fn();
    render(<Tabs items={[{ label: 'Only' }]} activeIndex={0} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('tab', { name: /only/i }), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reserves the SemiBold width so selecting a tab cannot reflow the scrolling strip', () => {
    render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    const tab = screen.getByRole('tab', { name: /listings/i });
    const ghosts = Array.from(tab.querySelectorAll('[data-ghost]'));

    // Label and count both reserve, because the active tab bolds both of them.
    expect(ghosts.map((el) => el.getAttribute('data-ghost'))).toEqual(['Listings', '(5)']);

    // The reserved copy has to mirror the visible text exactly or it reserves the wrong width.
    ghosts.forEach((el) => expect(el.getAttribute('data-ghost')).toBe(el.textContent?.trim()));
  });

  it('does not let the reserved copy leak into the accessible name', () => {
    render(<Tabs items={[{ label: 'Offers', count: 2 }]} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /offers/i })).toHaveAccessibleName('Offers 2 items');
  });
});
