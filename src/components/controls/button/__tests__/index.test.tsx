/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRef, type MouseEvent } from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import Button from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Button', () => {
  it('forwards ref to the native button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>Continue</Button>);
    const button = screen.getByRole('button', { name: 'Continue' });
    expect(ref.current).toBe(button);
    ref.current?.focus();
    expect(document.activeElement).toBe(button);
  });

  it('passes the click event to onClick', () => {
    const targets: (EventTarget | null)[] = [];
    const onClick = vi.fn((event: MouseEvent<HTMLButtonElement>) => {
      targets.push(event.currentTarget);
    });
    render(<Button onClick={onClick}>Continue</Button>);
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(targets).toEqual([button]);
  });

  it('still accepts a zero-argument onClick', () => {
    const onClick = vi.fn(() => {});
    render(<Button onClick={onClick}>Continue</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
