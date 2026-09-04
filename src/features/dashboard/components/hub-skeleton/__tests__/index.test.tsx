/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubSkeleton from '../index';

beforeEach(() => {
  cleanup();
});

describe('HubSkeleton', () => {
  it('announces loading once, from a single busy status region', () => {
    render(<HubSkeleton />);
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('Loading your dashboard');
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('hides every placeholder shape from assistive technology', () => {
    const { container } = render(<HubSkeleton />);
    const bones = container.querySelectorAll('[aria-hidden="true"]');
    expect(bones.length).toBe(10);
  });
});
