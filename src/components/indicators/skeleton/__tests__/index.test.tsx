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

describe('token sizes', () => {
  it('sizes a SkeletonCircle from an avatar size key, so it cannot drift from Avatar', () => {
    const { container } = render(<SkeletonCircle size="sm" />);
    const bone = container.firstElementChild as HTMLElement;
    expect(bone.style.width).toBe('var(--size-avatar-sm)');
    expect(bone.style.height).toBe('var(--size-avatar-sm)');
  });

  it('sizes a Skeleton from a named token instead of a pixel count', () => {
    const { container } = render(<Skeleton height="thumb-lg" width="thumb-lg" />);
    const bone = container.firstElementChild as HTMLElement;
    expect(bone.style.height).toBe('var(--size-thumb-lg)');
    expect(bone.style.width).toBe('var(--size-thumb-lg)');
  });

  it('sizes panels and chips from the spacing and dimension scales', () => {
    const { container } = render(
      <>
        <Skeleton height="dimension-sm" />
        <Skeleton height="spacing-700" width="spacing-1000" radius="pill" />
      </>,
    );
    const [panel, chip] = Array.from(container.children) as HTMLElement[];
    expect(panel.style.height).toBe('var(--dimension-sm)');
    expect(chip.style.height).toBe('var(--spacing-700)');
    expect(chip.style.width).toBe('var(--spacing-1000)');
  });

  it('still accepts a length or a number for a one-off shape', () => {
    const { container } = render(<Skeleton height={12} width="60%" />);
    const bone = container.firstElementChild as HTMLElement;
    expect(bone.style.height).toBe('12px');
    expect(bone.style.width).toBe('60%');
  });
});
