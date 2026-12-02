import { describe, it, expect } from 'vitest';
import { addressSchema } from '@/features/addresses/validations/address';

const base = {
  recipient_name: 'Dana Whitfield',
  line1: '12 Harbor Rd',
  city: 'Mobile',
  state: 'AL',
  zip: '36602',
};

const validate = (input: object) =>
  addressSchema.validate(input, { abortEarly: false, stripUnknown: true });

describe('addressSchema', () => {
  it('needs no label: a blank one is saved as none', async () => {
    expect((await validate(base)).label ?? null).toBeNull();
    expect((await validate({ ...base, label: '   ' })).label).toBeNull();
    expect((await validate({ ...base, label: ' Cabin ' })).label).toBe('Cabin');
  });

  it('requires who the parcel is for', async () => {
    await expect(validate({ ...base, recipient_name: '  ' })).rejects.toThrow(
      "Enter the recipient's name",
    );
  });

  it('takes an optional phone, saved as none when blank', async () => {
    expect((await validate({ ...base, phone: '' })).phone).toBeNull();
    expect((await validate({ ...base, phone: ' (251) 555-0134 ' })).phone).toBe('(251) 555-0134');
  });

  it('refuses a phone that is not a phone number', async () => {
    await expect(validate({ ...base, phone: 'call me' })).rejects.toThrow(
      'Enter a phone number, or leave it blank',
    );
    await expect(validate({ ...base, phone: '12' })).rejects.toThrow(
      'Enter a phone number, or leave it blank',
    );
  });

  it('drops fields the form does not own', async () => {
    const out = (await validate({ ...base, user_id: 'someone-else' })) as Record<string, unknown>;
    expect(out.user_id).toBeUndefined();
  });
});
