/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import AvatarUpload from '../index';

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));

describe('AvatarUpload', () => {
  afterEach(cleanup);

  it('marks an existing photo as changeable when it can be edited', () => {
    const { container } = render(
      <AvatarUpload avatarUrl="https://x.supabase.co/a.webp" name="Osprey" onUpload={vi.fn()} />,
    );
    // The camera badge sits beside the button, outside it.
    const button = screen.getByRole('button', { name: 'Upload Avatar Photo' });
    const glyphsOutside = [...container.querySelectorAll('svg')].filter(
      (svg) => !button.contains(svg),
    );
    expect(glyphsOutside).toHaveLength(1);
  });

  it('shows no camera badge when the viewer cannot change it', () => {
    const { container } = render(
      <AvatarUpload
        avatarUrl="https://x.supabase.co/a.webp"
        name="Osprey"
        onUpload={vi.fn()}
        disabled
      />,
    );
    const button = screen.getByRole('button', { name: 'Upload Avatar Photo' });
    expect(button).toBeDisabled();
    const glyphsOutside = [...container.querySelectorAll('svg')].filter(
      (svg) => !button.contains(svg),
    );
    expect(glyphsOutside).toHaveLength(0);
  });

  it('shows a read-only photo at full strength with nothing to press', () => {
    const { container } = render(
      <AvatarUpload
        avatarUrl="https://x.supabase.co/a.webp"
        name="Osprey"
        onUpload={vi.fn()}
        readOnly
      />,
    );
    expect(screen.getByRole('img', { name: 'Osprey' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('[tabindex]')).toBeNull();
  });
});
