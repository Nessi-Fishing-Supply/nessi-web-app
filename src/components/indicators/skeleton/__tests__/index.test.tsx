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

  it('defaults a block to full width', () => {
    const { container } = render(<Skeleton height={48} />);
    expect(container.querySelector('span')).toHaveStyle({ width: '100%' });
  });
});

describe('SkeletonCircle', () => {
  it('squares its own box so the radius reads as a circle', () => {
    const { container } = render(<SkeletonCircle size={40} />);
    expect(container.querySelector('span')).toHaveStyle({ width: '40px', height: '40px' });
  });
});
