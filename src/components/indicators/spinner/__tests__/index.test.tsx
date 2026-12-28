/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import Spinner from '../index';

afterEach(cleanup);

describe('Spinner', () => {
  it('is decorative by default, so a busy button does not announce it twice', () => {
    const { container } = render(<Spinner />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('announces its label from a status region when it stands alone', () => {
    render(<Spinner label="Uploading photo" />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Uploading photo');
  });

  it('sizes the ring from an icon token', () => {
    const { container } = render(<Spinner size="lg" />);
    const ring = container.querySelector('[data-spinner-ring]') as HTMLElement;
    expect(ring.style.getPropertyValue('--spinner-size')).toBe('var(--size-icon-600)');
  });
});
