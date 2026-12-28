/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import FlagTrigger from '../index';

const mocks = vi.hoisted(() => ({ isOpen: false, openFlagSheet: vi.fn(), close: vi.fn() }));

vi.mock('@/features/flags/hooks/use-flag-target', () => ({
  useFlagTarget: () => ({
    isOpen: mocks.isOpen,
    openFlagSheet: mocks.openFlagSheet,
    close: mocks.close,
  }),
}));

// The real sheet pulls in the form controls and the yup schema; the stub only reports that it
// mounted and whether it was asked to be open.
vi.mock('@/features/flags/components/flag-bottom-sheet', () => ({
  default: ({ isOpen }: { isOpen: boolean }) => (
    <div role="dialog" aria-label="Report sheet" data-open={String(isOpen)} />
  ),
}));

beforeEach(() => {
  cleanup();
  mocks.isOpen = false;
  mocks.openFlagSheet.mockReset();
  // No idle callback during these tests: the sheet must mount only when it is opened.
  vi.stubGlobal('requestIdleCallback', () => 0);
  vi.stubGlobal('cancelIdleCallback', () => {});
});

const props = {
  currentUserId: 'u1',
  isOwnEntity: false,
  targetType: 'listing' as const,
  targetId: '00000000-0000-4000-8000-000000000001',
};

describe('FlagTrigger', () => {
  it('renders the report button without loading the sheet on first paint', () => {
    render(<FlagTrigger {...props} />);
    expect(screen.getByRole('button', { name: /report this listing/i })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks to open the sheet when the button is pressed', () => {
    render(<FlagTrigger {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /report this listing/i }));
    expect(mocks.openFlagSheet).toHaveBeenCalledTimes(1);
  });

  it('mounts the sheet, open, once it has been opened', async () => {
    mocks.isOpen = true;
    render(<FlagTrigger {...props} />);
    const sheet = await screen.findByRole('dialog', { name: 'Report sheet' });
    expect(sheet.getAttribute('data-open')).toBe('true');
  });

  it('renders nothing for a guest or for the owner', () => {
    const { container, rerender } = render(<FlagTrigger {...props} currentUserId={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<FlagTrigger {...props} isOwnEntity />);
    expect(container).toBeEmptyDOMElement();
  });
});
