/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { AnchorHTMLAttributes, Ref } from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import Button from '../index';
import EmptyState from '@/components/layout/empty-state';

/**
 * `next/link` is a Client Component. A Server Component that renders `<Button href>` hands Link
 * its props across the server/client boundary, and a function cannot cross it: React throws
 * "Event handlers cannot be passed to Client Component props". So a plain link-button must give
 * Link no function at all. The mock records exactly what Link received.
 */
const linkProps = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock('next/link', () => ({
  default: ({
    ref,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; ref?: Ref<HTMLAnchorElement> }) => {
    linkProps.push(props);
    return <a ref={ref} {...props} />;
  },
}));

const functionProps = (props: Record<string, unknown>) =>
  Object.entries(props)
    .filter(([, value]) => typeof value === 'function')
    .map(([key]) => key);

afterEach(() => {
  cleanup();
  linkProps.length = 0;
});

describe('Button href from a Server Component', () => {
  it('renders an anchor with the label as its name, and passes Link no function', () => {
    render(
      <Button href="/listing/1" variant="secondary">
        View listing
      </Button>,
    );

    const link = screen.getByRole('link', { name: 'View listing' });
    expect(link).toHaveAttribute('href', '/listing/1');
    expect(linkProps).toHaveLength(1);
    expect(functionProps(linkProps[0])).toEqual([]);
  });

  it('keeps an icon-only link named by ariaLabel, still with no function', () => {
    render(<Button href="/cart" iconOnly ariaLabel="Open cart" icon={<svg />} />);

    expect(screen.getByRole('link', { name: 'Open cart' })).toHaveAttribute('href', '/cart');
    expect(functionProps(linkProps[0])).toEqual([]);
  });

  it("passes the caller's own click handler through unchanged when one is given", () => {
    const onClick = vi.fn();
    render(
      <Button href="/x" onClick={onClick}>
        Go
      </Button>,
    );

    expect(linkProps[0].onClick).toBe(onClick);
  });

  it('EmptyState with ctaHref renders its CTA link with no function prop', () => {
    render(<EmptyState message="Nothing saved yet" ctaLabel="Browse gear" ctaHref="/browse" />);

    expect(screen.getByRole('link', { name: 'Browse gear' })).toHaveAttribute('href', '/browse');
    expect(functionProps(linkProps[0])).toEqual([]);
  });
});
