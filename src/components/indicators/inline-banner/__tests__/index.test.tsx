/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import InlineBanner from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('InlineBanner', () => {
  it('renders description when provided', () => {
    render(
      <InlineBanner
        variant="warning"
        title="Action required"
        description="Please verify your email address."
      />,
    );
    expect(screen.getByText('Please verify your email address.')).toBeInTheDocument();
  });

  it('uses role="alert" for error and warning variants', () => {
    const { rerender } = render(<InlineBanner variant="error" title="Payment failed" />);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(<InlineBanner variant="warning" title="Low stock" />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('uses role="status" for info and success variants', () => {
    const { rerender } = render(<InlineBanner variant="info" title="Processing" />);
    expect(screen.getByRole('status')).toBeInTheDocument();

    rerender(<InlineBanner variant="success" title="Saved!" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('calls action.onClick when the action button is clicked', () => {
    const onClick = vi.fn();
    render(
      <InlineBanner variant="error" title="Payment failed" action={{ label: 'Retry', onClick }} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not render an action button when action is not provided', () => {
    render(<InlineBanner variant="success" title="Saved!" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders no live region when announce="none"', () => {
    const { container } = render(
      <InlineBanner variant="warning" title="Finish Setting Up Your Profile" announce="none" />,
    );
    const root = container.firstElementChild!;
    expect(root).not.toHaveAttribute('role');
    expect(root).not.toHaveAttribute('aria-live');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Finish Setting Up Your Profile')).toBeInTheDocument();
  });

  it('lets announce override the variant default', () => {
    render(<InlineBanner variant="error" title="Saved offline" announce="polite" />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('lays the action out as a sibling of the content, not nested inside it', () => {
    const { container } = render(
      <InlineBanner
        variant="warning"
        title="Finish Setting Up Your Profile"
        description="Add your fishing identity so buyers know who they're dealing with."
        action={{ label: 'Continue Setup', onClick: vi.fn() }}
      />,
    );
    const root = container.firstElementChild!;
    const button = screen.getByRole('button', { name: 'Continue Setup' });
    // DS anatomy: Icon + Content + Action as three row siblings of the banner root.
    expect(button.parentElement).toBe(root);
    // The description must not be an ancestor of the action.
    const description = screen.getByText(
      "Add your fishing identity so buyers know who they're dealing with.",
    );
    expect(description).not.toContainElement(button);
  });

  it('gives the action a real name and is reachable by keyboard', () => {
    const onClick = vi.fn();
    render(
      <InlineBanner variant="error" title="Payment failed" action={{ label: 'Retry', onClick }} />,
    );
    const button = screen.getByRole('button', { name: 'Retry' });
    expect(button).toHaveAttribute('type', 'button');
    button.focus();
    expect(button).toHaveFocus();
    // A native <button> activates on Enter and Space; jsdom surfaces that as a click.
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders a navigating action as a real link, in the same slot as a button action', () => {
    const { container } = render(
      <InlineBanner
        variant="error"
        title="Close your open sales first"
        action={{ label: 'Go to Sales', href: '/dashboard/sales' }}
      />,
    );
    const link = screen.getByRole('link', { name: 'Go to Sales' });
    expect(link).toHaveAttribute('href', '/dashboard/sales');
    expect(link.parentElement).toBe(container.firstElementChild);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('carries an id so a control can be described by the banner', () => {
    render(
      <>
        <InlineBanner
          id="hold-note"
          variant="warning"
          announce="none"
          title="A buyer is checking out with this right now."
          description="Delete comes back when the hold ends."
        />
        <button type="button" disabled aria-describedby="hold-note">
          Delete
        </button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAccessibleDescription(
      'A buyer is checking out with this right now. Delete comes back when the hold ends.',
    );
  });

  it('hides the variant icon from assistive tech', () => {
    const { container } = render(<InlineBanner variant="success" title="Identity verified" />);
    const icon = container.querySelector('svg');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });
});
