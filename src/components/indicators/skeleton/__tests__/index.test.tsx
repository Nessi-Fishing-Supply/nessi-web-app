/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import Skeleton, { SkeletonGroup, SkeletonText, SkeletonCircle } from '../index';

beforeEach(() => {
  cleanup();
});

describe('SkeletonGroup', () => {
  it('announces the load once, from a single busy status region', () => {
    render(
      <SkeletonGroup label="Loading your cart">
        <Skeleton height={80} />
        <Skeleton height={80} />
      </SkeletonGroup>,
    );

    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('Loading your cart');
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('passes a layout class through to the region', () => {
    const { container } = render(
      <SkeletonGroup label="Loading" className="page">
        <Skeleton height={10} />
      </SkeletonGroup>,
    );
    expect(container.querySelector('.page')).toBeInTheDocument();
  });
});

describe('Skeleton', () => {
  it('hides every shape from assistive technology', () => {
    const { container } = render(
      <>
        <Skeleton height={80} />
        <SkeletonText />
        <SkeletonCircle size={40} />
      </>,
    );
    const shapes = container.querySelectorAll('span');
    expect(shapes).toHaveLength(3);
    shapes.forEach((shape) => expect(shape).toHaveAttribute('aria-hidden', 'true'));
  });

  it('renders a block at the height it was given, so it can never collapse to nothing', () => {
    const { container } = render(<Skeleton height={224} width="50%" />);
    const bone = container.querySelector('span');
    expect(bone).toHaveStyle({ height: '224px', width: '50%' });
  });

  it('accepts a CSS length string as well as a number', () => {
    const { container } = render(<Skeleton height="var(--spacing-1100)" />);
    expect(container.querySelector('span')?.getAttribute('style')).toContain(
      'height: var(--spacing-1100)',
    );
  });

  it('defaults a block to full width', () => {
    const { container } = render(<Skeleton height={48} />);
    expect(container.querySelector('span')).toHaveStyle({ width: '100%' });
  });
});

describe('SkeletonText', () => {
  it('takes its height from the stylesheet, not from an inline value', () => {
    const { container } = render(<SkeletonText width="55%" />);
    const style = container.querySelector('span')?.getAttribute('style') ?? '';
    expect(style).toContain('width: 55%');
    expect(style).not.toContain('height');
  });

  it('applies a distinct class per size', () => {
    const { container } = render(
      <>
        <SkeletonText size="sm" />
        <SkeletonText size="md" />
        <SkeletonText size="lg" />
      </>,
    );
    const [sm, md, lg] = Array.from(container.querySelectorAll('span')).map((n) => n.className);
    expect(sm).not.toEqual(md);
    expect(md).not.toEqual(lg);
  });
});

describe('SkeletonCircle', () => {
  it('squares its own box so the radius reads as a circle', () => {
    const { container } = render(<SkeletonCircle size={40} />);
    expect(container.querySelector('span')).toHaveStyle({ width: '40px', height: '40px' });
  });
});
