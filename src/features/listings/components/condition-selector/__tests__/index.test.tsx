/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import ConditionSelector from '../index';
import { CATEGORY_PHOTO_GUIDANCE, CONDITION_TIERS } from '@/features/listings/constants/condition';

beforeEach(() => {
  cleanup();
});

describe('ConditionSelector', () => {
  it('renders one radio per condition tier inside a labelled radiogroup (A-N10)', () => {
    render(<ConditionSelector value={null} onChange={() => {}} />);

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(CONDITION_TIERS.length);
    expect(screen.getByRole('radiogroup', { name: 'Select item condition' })).toHaveAttribute(
      'aria-required',
      'true',
    );

    CONDITION_TIERS.forEach((tier) => {
      expect(screen.getByRole('radio', { name: new RegExp(tier.label) })).toBeInTheDocument();
    });
  });

  it('describes each tier by its own description line', () => {
    render(<ConditionSelector value={null} onChange={() => {}} />);
    const [first] = CONDITION_TIERS;
    expect(screen.getByRole('radio', { name: first.label })).toHaveAccessibleDescription(
      first.description,
    );
  });

  it('marks the first tier for error focus only while invalid', () => {
    const { rerender } = render(<ConditionSelector value={null} onChange={() => {}} invalid />);
    expect(screen.getAllByRole('radio')[0]).toHaveAttribute('data-error-focus');

    rerender(<ConditionSelector value={null} onChange={() => {}} />);
    expect(screen.getAllByRole('radio')[0]).not.toHaveAttribute('data-error-focus');
  });

  it('marks only the selected tier as checked', () => {
    render(<ConditionSelector value="good" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: /Good/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Fair/ })).not.toBeChecked();
  });

  it('reports the chosen tier value to onChange', () => {
    const onChange = vi.fn();
    render(<ConditionSelector value={null} onChange={onChange} />);

    fireEvent.click(screen.getByRole('radio', { name: /Like new/ }));
    expect(onChange).toHaveBeenCalledWith('like_new');
  });

  it('shows no guidance accordion until a category is known', () => {
    render(<ConditionSelector value={null} onChange={() => {}} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('names the guidance accordion after the chosen category and starts it collapsed', () => {
    render(<ConditionSelector value={null} onChange={() => {}} category="rods" />);

    const toggle = screen.getByRole('button', { name: 'What does this mean for Rods?' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens the guidance accordion on click and reveals that category guidance', () => {
    render(<ConditionSelector value={null} onChange={() => {}} category="reels" />);

    const toggle = screen.getByRole('button', { name: 'What does this mean for Reels?' });
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(CATEGORY_PHOTO_GUIDANCE.reels)).toBeInTheDocument();
  });

  it('falls back to the default guidance for a category with no bespoke copy', () => {
    render(<ConditionSelector value={null} onChange={() => {}} category="apparel" />);

    fireEvent.click(screen.getByRole('button', { name: 'What does this mean for Apparel?' }));
    expect(screen.getByText(CATEGORY_PHOTO_GUIDANCE._default)).toBeInTheDocument();
  });

  it('wires the accordion toggle to a named region rather than hiding a bare div', () => {
    const { container } = render(
      <ConditionSelector value={null} onChange={() => {}} category="lures" />,
    );

    const toggle = screen.getByRole('button');
    const panelId = toggle.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();

    const panel = container.querySelector(`#${CSS.escape(panelId as string)}`);
    expect(panel).toHaveAttribute('role', 'region');
    expect(panel).toHaveAttribute('aria-labelledby', toggle.id);
  });
});
