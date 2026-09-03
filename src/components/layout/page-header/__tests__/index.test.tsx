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

  it('applies an additional className to the header element', () => {
    const { container } = render(<PageHeader onBack={vi.fn()} className="extra" />);
    expect(container.querySelector('header')).toHaveClass('extra');
  });

  it('renders a back link instead of a button when backHref is given', () => {
    render(<PageHeader backHref="/dashboard" backLabel="Back to account" />);
    const link = screen.getByRole('link', { name: 'Back to account' });
    expect(link).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses backLabel as the name of the button variant', () => {
    render(<PageHeader onBack={vi.fn()} backLabel="Back to home" />);
    expect(screen.getByRole('button', { name: 'Back to home' })).toBeInTheDocument();
  });

  it('renders the title as a paragraph when titleAs="p"', () => {
    render(<PageHeader onBack={vi.fn()} title="Inbox" titleAs="p" />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Inbox').tagName).toBe('P');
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

  it('gives .backButton a hover fill that is not identical to --surface-page (invisible on the TopBar detail bar, which resolves to exactly that token)', () => {
    const backButtonBlock = scss.match(/\.backButton\s*{[\s\S]*?\n}/)?.[0] ?? '';
    const hoverBackground = backButtonBlock.match(
      /&:hover\s*{\s*background:\s*(var\(--[\w-]+\))/,
    )?.[1];
    expect(hoverBackground).toBeDefined();
    expect(hoverBackground).not.toBe('var(--surface-page)');
    expect(hoverBackground).not.toBe('var(--color-surface-300)'); // --surface-page's resolved value
  });
});
