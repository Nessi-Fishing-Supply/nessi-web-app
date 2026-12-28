/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import useOnboardingStore from '@/features/members/stores/onboarding-store';
import StepShell from '@/features/members/components/onboarding/step-shell';
import OnboardingWizard from '../index';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ isAuthenticated: true, isLoading: false }),
}));

// Each step is its real frame (StepShell) around the store's own Next and Back, so the test
// drives the wizard the way a member does, without the steps' uploads and queries.
function fakeStep(title: string) {
  return function FakeStep() {
    const nextStep = useOnboardingStore.use.nextStep();
    const prevStep = useOnboardingStore.use.prevStep();
    return (
      <StepShell
        title={title}
        onBack={prevStep}
        footer={
          <button type="button" onClick={nextStep}>
            Next
          </button>
        }
      >
        <p>fields</p>
      </StepShell>
    );
  };
}
vi.mock('@/features/members/components/onboarding/step-display-name', () => ({
  default: fakeStep('Add a Photo'),
}));
vi.mock('@/features/members/components/onboarding/step-intent', () => ({
  default: fakeStep('What brings you here?'),
}));
vi.mock('@/features/members/components/onboarding/step-fishing-identity', () => ({
  default: fakeStep('How do you fish?'),
}));
vi.mock('@/features/members/components/onboarding/step-seller-type', () => ({
  default: fakeStep('How will you sell?'),
}));
vi.mock('@/features/members/components/onboarding/step-bio', () => ({
  default: fakeStep('Tell Your Story'),
}));

beforeEach(() => {
  cleanup();
  useOnboardingStore.getState().reset();
});

describe('OnboardingWizard focus between steps', () => {
  it('leaves focus alone when the wizard first appears', () => {
    render(<OnboardingWizard />);
    expect(screen.getByRole('heading', { level: 1, name: 'Add a Photo' })).not.toHaveFocus();
    expect(document.activeElement).toBe(document.body);
  });

  it('moves focus to the new step’s heading on Next', () => {
    render(<OnboardingWizard />);
    const next = screen.getByRole('button', { name: 'Next' });
    next.focus();
    fireEvent.click(next);
    expect(screen.getByRole('heading', { level: 1, name: 'What brings you here?' })).toHaveFocus();
  });

  it('moves focus to the earlier step’s heading on Back', () => {
    render(<OnboardingWizard />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Add a Photo' })).toHaveFocus();
  });

  it('keeps the heading out of the Tab order', () => {
    render(<OnboardingWizard />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('tabindex', '-1');
  });
});
