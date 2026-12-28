'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { registerSchema } from '@/features/auth/validations/auth';
import { RegisterData } from '@/features/auth/types/auth';
import { useFormState } from '@/features/shared/hooks/use-form-state';
import Input from '@/components/controls/input';
import Button from '@/components/controls/button';
import Checkbox from '@/components/controls/checkbox';
import InlineBanner from '@/components/indicators/inline-banner';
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

  // A refused sign-up has to be impossible to miss. The button is the last thing in a dialog that
  // is taller than a phone, and the message is the first: without this, pressing Create account
  // with a taken email looked like nothing happened. Counted per failure, not keyed on the text,
  // so the same error twice in a row is brought back into view twice.
  const errorRef = useRef<HTMLDivElement>(null);
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (failures > 0) errorRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [failures]);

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
        onSuccess?.({ message: 'Account Created', email: data.email });
        return;
      }

      goTo('code');
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'DUPLICATE_EMAIL') {
        setError('DUPLICATE_EMAIL');
        // The email is the field to change, so it carries the message and takes focus.
        methods.setError(
          'email',
          { type: 'server', message: 'This email already has an account.' },
          { shouldFocus: true },
        );
      } else if (error instanceof Error) {
        setError(error.message);
      } else {
        setError('Couldn’t create your account. Try again.');
      }
      setFailures((n) => n + 1);
      if (onError) onError(error);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSuccess = () => {
    if (onSuccess) onSuccess({ message: 'Verification Successful', email: registeredEmail });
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
        {error && (
          <div ref={errorRef}>
            {error === 'DUPLICATE_EMAIL' ? (
              // Not announced here: the email field below is focused and speaks the same news.
              <InlineBanner
                variant="error"
                title="That email already has an account"
                description="Sign in instead, or use a different email."
                action={
                  onSwitchToLogin ? { label: 'Sign In', onClick: onSwitchToLogin } : undefined
                }
                announce="none"
              />
            ) : (
              <InlineBanner variant="error" title={error} />
            )}
          </div>
        )}

        <Grid columns={2}>
          <Input
            name="firstName"
            label="First Name"
            type="text"
            isRequired
            autoComplete="given-name"
          />
          <Input
            name="lastName"
            label="Last Name"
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
          Create Account
        </Button>
      </form>
    </FormProvider>
  );
};

export default RegisterForm;
