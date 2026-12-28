import RadioButton from '@/components/controls/radio-button';
import { SYSTEM_ROLE_IDS } from '@/features/shops/constants/roles';
import type { ShopRole } from '@/features/shops/types/permissions';

interface RoleSelectProps {
  roles: ShopRole[];
  currentRoleId: string;
  onChange: (roleId: string) => void;
  disabled?: boolean;
  /** The group's name: "Role" in the invite dialog, "New role for Sam Whitehorse" when changing one. */
  label: string;
  /** Keep the name for assistive tech only, when the dialog's own sentence already asks. */
  hideLabel?: boolean;
  /** Unique per dialog: the radios' `name` and id prefix. */
  name: string;
}

/** One line per role saying what it can do, shown under its name. */
export const ROLE_SUMMARIES: Record<string, string> = {
  owner: 'Everything, including members, shop settings and deleting the shop.',
  manager:
    'Listings, offers, orders and messages. Sees shop settings but can’t change them or manage members.',
  contributor: 'Creates and manages the shop’s listings. Nothing else.',
};

/**
 * Choosing a member's role: one option card per assignable role, with what the role can do under
 * its name, so the choice does not depend on remembering the table further down the page. It was
 * a native `<select>` of bare role names. Owner is never offered: ownership moves by transfer.
 */
export default function RoleSelect({
  roles,
  currentRoleId,
  onChange,
  disabled = false,
  label,
  hideLabel = false,
  name,
}: RoleSelectProps) {
  const assignableRoles = roles.filter((role) => role.id !== SYSTEM_ROLE_IDS.OWNER);

  // A role id that matches no assignable role (a deleted custom role) reads as Contributor.
  const isKnownRole = assignableRoles.some((role) => role.id === currentRoleId);
  const value = isKnownRole ? currentRoleId : SYSTEM_ROLE_IDS.CONTRIBUTOR;

  return (
    <RadioButton
      name={name}
      label={label}
      hideLabel={hideLabel}
      variant="cards"
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={assignableRoles.map((role) => ({
        value: role.id,
        label: role.name,
        description: ROLE_SUMMARIES[role.slug],
      }))}
    />
  );
}
