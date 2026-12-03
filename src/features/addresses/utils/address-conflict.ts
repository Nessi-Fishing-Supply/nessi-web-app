/**
 * Whether a new or edited address collides with one already saved. Two things collide: the same
 * name (the table has UNIQUE(user_id, label), which used to surface as a 500 and a "Try again in
 * a moment" toast that could never succeed), and the same street address saved twice.
 */

type AddressLike = {
  label?: string | null;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  zip: string;
};

export type AddressConflict = {
  /** The form field the message belongs beside. */
  field: 'label' | 'line1';
  message: string;
};

const norm = (value: string | null | undefined) =>
  (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

function sameStreetAddress(a: AddressLike, b: AddressLike): boolean {
  return (
    norm(a.line1) === norm(b.line1) &&
    norm(a.line2) === norm(b.line2) &&
    norm(a.city) === norm(b.city) &&
    norm(a.state) === norm(b.state) &&
    norm(a.zip).slice(0, 5) === norm(b.zip).slice(0, 5)
  );
}

export function findAddressConflict<T extends AddressLike & { id: string }>(
  saved: T[],
  candidate: AddressLike,
  /** The address being edited, which may keep its own name and street. */
  editingId?: string,
): AddressConflict | null {
  const others = saved.filter((a) => a.id !== editingId);

  const same = others.find((a) => sameStreetAddress(a, candidate));
  if (same) {
    return {
      field: 'line1',
      message: same.label
        ? `You already saved this address as “${same.label}”.`
        : `You already saved this address (${same.line1}).`,
    };
  }

  const label = norm(candidate.label);
  const named = label ? others.find((a) => norm(a.label) === label) : undefined;
  if (named) {
    return {
      field: 'label',
      message: `You already have an address named “${named.label}”. Choose another name.`,
    };
  }

  return null;
}
