/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

type Save = { userId: string; data: Record<string, unknown> };

const saves: Save[] = [];
let settle: Array<{ resolve: () => void; reject: (reason: Error) => void }> = [];
const mutateAsync = vi.fn((vars: Save) => {
  saves.push(vars);
  return new Promise<void>((resolve, reject) => settle.push({ resolve, reject }));
});
const showToast = vi.fn();

vi.mock('@/features/members/hooks/use-member', () => ({
  useUpdateMember: () => ({ mutateAsync, isPending: false }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));
vi.mock('@/components/layout/settings-section', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import FishingIdentity from '../index';
import type { Member } from '@/features/members/types/member';

// The page re-renders with the saved member only after the save and its refetch come back. These
// tests never re-render it, which is the state a second tap arrives in on a slow device.
const member = {
  primary_species: ['bass'],
  primary_technique: [],
  home_state: null,
  years_fishing: null,
} as unknown as Member;

const pill = (name: string) => screen.getByRole('button', { name });

/** Lets every save that has started finish, including the ones queued behind it. */
async function finishSaves(outcome: 'resolve' | 'reject' = 'resolve') {
  for (let round = 0; round < 10 && settle.length > 0; round++) {
    const pending = settle;
    settle = [];
    await act(async () => {
      for (const save of pending) {
        if (outcome === 'resolve') save.resolve();
        else save.reject(new Error('offline'));
      }
    });
  }
}

describe('Fishing identity', () => {
  beforeEach(() => {
    saves.length = 0;
    settle = [];
    mutateAsync.mockClear();
    showToast.mockClear();
  });
  afterEach(cleanup);

  it('keeps every species tapped in quick succession', async () => {
    render(<FishingIdentity member={member} userId="u" />);

    fireEvent.click(pill('Walleye'));
    fireEvent.click(pill('Muskie'));
    fireEvent.click(pill('Pike'));

    // Each tap shows at once, before any save has come back.
    for (const name of ['Bass', 'Walleye', 'Muskie', 'Pike']) {
      expect(pill(name)).toHaveAttribute('aria-pressed', 'true');
    }

    await finishSaves();

    // The last thing written is the whole selection, not just the last tap.
    expect(saves.at(-1)?.data).toEqual({
      primary_species: ['bass', 'walleye', 'muskie', 'pike'],
    });
  });

  it('never has two saves of the same field in flight, so an older one cannot land last', async () => {
    render(<FishingIdentity member={member} userId="u" />);

    fireEvent.click(pill('Walleye'));
    fireEvent.click(pill('Muskie'));
    fireEvent.click(pill('Pike'));

    expect(mutateAsync).toHaveBeenCalledTimes(1);
    await finishSaves();
    // The first tap, then one save carrying everything tapped while it was in flight.
    expect(mutateAsync).toHaveBeenCalledTimes(2);
  });

  it('says saved once for a burst of taps', async () => {
    render(<FishingIdentity member={member} userId="u" />);

    fireEvent.click(pill('Walleye'));
    fireEvent.click(pill('Muskie'));
    await finishSaves();

    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }));
  });

  it('puts the selection back and says so when the save fails', async () => {
    render(<FishingIdentity member={member} userId="u" />);

    fireEvent.click(pill('Walleye'));
    expect(pill('Walleye')).toHaveAttribute('aria-pressed', 'true');
    await finishSaves('reject');

    expect(pill('Walleye')).toHaveAttribute('aria-pressed', 'false');
    expect(pill('Bass')).toHaveAttribute('aria-pressed', 'true');
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error' }));
  });
});
