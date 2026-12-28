import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { COLOR_STUDY_STORAGE_KEY } from '../color-study';
import ColorSwitcher from '../index';

const root = document.documentElement;

function reset(search = '') {
  cleanup();
  window.sessionStorage.clear();
  window.history.replaceState(null, '', `/${search}`);
  root.removeAttribute('data-ground');
  root.removeAttribute('data-band');
}

beforeEach(() => reset());
afterEach(() => reset());

const chip = () => screen.getByRole('button', { name: 'Colors' });

/** Opens the panel; its code loads on demand, so the swatches arrive a tick after the click. */
async function open() {
  fireEvent.click(chip());
  return {
    page: await screen.findByRole('group', { name: 'Page' }),
    bands: await screen.findByRole('group', { name: 'Bands' }),
  };
}

describe('ColorSwitcher', () => {
  it('is a labeled test tool that starts closed', () => {
    render(<ColorSwitcher />);

    expect(
      screen.getByRole('complementary', { name: 'Color Study (Test Tool)' }),
    ).toBeInTheDocument();
    expect(chip()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Page' })).not.toBeInTheDocument();
  });

  it('opens two labeled rows of six choices each', async () => {
    render(<ColorSwitcher />);

    const { page, bands } = await open();

    expect(chip()).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(page)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Paper', 'Sand (Before)', 'Bone', 'Stone', 'Mist', 'Harbor']);
    expect(
      within(bands)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Paired', 'Sage', 'Oat', 'Clay', 'Pine Wash', 'Driftwood']);
  });

  it('marks the chosen ground (Paper) and the paired band as chosen until something else is', async () => {
    render(<ColorSwitcher />);
    const { page, bands } = await open();

    expect(within(page).getByRole('button', { name: 'Paper' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(bands).getByRole('button', { name: 'Paired' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(page).getByRole('button', { name: 'Bone' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('switches the page ground on <html>, moves the pressed state, and remembers it', async () => {
    render(<ColorSwitcher />);
    const { page } = await open();

    fireEvent.click(within(page).getByRole('button', { name: 'Bone' }));

    expect(root.getAttribute('data-ground')).toBe('bone');
    expect(within(page).getByRole('button', { name: 'Bone' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(page).getByRole('button', { name: 'Paper' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(JSON.parse(window.sessionStorage.getItem(COLOR_STUDY_STORAGE_KEY)!)).toEqual({
      ground: 'bone',
      band: 'paired',
    });
    expect(screen.getByText('?ground=bone&band=paired')).toBeInTheDocument();
  });

  it('switches the band on its own, and Paper puts the chosen ground back', async () => {
    render(<ColorSwitcher />);
    const { page, bands } = await open();

    fireEvent.click(within(page).getByRole('button', { name: 'Mist' }));
    fireEvent.click(within(bands).getByRole('button', { name: 'Pine Wash' }));
    expect(root.getAttribute('data-ground')).toBe('mist');
    expect(root.getAttribute('data-band')).toBe('pine');

    fireEvent.click(within(page).getByRole('button', { name: 'Paper' }));
    expect(root.hasAttribute('data-ground')).toBe(false);
    expect(root.getAttribute('data-band')).toBe('pine');
  });

  it('applies a choice from the URL on load and shows it as chosen', async () => {
    reset('?ground=stone&band=clay');
    render(<ColorSwitcher />);

    expect(root.getAttribute('data-ground')).toBe('stone');
    expect(root.getAttribute('data-band')).toBe('clay');
    expect(window.location.search).toBe('');

    const { page, bands } = await open();
    expect(within(page).getByRole('button', { name: 'Stone' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(bands).getByRole('button', { name: 'Clay' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('closes on Escape from inside the panel and returns focus to the chip', async () => {
    render(<ColorSwitcher />);
    const { page } = await open();
    const bone = within(page).getByRole('button', { name: 'Bone' });
    bone.focus();

    fireEvent.keyDown(bone, { key: 'Escape' });

    expect(screen.queryByRole('group', { name: 'Page' })).not.toBeInTheDocument();
    expect(chip()).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(chip());
  });

  it('closes when the chip is pressed again', async () => {
    render(<ColorSwitcher />);
    await open();

    fireEvent.click(chip());

    expect(screen.queryByRole('group', { name: 'Page' })).not.toBeInTheDocument();
  });
});
