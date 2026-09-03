/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubSkeleton from '../index';

beforeEach(() => {
  cleanup();
});

describe('HubSkeleton', () => {
  it('announces loading via a polite status inside an aria-busy section', () => {
    const { container } = render(<HubSkeleton />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading your dashboard');
    expect(container.querySelector('section')).toHaveAttribute('aria-busy', 'true');
  });
});
