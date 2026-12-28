/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import RoleSelect from '../index';
import { SYSTEM_ROLE_IDS } from '@/features/shops/constants/roles';
import type { ShopPermissions, ShopRole } from '@/features/shops/types/permissions';

const permissions: ShopPermissions = {
  listings: 'full',
  pricing: 'none',
  orders: 'none',
  messaging: 'none',
  shop_settings: 'none',
  members: 'none',
};

const role = (id: string, name: string, slug: string) =>
  ({ id, name, slug, permissions }) as unknown as ShopRole;

const roles = [
  role(SYSTEM_ROLE_IDS.OWNER, 'Owner', 'owner'),
  role(SYSTEM_ROLE_IDS.MANAGER, 'Manager', 'manager'),
  role(SYSTEM_ROLE_IDS.CONTRIBUTOR, 'Contributor', 'contributor'),
];

describe('RoleSelect', () => {
  afterEach(cleanup);

  it('offers every role but Owner, each with what it can do', () => {
    render(
      <RoleSelect
        name="role"
        label="Role"
        roles={roles}
        currentRoleId={SYSTEM_ROLE_IDS.MANAGER}
        onChange={vi.fn()}
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Role' });
    expect(group).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.queryByRole('radio', { name: 'Owner' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Manager' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Contributor' })).toHaveAccessibleDescription(
      /listings/i,
    );
  });

  it('reads a role that no longer exists as Contributor', () => {
    render(
      <RoleSelect
        name="role"
        label="Role"
        roles={roles}
        currentRoleId="a-deleted-role"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Contributor' })).toBeChecked();
  });

  it('reports the chosen role by its id', () => {
    const onChange = vi.fn();
    render(
      <RoleSelect
        name="role"
        label="Role"
        roles={roles}
        currentRoleId={SYSTEM_ROLE_IDS.CONTRIBUTOR}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Manager' }));
    expect(onChange).toHaveBeenCalledWith(SYSTEM_ROLE_IDS.MANAGER);
  });
});
