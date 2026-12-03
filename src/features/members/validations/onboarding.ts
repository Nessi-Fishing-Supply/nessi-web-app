import * as Yup from 'yup';

export const intentSchema = Yup.object().shape({
  intent: Yup.string()
    .oneOf(['buyer', 'seller'], 'Choose how you plan to use Nessi')
    .required('Choose how you plan to use Nessi'),
});

export const fishingSchema = Yup.object().shape({
  primarySpecies: Yup.array().of(Yup.string()).optional().default([]),
  primaryTechnique: Yup.array().of(Yup.string()).optional().default([]),
  homeState: Yup.string().optional().default(''),
});

export const sellerTypeSchema = Yup.object().shape({
  sellerType: Yup.string()
    .oneOf(['free', 'shop'], 'Choose how you want to sell')
    .required('Choose how you want to sell'),
});

export const bioSchema = Yup.object().shape({
  bio: Yup.string().max(280, 'Bio must be at most 280 characters').optional().default(''),
});
