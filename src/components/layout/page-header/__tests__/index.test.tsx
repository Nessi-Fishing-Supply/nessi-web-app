/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import PageHeader from '../index';

const scss = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../page-header.module.scss'),
  'utf8',
);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PageHeader', () => {
  it('renders the back button and fires onBack when clicked', () => {
    const onBack = vi.fn();
    render(<PageHeader onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: /go back/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('renders the title as a heading by default', () => {
    render(<PageHeader onBack={vi.fn()} title="My Listing" />);
    expect(screen.getByRole('heading', { name: /my listing/i })).toBeInTheDocument();
  });

  it('does not render a heading when title is omitted', () => {
    render(<PageHeader onBack={vi.fn()} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('renders the actions slot when provided', () => {
    render(<PageHeader onBack={vi.fn()} actions={<button>Save</button>} />);
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  });

  it('renders a back link instead of a button when backHref is given', () => {
    render(<PageHeader backHref="/dashboard" backLabel="Back to Account" />);
    const link = screen.getByRole('link', { name: 'Back to Account' });
    expect(link).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses backLabel as the name of the button variant', () => {
    render(<PageHeader onBack={vi.fn()} backLabel="Back to Home" />);
    expect(screen.getByRole('button', { name: 'Back to Home' })).toBeInTheDocument();
  });

  it('renders the title as a paragraph when titleAs="p"', () => {
    render(<PageHeader onBack={vi.fn()} title="Messages" titleAs="p" />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Messages').tagName).toBe('P');
  });

  it('renders a div root (no banner landmark) when as="div"', () => {
    const { container } = render(<PageHeader onBack={vi.fn()} as="div" />);
    expect(container.querySelector('header')).toBeNull();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(container.firstElementChild?.tagName).toBe('DIV');
  });

  it('renders no back control when neither onBack nor backHref is given', () => {
    render(<PageHeader title="Plain" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('draws the back control as the shared quiet icon button, whose wash shows on any ground', () => {
    // The hover is Button's `quiet` variant: a wash in the icon's own ink, composited over whatever
    // ground the header sits on (a --surface-page fill was invisible on the TopBar detail bar).
    // The placement class only sets ink and glyph size; it must never paint a ground of its own.
    const backButtonBlock = scss.match(/\.backButton\s*{[\s\S]*?\n}/)?.[0] ?? '';
    expect(backButtonBlock).not.toMatch(/background(-color)?:/);
    render(<PageHeader title="Orders" backHref="/dashboard" backLabel="Back to dashboard" />);
    expect(screen.getByRole('link', { name: 'Back to dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
});
