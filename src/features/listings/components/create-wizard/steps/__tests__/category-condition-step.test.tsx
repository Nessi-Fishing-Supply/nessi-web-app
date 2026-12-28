/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';

import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import { WizardStoreProvider } from '@/features/listings/components/create-wizard/wizard-store-context';
import CategoryConditionStep from '../category-condition-step';

beforeEach(() => {
  useEditWizardStore.getState().reset();
  useEditWizardStore.setState({
    category: 'reels',
    condition: 'good',
    attributes: { reel_type: 'spinning', size: '2500', max_drag_lb: 20 },
  });
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});
afterEach(() => cleanup());

function renderStep(onGoToDetails = vi.fn()) {
  render(
    <WizardStoreProvider store={useEditWizardStore}>
      <CategoryConditionStep onGoToDetails={onGoToDetails} />
    </WizardStoreProvider>,
  );
  return onGoToDetails;
}

describe('changing category with item details filled in', () => {
  it('warns first, naming what will be cleared, and keeps everything on Cancel', async () => {
    renderStep();
    fireEvent.click(screen.getByRole('radio', { name: /lures/i }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/reel details/i);
    expect(dialog).toHaveTextContent(/type, size and max drag/i);
    fireEvent.click(within(dialog).getByRole('button', { name: /keep reels/i }));

    expect(useEditWizardStore.getState().category).toBe('reels');
    expect(useEditWizardStore.getState().attributes).toEqual({
      reel_type: 'spinning',
      size: '2500',
      max_drag_lb: 20,
    });
  });

  it('clears the details on confirm and offers the Details step', async () => {
    const onGoToDetails = renderStep();
    fireEvent.click(screen.getByRole('radio', { name: /lures/i }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /change to lures/i }));

    expect(useEditWizardStore.getState().category).toBe('lures');
    expect(useEditWizardStore.getState().attributes).toEqual({});
    fireEvent.click(screen.getByRole('button', { name: /add lure details/i }));
    expect(onGoToDetails).toHaveBeenCalled();
  });

  it('switches straight away when there is nothing to lose', () => {
    useEditWizardStore.setState({ attributes: {} });
    renderStep();
    fireEvent.click(screen.getByRole('radio', { name: /lures/i }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useEditWizardStore.getState().category).toBe('lures');
  });
});
