/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import PermissionMatrix from '../index';

describe('PermissionMatrix', () => {
  afterEach(cleanup);

  it('says each area’s access in words, one row per area', () => {
    render(
      <PermissionMatrix
        permissions={{
          listings: 'full',
          pricing: 'full',
          orders: 'view',
          messaging: 'full',
          shop_settings: 'view',
          members: 'none',
        }}
      />,
    );
    const rows = within(screen.getByRole('list', { name: 'Permissions' })).getAllByRole('listitem');
    expect(rows).toHaveLength(6);
    expect(rows[0]).toHaveTextContent(/^Listings.*Full Access$/);
    expect(rows[2]).toHaveTextContent(/^Orders.*View Only$/);
    expect(rows[5]).toHaveTextContent(/^Members.*No Access$/);
  });
});
