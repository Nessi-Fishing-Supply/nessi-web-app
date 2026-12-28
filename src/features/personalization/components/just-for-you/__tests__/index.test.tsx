/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import JustForYou from '../index';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

const SAVED = { state: 'CO', near: null, styles: ['fly'], categories: [], brands: [] };

function renderSection(props: Partial<Parameters<typeof JustForYou>[0]> = {}) {
  return render(
    <JustForYou
      preferences={null}
      prefill={null}
      brands={['Orvis']}
      stateCounts={{ CO: 9 }}
      summary=""
      {...props}
    >
      <div data-testid="feed">cards</div>
    </JustForYou>,
  );
}

// The section loads the picker on demand. Loaded once here, so no test waits on the first import:
// on a busy machine that alone can outlast a `findBy`.
beforeAll(async () => {
  await import('@/features/personalization/components/preference-picker');
}, 30_000);

beforeEach(() => {
  cleanup();
});

describe('JustForYou', () => {
  it('shows the questions, not the feed, to a visitor with no preferences', async () => {
    renderSection();

    expect(screen.getByRole('region', { name: 'Gear Picked for the Way You Fish' })).toBeVisible();
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Where do you fish?' }),
    ).toBeVisible();
    expect(screen.queryByTestId('feed')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
    // First visit: nothing to cancel back to, and nothing saved to forget.
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Forget My Picks' })).not.toBeInTheDocument();
  });

  it('opens the picker with a signed-in member’s onboarding answers', async () => {
    renderSection({ prefill: { state: 'TN', near: null, styles: [], categories: [], brands: [] } });
    expect(await screen.findByRole('button', { name: /^Tennessee/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('shows the feed and what it is based on once preferences exist', () => {
    renderSection({ preferences: SAVED, summary: 'Based on Fly Fishing · Colorado' });

    expect(screen.getByRole('region', { name: 'Just for You' })).toBeVisible();
    expect(screen.getByText('Based on Fly Fishing · Colorado')).toBeVisible();
    expect(screen.getByTestId('feed')).toBeVisible();
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });

  it('swaps the picker in for Edit, prefilled, and returns to the feed on Cancel', async () => {
    renderSection({ preferences: SAVED, summary: 'Based on Fly Fishing · Colorado' });

    fireEvent.click(screen.getByRole('button', { name: 'Edit What Your Picks Are Based On' }));

    const colorado = await screen.findByRole('button', { name: /^Colorado/ });
    expect(colorado).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('feed')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Tune Your Picks');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByTestId('feed')).toBeVisible();
    const heading = screen.getByRole('heading', { level: 2, name: 'Just for You' });
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });
});
