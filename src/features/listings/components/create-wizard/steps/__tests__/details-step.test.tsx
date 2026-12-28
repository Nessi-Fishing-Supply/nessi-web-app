/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import { loadGear } from '@/features/listings/config/gear-library';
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

// The library arrives on its own in the browser; loaded once here, it is in memory for every test.
beforeAll(() => Promise.all([loadGear('reels'), loadGear('rods')]));
beforeEach(() => useEditWizardStore.getState().reset());
afterEach(cleanup);

describe('title suggestions in the Details step', () => {
  it('asks what was meant by a misspelled name, and one tap writes it', async () => {
    renderStep({ category: 'reels', title: 'shimno stradik 2500' });
    const suggestion = await screen.findByRole('button', {
      name: 'Shimano Stradic 2500 Spinning Reel',
    });
    expect(screen.getByText('Did you mean?')).toBeInTheDocument();
    // Help, not an error.
    expect(titleField()).not.toHaveAttribute('aria-invalid', 'true');

    fireEvent.click(suggestion);
    await waitFor(() => expect(titleField()).toHaveValue('Shimano Stradic 2500 Spinning Reel'));
    expect(useEditWizardStore.getState().title).toBe('Shimano Stradic 2500 Spinning Reel');
    await waitFor(() => expect(screen.queryByText('Did you mean?')).not.toBeInTheDocument());
  });

  it('walks from the brand to the model', async () => {
    renderStep({ category: 'rods', title: 'rod' });
    fireEvent.click(await screen.findByRole('button', { name: 'Ugly Stik' }));
    expect(await screen.findByText('Which Ugly Stik is it?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'GX2' }));
    await waitFor(() => expect(titleField()).toHaveValue('Ugly Stik GX2 Rod'));
  });
});

describe('the details saved with a listing', () => {
  it('never turn up in the title of something else', async () => {
    // A Daiwa Tatula 103 being retitled: its size and type are still saved below.
    renderStep({
      category: 'reels',
      title: 'Daiwa Tatula SV TW 103 Baitcaster',
      attributes: { size: '103', reel_type: 'Baitcasting', hand: 'Right hand' },
    });
    fireEvent.change(titleField(), { target: { value: 'shimno stradic ' } });
    const suggestion = await screen.findByRole('button', { name: /Shimano Stradic/ });
    expect(suggestion).toHaveTextContent('Shimano Stradic Spinning Reel');
    fireEvent.change(titleField(), { target: { value: 'rod ' } });
    expect(await screen.findByText('Is this the right category?')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Shimano Rod');
  });
});

describe('a title with refused language', () => {
  it('is marked as it is typed, and nothing is suggested for it', async () => {
    renderStep({ category: 'rods', title: '' });
    fireEvent.change(titleField(), { target: { value: 'Sex Slave Bitch' } });
    expect(await screen.findByText(/The title has language we don’t allow/)).toBeInTheDocument();
    expect(titleField()).toHaveAttribute('aria-invalid', 'true');
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
