import * as Yup from 'yup';

import { US_STATES } from '@/features/listings/config/us-states';

const stateValues = US_STATES.map((s) => s.value);

/** Trimmed, and blank becomes null — for the optional fields. */
const blankToNull = (value: unknown) =>
  typeof value === 'string' ? value.trim() || null : (value ?? null);

/** 7–15 digits, with the usual separators: (251) 555-0134, +1 251 555 0134, 251.555.0134. */
const PHONE = /^\+?[\d\s().-]+$/;
const phoneDigits = (value: string) => value.replace(/\D/g, '').length;

export const addressSchema = Yup.object().shape({
  // Optional: most members have one address and should not have to name it.
  label: Yup.string()
    .transform((_, original) => blankToNull(original))
    .max(50, 'Keep the label under 50 characters')
    .nullable()
    .optional(),
  recipient_name: Yup.string()
    .trim()
    .max(100, 'Keep the name under 100 characters')
    .required("Enter the recipient's name"),
  phone: Yup.string()
    .transform((_, original) => blankToNull(original))
    .nullable()
    .optional()
    .test(
      'phone',
      'Enter a phone number, or leave it blank',
      (value) =>
        value == null || (PHONE.test(value) && phoneDigits(value) >= 7 && phoneDigits(value) <= 15),
    ),
  line1: Yup.string()
    .trim()
    .max(100, 'Keep the street address under 100 characters')
    .required('Enter the street address'),
  line2: Yup.string().trim().max(100, 'Keep this line under 100 characters').nullable().optional(),
  city: Yup.string().trim().max(50, 'Keep the city under 50 characters').required('Enter the city'),
  state: Yup.string().oneOf(stateValues, 'Choose a state').required('Choose a state'),
  zip: Yup.string()
    .trim()
    .matches(/^\d{5}(-\d{4})?$/, 'Enter a 5-digit ZIP')
    .required('Enter the ZIP'),
  is_default: Yup.boolean().optional().default(false),
});
