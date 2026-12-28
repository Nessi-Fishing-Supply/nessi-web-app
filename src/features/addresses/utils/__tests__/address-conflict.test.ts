import { describe, expect, it } from 'vitest';
import { findAddressConflict } from '../address-conflict';

const saved = [
  {
    id: 'a1',
    label: 'Work',
    line1: '9 Main St',
    line2: null,
    city: 'Lyons',
    state: 'CO',
    zip: '80540',
  },
  {
    id: 'a2',
    label: null,
    line1: '1200 Pearl St',
    line2: 'Apt 4',
    city: 'Boulder',
    state: 'CO',
    zip: '80302',
  },
];

const form = (over: Partial<(typeof saved)[number]> = {}) => ({
  label: null,
  line1: '55 Spruce St',
  line2: null,
  city: 'Lyons',
  state: 'CO',
  zip: '80540',
  ...over,
});

describe('findAddressConflict', () => {
  it('finds nothing for a new address with a new name', () => {
    expect(findAddressConflict(saved, form({ label: 'Cabin' }))).toBeNull();
  });

  it('names the saved address when the same street address is added again', () => {
    const conflict = findAddressConflict(
      saved,
      form({ line1: ' 9 main st ', city: 'LYONS', label: 'Office' }),
    );
    expect(conflict).toEqual({
      field: 'line1',
      message: 'You already saved this address as “Work”.',
    });
  });

  it('describes an unnamed duplicate by its street', () => {
    const conflict = findAddressConflict(
      saved,
      form({ line1: '1200 Pearl St', line2: 'apt 4', city: 'Boulder', zip: '80302' }),
    );
    expect(conflict?.message).toBe('You already saved this address (1200 Pearl St).');
  });

  it('treats a different apartment as a different address', () => {
    expect(
      findAddressConflict(
        saved,
        form({ line1: '1200 Pearl St', line2: 'Apt 5', city: 'Boulder', zip: '80302' }),
      ),
    ).toBeNull();
  });

  it('refuses a name another saved address already uses, ignoring case', () => {
    expect(findAddressConflict(saved, form({ label: 'work' }))).toEqual({
      field: 'label',
      message: 'You already have an address named “Work”. Choose another name.',
    });
  });

  it('lets an address keep its own name and street when it is edited', () => {
    expect(
      findAddressConflict(saved, form({ label: 'Work', line1: '9 Main St' }), 'a1'),
    ).toBeNull();
  });
});
