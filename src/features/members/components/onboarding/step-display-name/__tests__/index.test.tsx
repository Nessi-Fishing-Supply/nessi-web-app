/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';

const mutateAsync = vi.fn();

vi.mock('@/features/members/hooks/use-member', () => ({
  useUpdateMember: () => ({ mutateAsync, isPending: false }),
}));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ user: { id: 'user-1', user_metadata: { firstName: 'Ada', lastName: 'Ray' } } }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
// The real control crops and POSTs; this one reports a finished upload.
vi.mock('@/components/controls/avatar-upload', () => ({
  default: ({ onUpload }: { onUpload: (url: string) => void }) => (
    <button type="button" onClick={() => onUpload('https://cdn/avatar.webp')}>
      upload-done
    </button>
  ),
}));

import StepAvatar from '../index';
import useOnboardingStore from '@/features/members/stores/onboarding-store';

describe('Onboarding step 1 — profile photo', () => {
  beforeEach(() => {
    mutateAsync.mockReset().mockResolvedValue({});
    useOnboardingStore.getState().reset();
  });
  afterEach(cleanup);

  it('saves the photo to the profile as soon as it is uploaded, not at the last step', async () => {
    render(<StepAvatar />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'upload-done' }));
    });
    expect(mutateAsync).toHaveBeenCalledWith({
      userId: 'user-1',
      data: { avatar_url: 'https://cdn/avatar.webp' },
    });
    expect(screen.getByRole('button', { name: /continue/i })).toHaveTextContent('Next');
  });
});
