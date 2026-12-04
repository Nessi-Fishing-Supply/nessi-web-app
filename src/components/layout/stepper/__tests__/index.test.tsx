/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Stepper, { type StepperStep } from '../index';

const LABELED: StepperStep[] = [
  { label: 'Photos' },
  { label: 'Category' },
  { label: 'Details' },
  { label: 'Pricing' },
  { label: 'Shipping' },
  { label: 'Review' },
];

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Stepper', () => {
  it('names the nav landmark from ariaLabel', () => {
    render(<Stepper steps={LABELED} current={1} ariaLabel="Listing progress" />);
    expect(screen.getByRole('navigation', { name: 'Listing progress' })).toBeInTheDocument();
  });

  it('falls back to a generic nav name', () => {
    render(<Stepper steps={LABELED} current={1} />);
    expect(screen.getByRole('navigation', { name: 'Progress' })).toBeInTheDocument();
  });

  it('marks only the current step with aria-current="step"', () => {
    render(<Stepper steps={LABELED} current={3} />);
    const currents = screen
      .getAllByRole('listitem')
      .filter((li) => li.getAttribute('aria-current') === 'step');
    expect(currents).toHaveLength(1);
    expect(currents[0]).toHaveTextContent('Details');
  });

  it('announces each step position and state to screen readers', () => {
    render(<Stepper steps={LABELED} current={2} />);
    expect(screen.getByText('Photos, step 1 of 6 — done')).toBeInTheDocument();
    expect(screen.getByText('Category, step 2 of 6 — you are here')).toBeInTheDocument();
    expect(screen.getByText('Details, step 3 of 6 — not started')).toBeInTheDocument();
  });

  it('announces unlabeled steps by number alone', () => {
    render(<Stepper steps={[{}, {}, {}, {}]} current={2} ariaLabel="Onboarding progress" />);
    expect(screen.getByText('Step 1 of 4 — done')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 4 — you are here')).toBeInTheDocument();
  });

  it('reports a skipped step as not needed even once the flow has moved past it', () => {
    const steps = [...LABELED];
    steps[4] = { label: 'Shipping', skipped: true };
    render(<Stepper steps={steps} current={6} />);
    expect(screen.getByText('Shipping, step 5 of 6 — not needed')).toBeInTheDocument();
  });

  it('says why a step is skipped, under its label, when the flow gives a reason', () => {
    render(
      <Stepper
        steps={[
          { label: 'Address', skipped: true, skippedNote: 'pickup order' },
          { label: 'Review' },
        ]}
        current={2}
      />,
    );
    expect(
      screen.getByText('Address, step 1 of 2 — not needed (pickup order)'),
    ).toBeInTheDocument();
  });

  it('renders no buttons when onStepClick is omitted', () => {
    render(<Stepper steps={LABELED} current={4} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('exposes every step except the current one as a labeled button when clickable', () => {
    render(<Stepper steps={LABELED} current={4} onStepClick={vi.fn()} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(5);
    expect(
      screen.getByRole('button', { name: 'Go to Photos, step 1 of 6 — done' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pricing, step 4 of 6/ })).not.toBeInTheDocument();
  });

  it('calls onStepClick with the 1-indexed step number', () => {
    const onStepClick = vi.fn();
    render(<Stepper steps={LABELED} current={4} onStepClick={onStepClick} />);
    fireEvent.click(screen.getByRole('button', { name: /Category, step 2 of 6/ }));
    expect(onStepClick).toHaveBeenCalledWith(2);
  });

  it('gives every step button a real button element that takes focus', () => {
    render(<Stepper steps={LABELED} current={3} onStepClick={vi.fn()} />);
    const first = screen.getByRole('button', { name: /Photos, step 1 of 6/ });
    expect(first).toHaveAttribute('type', 'button');
    first.focus();
    expect(first).toHaveFocus();
  });

  it('marks a step after the current one done when it says so', () => {
    render(
      <Stepper steps={[{ label: 'Photos' }, { label: 'Details', completed: true }]} current={1} />,
    );
    expect(screen.getByText('Details, step 2 of 2 — done')).toBeInTheDocument();
  });

  it('renders steps beyond `reachable` as static text, not buttons that do nothing (A-M11)', () => {
    const onStepClick = vi.fn();
    render(
      <Stepper
        steps={[{ label: 'Address' }, { label: 'Review' }, { label: 'Pay' }]}
        current={1}
        reachable={1}
        onStepClick={onStepClick}
      />,
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText('Review, step 2 of 3 — not started')).toBeInTheDocument();
  });

  it('renders a disabled step as static text even when it is reachable', () => {
    render(
      <Stepper
        steps={[
          { label: 'Address', skipped: true, disabled: true },
          { label: 'Review' },
          { label: 'Pay' },
        ]}
        current={2}
        onStepClick={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /Address/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pay/ })).toBeInTheDocument();
  });
});
