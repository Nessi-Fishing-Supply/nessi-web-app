'use client';

import React from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useRouter } from 'next/navigation';
import { loginSchema } from '@/features/auth/validations/auth';
import { LoginData } from '@/features/auth/types/auth';
import { useFormState } from '@/features/shared/hooks/use-form-state';
import Input from '@/components/controls/input';
import Button from '@/components/controls/button';
import InlineBanner from '@/components/indicators/inline-banner';
import { login } from '@/features/auth/services/auth';
import { AuthFormProps, LoginFormData } from '@/features/auth/types/forms';
import styles from './login-form.module.scss';

interface LoginFormProps extends AuthFormProps<LoginFormData> {
  onClose?: () => void;
}

const LoginForm: React.FC<LoginFormProps> = ({ onSuccess, onError, onClose }) => {
  const { isLoading, error, setLoading, setError, success, setSuccess } = useFormState();
  const router = useRouter();

  const methods = useForm<LoginData>({
    resolver: yupResolver(loginSchema),
    mode: 'onBlur',
  });

  const isUnverifiedError = error?.includes('Email not confirmed');

  const handleSubmit = async (data: LoginData) => {
    setLoading(true);
    try {
      await login({
        email: data.email,
        password: data.password,
      });

      setError(null);
      onSuccess?.call(null, data);
    } catch (error) {
      const err = error as Error;
      setError(err.message || 'Sign in failed. Try again.');
      onError?.call(null, err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = () => {
    onClose?.();
    router.push('/auth/reset-password');
  };

  return (
    <FormProvider {...methods}>
      {/* noValidate: errors come from the schema through Input's inline, described, aria-invalid
          message, like every other form, not the browser's bubble that vanishes on blur (A-M13). */}
      <form onSubmit={methods.handleSubmit(handleSubmit)} className="authForm" noValidate>
        {error && !isUnverifiedError && <InlineBanner variant="error" title={error} />}
        {success && <InlineBanner variant="success" title={success} />}

        {isUnverifiedError && (
          <InlineBanner
            variant="error"
            className={styles.unverified}
            title="Your email hasn't been verified yet."
            action={{
              label: 'Resend Verification Code',
              onClick: async () => {
                const email = methods.getValues('email');
                if (!email) return;
                try {
                  const { resendVerification } = await import('@/features/auth/services/auth');
                  await resendVerification({ email });
                  setSuccess('Verification code sent. Check your email.');
                } catch {
                  setError('Couldn’t resend. Try again.');
                }
              },
            }}
          />
        )}

        <Input name="email" label="Email" type="email" isRequired autoComplete="email" />
        <Input
          name="password"
          label="Password"
          type="password"
          isRequired
          autoComplete="current-password"
        />
        <Button type="submit" fullWidth marginBottom loading={isLoading}>
          Sign In
        </Button>
        <button type="button" onClick={handleResetPassword} className={styles.forgotLink}>
          Reset Your Password
        </button>
      </form>
    </FormProvider>
  );
};

export default LoginForm;
