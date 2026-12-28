import * as Yup from 'yup';
import type { ValidationError } from 'yup';
import { validateListingAttributes } from '@/features/listings/validations/attributes';
import { LISTING_TEXT_FIELDS } from '@/features/listings/constants/moderated-fields';
// From the file, not the module's index: that one also loads the server-only flag log.
import { refusalFor } from '@/libs/moderation/refusal';

/** Price bounds, in cents. */
export const MIN_PRICE_CENTS = 100;
export const MAX_PRICE_CENTS = 999900;

/**
 * Why a price cannot be used, or null. One wording for the field's live check, the step's error
 * summary and the server: an empty price said "between $1.00 and $9,999.00" in the summary while
 * the field said "Price is required".
 */
export function priceProblem(cents: number | null | undefined): string | null {
  if (cents === null || cents === undefined || !Number.isFinite(cents) || cents <= 0) {
    return 'Price is required';
  }
  if (cents < MIN_PRICE_CENTS) return 'Price must be at least $1.00';
  if (cents > MAX_PRICE_CENTS) return 'Price must be at most $9,999.00';
  return null;
}

/** Language Nessi refuses, said on the field itself. The API asks the same question on save. */
function cleanLanguage(this: Yup.TestContext, value: unknown, label: string) {
  const refusal = refusalFor(value, label, 'listing');
  return refusal ? this.createError({ message: refusal }) : true;
}

const pickupLocation = {
  locationCity: Yup.string()
    .trim()
    .max(60, 'City must be at most 60 characters')
    .required('Add the city buyers pick up in')
    .test('language', function (value) {
      return cleanLanguage.call(this, value, LISTING_TEXT_FIELDS.location_city);
    }),
  locationState: Yup.string().required('Choose the state buyers pick up in'),
};

export const photosSchema = Yup.object().shape({
  photoCount: Yup.number().min(2, 'Add at least 2 photos').required('Add at least 2 photos'),
});

export const categoryConditionSchema = Yup.object().shape({
  category: Yup.string().required('Choose a category'),
  condition: Yup.string().required('Choose a condition'),
});

export const detailsSchema = Yup.object().shape({
  // No minimum length: a short title can be a good one ("Sage X 590-4"), and a long one can say
  // nothing. A title that will be hard to find gets advice in the Details step instead
  // (`utils/title-advice.ts`), which never blocks.
  title: Yup.string()
    .trim()
    .max(80, 'Title must be at most 80 characters')
    .required('Title is required')
    .test('language', function (value) {
      return cleanLanguage.call(this, value, LISTING_TEXT_FIELDS.title);
    }),
  description: Yup.string()
    .min(20, 'Description must be at least 20 characters')
    .max(2000, 'Description must be at most 2000 characters')
    .required('Description is required')
    .test('language', function (value) {
      return cleanLanguage.call(this, value, LISTING_TEXT_FIELDS.description);
    }),
  // Gear attributes are optional, but what is filled in must match the category's schema — the
  // same check the API runs, so the seller hears about a bad value here rather than at publish.
  attributes: Yup.mixed().test('attributes', 'Check the item details', function (value) {
    const category = (this.parent as { category?: string | null }).category;
    if (!category) return true;
    const result = validateListingAttributes(category, value ?? {});
    if (!result.ok) return this.createError({ message: result.error });
    return cleanLanguage.call(this, value, LISTING_TEXT_FIELDS.attributes);
  }),
});

export const pricingSchema = Yup.object().shape({
  priceCents: Yup.number()
    .transform((value) => (Number.isFinite(value) ? value : undefined))
    .test('price', 'Price is required', function (value) {
      const problem = priceProblem(value);
      return problem ? this.createError({ message: problem }) : true;
    }),
  shippingPreference: Yup.string()
    .oneOf(['ship', 'local_pickup'], 'Shipping preference must be ship or local pickup')
    .required('Shipping preference is required'),
  locationCity: Yup.string().when('shippingPreference', {
    is: 'local_pickup',
    then: () => pickupLocation.locationCity,
  }),
  locationState: Yup.string().when('shippingPreference', {
    is: 'local_pickup',
    then: () => pickupLocation.locationState,
  }),
});

export const shippingSchema = Yup.object().shape({
  weightOz: Yup.number().positive('Add the package weight').required('Weight is required'),
  shippingPaidBy: Yup.string()
    .oneOf(['buyer', 'seller'], 'Shipping must be paid by buyer or seller')
    .required('Shipping paid by is required'),
  // Buyer pays: checkout charges this flat rate, and refuses the listing without one.
  shippingPriceCents: Yup.number().when('shippingPaidBy', {
    is: 'buyer',
    then: (schema) =>
      schema
        .min(1, 'Add what the buyer pays for shipping')
        .max(99900, 'Shipping must be at most $999.00')
        .required('Add what the buyer pays for shipping'),
  }),
  localPickup: Yup.boolean(),
  locationCity: Yup.string().when('localPickup', {
    is: true,
    then: () => pickupLocation.locationCity,
  }),
  locationState: Yup.string().when('localPickup', {
    is: true,
    then: () => pickupLocation.locationState,
  }),
});

export const STEP_SCHEMAS = [
  photosSchema,
  categoryConditionSchema,
  detailsSchema,
  pricingSchema,
  shippingSchema,
];

