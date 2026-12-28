import * as Yup from 'yup';

const passwordSchema = Yup.string()
  .min(8, 'Password must be at least 8 characters')
  .matches(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .matches(/[a-z]/, 'Password must contain at least one lowercase letter')
  .matches(/\d/, 'Password must contain at least one number')
  .required('Password is required');

// Form validation schemas for authentication
export const loginSchema = Yup.object().shape({
  email: Yup.string().email('Invalid email').required('Email is required'),
  password: Yup.string().required('Password is required'),
});

export const registerSchema = Yup.object().shape({
  firstName: Yup.string().trim().required('Enter your first name'),
  lastName: Yup.string().trim().required('Enter your last name'),
  email: Yup.string()
    .trim()
    .email('Enter a valid email address')
    .required('Enter your email address'),
  password: passwordSchema,
  terms: Yup.boolean()
    .oneOf([true], 'Agree to the terms to create an account')
    .required('Agree to the terms to create an account'),
});

export const changeEmailSchema = Yup.object().shape({
  email: Yup.string().email('Invalid email').required('Email is required'),
});

export const resetPasswordSchema = Yup.object().shape({
  password: passwordSchema,
  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password')], 'Passwords must match')
    .required(),
});
