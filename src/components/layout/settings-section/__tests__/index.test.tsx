/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';

import SettingsSection from '../index';

describe('SettingsSection', () => {
  afterEach(cleanup);

  it('is a region named by its heading, with its description and content', () => {
    render(
      <SettingsSection title="Shipping addresses" description="1 of 5 saved.">
        <p>14 Lakeview Dr</p>
      </SettingsSection>,
    );
    const section = screen.getByRole('region', { name: 'Shipping addresses' });
    expect(
      within(section).getByRole('heading', { level: 2, name: 'Shipping addresses' }),
    ).toBeInTheDocument();
    expect(within(section).getByText('1 of 5 saved.')).toBeInTheDocument();
    expect(within(section).getByText('14 Lakeview Dr')).toBeInTheDocument();
  });

  it('carries its one action inside the section', () => {
    render(<SettingsSection title="Members" action={<button type="button">Invite</button>} />);
    const section = screen.getByRole('region', { name: 'Members' });
    expect(within(section).getByRole('button', { name: 'Invite' })).toBeInTheDocument();
  });

  it('takes an id an in-page link can point at', () => {
    render(<SettingsSection id="addresses" title="Shipping addresses" />);
    const section = screen.getByRole('region', { name: 'Shipping addresses' });
    expect(section).toHaveAttribute('id', 'addresses');
    expect(document.getElementById('addresses')).toBe(section);
  });

  it('marks the section that deletes something', () => {
    render(<SettingsSection title="Delete account" tone="danger" />);
    expect(screen.getByRole('region', { name: 'Delete account' })).toHaveAttribute(
      'data-tone',
      'danger',
    );
  });
});
