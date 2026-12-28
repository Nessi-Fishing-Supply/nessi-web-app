/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import StepShell from '../index';

describe('Onboarding step shell', () => {
  afterEach(cleanup);

  it('names the step with the page’s one top-level heading', () => {
    render(
      <StepShell title="Tell Your Story" subtitle="A few lines." footer={<button>Finish</button>}>
        <p>fields</p>
      </StepShell>,
    );
    const headings = screen.getAllByRole('heading');
    expect(headings).toHaveLength(1);
    expect(headings[0]).toBe(screen.getByRole('heading', { level: 1, name: 'Tell Your Story' }));
    expect(screen.getByText('A few lines.')).toBeInTheDocument();
  });

  it('offers Back only when the step has somewhere to go back to', () => {
    const onBack = vi.fn();
    const { rerender } = render(
      <StepShell title="First" footer={<button>Next</button>}>
        <p>fields</p>
      </StepShell>,
    );
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();

    rerender(
      <StepShell title="Second" onBack={onBack} footer={<button>Next</button>}>
        <p>fields</p>
      </StepShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('submits through its primary button when the step is a form, and Back does not submit', () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const onBack = vi.fn();
    render(
      <StepShell
        title="Second"
        onBack={onBack}
        onSubmit={onSubmit}
        footer={<button type="submit">Next</button>}
      >
        <p>fields</p>
      </StepShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
