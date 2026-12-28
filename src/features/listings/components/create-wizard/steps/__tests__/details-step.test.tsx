/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import { WizardStoreProvider } from '@/features/listings/components/create-wizard/wizard-store-context';
import DetailsStep from '../details-step';

function renderStep(state: Record<string, unknown>) {
  useEditWizardStore.getState().reset();
  useEditWizardStore.setState({ description: '', attributes: {}, ...state });
  render(
    <WizardStoreProvider store={useEditWizardStore}>
      <DetailsStep />
    </WizardStoreProvider>,
  );
}

const titleField = () => screen.getByRole('textbox', { name: /^title/i });

describe('title advice in the Details step', () => {
  beforeEach(() => useEditWizardStore.getState().reset());
  afterEach(cleanup);

  it('says nothing about a title that names the item', () => {
    renderStep({ category: 'reels', title: 'Shimano Stradic FL 2500 Spinning Reel' });
    expect(screen.queryByText(/suggested title/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/easier to find/i)).not.toBeInTheDocument();
  });

  it('asks for brand and model, with an example, when the title is only the kind of thing', () => {
    renderStep({ category: 'rods', title: 'Rod' });
    expect(screen.getByText('Make This Title Easier to Find')).toBeInTheDocument();
    expect(screen.getByText(/buyers search by brand and model/i)).toBeInTheDocument();
    // Advice, not an error: the field is not marked invalid and there is no button to press.
    expect(titleField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('button', { name: 'Use This Title' })).not.toBeInTheDocument();
  });

  it('offers a title built from the filled-in details, and one tap writes it', async () => {
    renderStep({
      category: 'reels',
      title: 'shimano reel',
      attributes: { reel_type: 'Spinning', size: '2500' },
    });
    expect(screen.getByText('Suggested Title: Shimano 2500 Spinning Reel')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Use This Title' }));

    await waitFor(() => expect(titleField()).toHaveValue('Shimano 2500 Spinning Reel'));
    expect(useEditWizardStore.getState().title).toBe('Shimano 2500 Spinning Reel');
    // The suggestion was taken, so there is nothing left to suggest.
    await waitFor(() => expect(screen.queryByText(/suggested title/i)).not.toBeInTheDocument());
  });
});