/** The listing as the wizards hold it: what every step schema reads. */
export interface WizardListingData {
  photoCount: number;
  category: string | null;
  condition: string | null;
  title: string;
  description: string;
  priceCents: number;
  shippingPreference: 'ship' | 'local_pickup';
  shippingPaidBy: 'buyer' | 'seller' | null;
  weightOz: number;
  shippingPriceCents: number;
  localPickup: boolean;
  locationCity: string;
  locationState: string;
  attributes: Record<string, unknown>;
}

/** The first step with a problem, its number (1-based) and each field's message. */
export interface ListingProblem {
  step: number;
  errors: Record<string, string>;
}

/** Field → first message, from a Yup error with `abortEarly: false`. */
export function collectErrors(err: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  const validationError = err as ValidationError;
  for (const e of validationError.inner ?? []) {
    if (e.path && !errors[e.path]) errors[e.path] = e.message;
  }
  if (Object.keys(errors).length === 0 && validationError.path) {
    errors[validationError.path] = validationError.message;
  }
  return errors;
}

/** One step's problems, or null. The Shipping step does not apply to a pickup-only listing. */
export function stepProblem(step: number, data: WizardListingData): ListingProblem | null {
  const schema = STEP_SCHEMAS[step - 1];
  if (!schema) return null;
  if (step === 5 && data.shippingPreference === 'local_pickup') return null;
  try {
    schema.validateSync(data, { abortEarly: false });
    return null;
  } catch (err) {
    return { step, errors: collectErrors(err) };
  }
}

/**
 * The one check a listing must pass to be live, run by the create wizard (Publish), the edit
 * wizard (Save) and the API (`PUT /api/listings/[id]` on an active listing, `PATCH .../status` to
 * active), so none of them can let through what another refuses. Returns the first failing step.
 */
export function findListingProblem(data: WizardListingData): ListingProblem | null {
  for (let step = 1; step <= STEP_SCHEMAS.length; step++) {
    const problem = stepProblem(step, data);
    if (problem) return problem;
  }
  return null;
}

/**
 * The Details fields holding refused language, by field. For saving a draft, which may be
 * incomplete but is never stored with a word Nessi refuses.
 */
export function refusedDetails(
  data: Pick<WizardListingData, 'title' | 'description' | 'attributes'>,
): Record<string, string> | null {
  const errors: Record<string, string> = {};
  for (const field of ['title', 'description', 'attributes'] as const) {
    const refusal = refusalFor(data[field], LISTING_TEXT_FIELDS[field], 'listing');
    if (refusal) errors[field] = refusal;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

/** A stored listing row in the wizards' shape, for the server's copy of the same check. */
export function listingRowToWizardData(row: {
  category: string | null;
  condition: string | null;
  title: string | null;
  description: string | null;
  price_cents: number | null;
  shipping_paid_by: string | null;
  weight_oz: number | null;
  shipping_price_cents: number | null;
  local_pickup: boolean | null;
  location_city: string | null;
  location_state: string | null;
  attributes: unknown;
  photoCount: number;
}): WizardListingData {
  const paidBy =
    row.shipping_paid_by === 'buyer' || row.shipping_paid_by === 'seller'
      ? row.shipping_paid_by
      : null;
  // Same reading as the wizards: no payer and pickup offered is pickup only.
  const pickupOnly = paidBy === null && row.local_pickup === true;
  return {
    photoCount: row.photoCount,
    category: row.category,
    condition: row.condition,
    title: row.title ?? '',
    description: row.description ?? '',
    priceCents: row.price_cents ?? 0,
    shippingPreference: pickupOnly ? 'local_pickup' : 'ship',
    shippingPaidBy: paidBy,
    weightOz: row.weight_oz ?? 0,
    shippingPriceCents: row.shipping_price_cents ?? 0,
    localPickup: row.local_pickup === true && paidBy !== null,
    locationCity: row.location_city ?? '',
    locationState: row.location_state ?? '',
    attributes: (row.attributes ?? {}) as Record<string, unknown>,
  };
}

/** Every field's problem across all steps that apply, with the step it lives on. */
function allListingProblems(
  data: WizardListingData,
): Map<string, { step: number; message: string }> {
  const found = new Map<string, { step: number; message: string }>();
  for (let step = 1; step <= STEP_SCHEMAS.length; step++) {
    const problem = stepProblem(step, data);
    for (const [field, message] of Object.entries(problem?.errors ?? {})) {
      if (!found.has(field)) found.set(field, { step, message });
    }
  }
  return found;
}

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The same check for an edit of a live listing: a problem counts when this edit caused it (the
 * field was fine before) or touched it (the field changed and is still wrong). A gap the listing
 * already had in a field the edit leaves alone does not block a price change. Used by the edit
 * wizard and by `PUT /api/listings/[id]`, so both refuse exactly the same writes.
 */
export function findChangedListingProblem(
  before: WizardListingData,
  after: WizardListingData,
): ListingProblem | null {
  const was = allListingProblems(before);
  const now = allListingProblems(after);
  let first: ListingProblem | null = null;
  for (const [field, { step, message }] of now) {
    const changed = !sameValue(
      (before as unknown as Record<string, unknown>)[field],
      (after as unknown as Record<string, unknown>)[field],
    );
    if (was.has(field) && !changed) continue;
    if (!first || step < first.step) first = { step, errors: { [field]: message } };
    else if (step === first.step) first.errors[field] = message;
  }
  return first;
}
