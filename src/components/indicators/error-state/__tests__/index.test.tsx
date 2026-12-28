/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import ErrorState from '../index';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('ErrorState — inline variant', () => {
  it('renders the message text', () => {
    render(<ErrorState variant="inline" message="Invalid email address" />);
    expect(screen.getByText('Invalid email address')).toBeInTheDocument();
  });

  it('announces assertively, because an error the reader did not ask for has to interrupt', () => {
    render(<ErrorState variant="inline" message="Required field" />);
    const el = screen.getByRole('alert');
    expect(el).toBeInTheDocument();
    expect(el).toHaveAttribute('aria-live', 'assertive');
  });

  it('hides its glyph from screen readers — it repeats the message, it does not add to it', () => {
    const { container } = render(<ErrorState variant="inline" message="Required field" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('ErrorState — banner variant', () => {
  it('renders title and description', () => {
    render(
      <ErrorState
        variant="banner"
        message="Payment failed"
        description="Please check your card details."
      />,
    );
    expect(screen.getByText('Payment failed')).toBeInTheDocument();
    expect(screen.getByText('Please check your card details.')).toBeInTheDocument();
  });

  it('calls action.onClick when the action button is clicked', () => {
    const onClick = vi.fn();
    render(
      <ErrorState
        variant="banner"
        message="Something went wrong"
        action={{ label: 'Try Again', onClick }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('announces as an assertive alert', () => {
    render(<ErrorState variant="banner" message="Something went wrong" />);
    const el = screen.getByRole('alert');
    expect(el).toHaveAttribute('aria-live', 'assertive');
  });

  // The banner draws nothing of its own: it delegates to InlineBanner so there is one implementation
  // of the DS's error banner. These two assertions are what break if that composition is undone.
  it('delegates to InlineBanner — the action is a sibling of the copy, not nested under it', () => {
    render(
      <ErrorState
        variant="banner"
        message="Something went wrong"
        description="We couldn’t reach the server."
        action={{ label: 'Retry', onClick: vi.fn() }}
      />,
    );
    const action = screen.getByRole('button', { name: 'Retry' });
    const description = screen.getByText('We couldn’t reach the server.');
    expect(description).not.toContainElement(action);
    expect(screen.getByRole('alert')).toContainElement(action);
  });
});

describe('ErrorState — 404 variant', () => {
  it('defaults the headline to the design system\'s own "The one that got away."', () => {
    render(<ErrorState variant="404" message="That page doesn't exist." />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'The one that got away.' }),
    ).toBeInTheDocument();
  });

  it('lets a surface override the headline, because not every error is a missed fish', () => {
    render(
      <ErrorState variant="404" headline="Something snapped." message="This page didn't load." />,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Something snapped.' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('The one that got away.')).not.toBeInTheDocument();
  });

  it('renders the message and the optional description', () => {
    render(
      <ErrorState
        variant="404"
        message="That page doesn't exist."
        description="Head back to the marketplace."
      />,
    );
    expect(screen.getByText("That page doesn't exist.")).toBeInTheDocument();
    expect(screen.getByText('Head back to the marketplace.')).toBeInTheDocument();
  });

  // The app shell already renders a <main>. A second one here gave every 404 two main landmarks.
  it('declares no main landmark of its own', () => {
    render(<ErrorState variant="404" message="Page Not Found" />);
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
  });

  it('hides its glyph from screen readers', () => {
    const { container } = render(<ErrorState variant="404" message="Page Not Found" />);
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('draws its own doodle when the caller passes none', () => {
    const { container } = render(<ErrorState variant="404" message="Page Not Found" />);
    expect(container.querySelectorAll('svg[viewBox="0 0 120 120"]')).toHaveLength(1);
  });

  it('accepts a doodle override, in place of its own', () => {
    const { container } = render(
      <ErrorState variant="404" message="Page Not Found" icon={<svg data-testid="glyph" />} />,
    );
    expect(screen.getByTestId('glyph')).toBeInTheDocument();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('renders an acting CTA as a button and calls it', () => {
    const onClick = vi.fn();
    render(
      <ErrorState variant="404" message="Page Not Found" action={{ label: 'Go home', onClick }} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Go home' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders a navigating CTA as a link, so it can be opened in a new tab', () => {
    render(
      <ErrorState
        variant="404"
        message="Page Not Found"
        action={{ label: 'Browse Listings', href: '/' }}
      />,
    );
    expect(screen.getByRole('link', { name: 'Browse Listings' })).toHaveAttribute('href', '/');
  });

  it('renders no CTA when no action is given', () => {
    render(<ErrorState variant="404" message="Page Not Found" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
