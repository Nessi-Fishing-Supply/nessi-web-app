import * as Yup from 'yup';
import { validateListingAttributes } from '@/features/listings/validations/attributes';

const pickupLocation = {
  locationCity: Yup.string()
    .trim()
    .max(60, 'City must be at most 60 characters')
    .required('Add the city buyers pick up in'),
  locationState: Yup.string().required('Choose the state buyers pick up in'),
};

export const photosSchema = Yup.object().shape({
  photoCount: Yup.number().min(2, 'At least 2 photos are required').required(),
});

export const categoryConditionSchema = Yup.object().shape({
  category: Yup.string().required('Category is required'),
  condition: Yup.string().required('Condition is required'),
});

export const detailsSchema = Yup.object().shape({
  title: Yup.string()
    .min(10, 'Title must be at least 10 characters')
    .max(80, 'Title must be at most 80 characters')
    .required('Title is required'),
  description: Yup.string()
    .min(20, 'Description must be at least 20 characters')
    .max(2000, 'Description must be at most 2000 characters')
    .required('Description is required'),
  // Gear attributes are optional, but what is filled in must match the category's schema — the
  // same check the API runs, so the seller hears about a bad value here rather than at publish.
  attributes: Yup.mixed().test('attributes', 'Check the item details', function (value) {
    const category = (this.parent as { category?: string | null }).category;
    if (!category) return true;
    const result = validateListingAttributes(category, value ?? {});
    return result.ok ? true : this.createError({ message: result.error });
  }),
});

export const pricingSchema = Yup.object().shape({
  priceCents: Yup.number()
    .min(100, 'Price must be at least $1.00')
    .max(999900, 'Price must be at most $9,999.00')
    .required('Price is required'),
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
  weightOz: Yup.number()
    .positive('Weight must be a positive number')
    .required('Weight is required'),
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
