'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { registerSchema } from '@/features/auth/validations/auth';
import { RegisterData } from '@/features/auth/types/auth';
import { useFormState } from '@/features/shared/hooks/use-form-state';
import Input from '@/components/controls/input';
import Button from '@/components/controls/button';
import Checkbox from '@/components/controls/checkbox';
import { register as registerUser, login, resendVerification } from '@/features/auth/services/auth';
import Grid from '@/components/layout/grid';
import { AuthFormProps, RegisterFormData, AuthFormResponse } from '@/features/auth/types/forms';
import OtpInput from '@/features/auth/components/otp-input';
import PasswordChecklist from '@/features/auth/components/password-checklist';
import styles from './registration-form.module.scss';

export type RegisterStep = 'form' | 'code';

interface RegisterFormProps extends AuthFormProps<RegisterFormData, AuthFormResponse> {
  onSwitchToLogin?: () => void;
  inviteToken?: string;
  onInviteAccepted?: (data: { shopName: string }) => void;
  /** Tells the dialog which step shows, so its title can say "Check your email" on the code. */
  onStepChange?: (step: RegisterStep) => void;
}

const RegisterForm: React.FC<RegisterFormProps> = ({
  onSuccess,
  onError,
  onSwitchToLogin,
  inviteToken,
  onInviteAccepted,
  onStepChange,
}) => {
  const [step, setStep] = useState<RegisterStep>('form');
  const [registeredEmail, setRegisteredEmail] = useState('');
  const { isLoading, error, setLoading, setError } = useFormState();

  const methods = useForm<RegisterData>({
    resolver: yupResolver(registerSchema),
    mode: 'onBlur',
  });

  // A fresh form is always on the first step; tell the dialog, which outlives this component.
  useEffect(() => {
    onStepChange?.('form');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goTo = (next: RegisterStep) => {
    setStep(next);
    onStepChange?.(next);
  };

  const handleSubmit = async (data: RegisterFormData) => {
    setLoading(true);
    try {
      const result = await registerUser(data);
      setRegisteredEmail(data.email);

      if (result?.needsVerification === false) {
        // The project confirms accounts automatically: there is no code to wait for.
        await login({ email: data.email, password: data.password });
        onSuccess?.({ message: 'Account created', email: data.email });
        return;
      }

      goTo('code');
    } catch (error: unknown) {
      if (error instanceof Error) {
        setError(error.message === 'DUPLICATE_EMAIL' ? 'DUPLICATE_EMAIL' : error.message);
      } else {
        setError('Couldn’t create your account. Try again.');
      }
      if (onError) onError(error);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSuccess = () => {
    if (onSuccess) onSuccess({ message: 'Verification successful', email: registeredEmail });
  };

  const handleResend = async () => {
    await resendVerification({ email: registeredEmail });
  };

  if (step === 'code') {
    return (
      <OtpInput
        email={registeredEmail}
        type="signup"
        onSuccess={handleOtpSuccess}
        onResend={handleResend}
        inviteToken={inviteToken}
        onInviteAccepted={onInviteAccepted}
      />
    );
  }

  return (
    <FormProvider {...methods}>
      {/* noValidate: the browser's "Fill out this field" bubble would pre-empt the
          inline messages below, which say what to do in the app's voice. */}
      <form onSubmit={methods.handleSubmit(handleSubmit)} className="authForm" noValidate>
        {error === 'DUPLICATE_EMAIL' ? (
          <div role="alert" className="errorMessage">
            An account with that email already exists.{' '}
            <button type="button" className={styles.signInLink} onClick={onSwitchToLogin}>
              Sign in
            </button>{' '}
            instead?
          </div>
        ) : (
          error && (
            <div role="alert" className="errorMessage">
              {error}
            </div>
          )
        )}

        <Grid columns={2}>
          <Input
            name="firstName"
            label="First name"
            type="text"
            isRequired
            autoComplete="given-name"
          />
          <Input
            name="lastName"
            label="Last name"
            type="text"
            isRequired
            autoComplete="family-name"
          />
        </Grid>
        <Input name="email" label="Email" type="email" isRequired autoComplete="email" />
        <Input
          name="password"
          label="Password"
          type="password"
          isRequired
          autoComplete="new-password"
        />
        <PasswordChecklist name="password" id="register-password-rules" />
        <Checkbox
          name="terms"
          isRequired
          label={
            <>
              I agree to the{' '}
              <Link href="/terms" target="_blank" rel="noopener" className={styles.termsLink}>
                terms of service<span className="sr-only"> (opens in a new tab)</span>
              </Link>{' '}
              and have read the{' '}
              <Link href="/privacy" target="_blank" rel="noopener" className={styles.termsLink}>
                privacy notice<span className="sr-only"> (opens in a new tab)</span>
              </Link>
            </>
          }
        />
        <Button type="submit" fullWidth loading={isLoading}>
          Create account
        </Button>
      </form>
    </FormProvider>
  );
};

export default RegisterForm;
