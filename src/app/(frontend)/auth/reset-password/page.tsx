'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as Yup from 'yup';
import { useRouter } from 'next/navigation';
import Input from '@/components/controls/input';
import Button from '@/components/controls/button';
import { sendResetCode, resetPassword } from '@/features/auth/services/auth';
import { resetPasswordSchema } from '@/features/auth/validations/auth';
import { useFormState } from '@/features/shared/hooks/use-form-state';
import { useToast } from '@/components/indicators/toast/context';
import OtpInput from '@/features/auth/components/otp-input';
import PasswordChecklist from '@/features/auth/components/password-checklist';
import { useAuth } from '@/features/auth/context';
import styles from './reset-password.module.scss';

type Step = 'email' | 'otp' | 'password';

const emailSchema = Yup.object().shape({
  email: Yup.string().email('Invalid email').required('Email is required'),
});

type EmailFormData = { email: string };
type PasswordFormData = { password: string; confirmPassword: string };

function EmailStep({ onSuccess }: { onSuccess: (email: string) => void }) {
  const { isLoading, error, setLoading, setError } = useFormState();

  const methods = useForm<EmailFormData>({
    resolver: yupResolver(emailSchema),
    mode: 'onBlur',
  });

  const handleSubmit = async (data: EmailFormData) => {
    setLoading(true);
    try {
      await sendResetCode({ email: data.email });
      setError(null);
      onSuccess(data.email);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Check your connection and try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormProvider {...methods}>
      <h1>Reset Your Password</h1>
      <p>Enter the email you signed up with and we&apos;ll send you a code.</p>
      <form onSubmit={methods.handleSubmit(handleSubmit)} className="authForm" noValidate>
        {error && (
          <div className="errorMessage" role="alert">
            {error}
          </div>
        )}
        <Input name="email" label="Email" type="email" isRequired autoComplete="email" />
        <Button type="submit" fullWidth loading={isLoading}>
          Send Reset Code
        </Button>
      </form>
    </FormProvider>
  );
}

function PasswordStep({ onSuccess }: { onSuccess: () => void }) {
  const { isLoading, error, setLoading, setError } = useFormState();

  const methods = useForm<PasswordFormData>({
    resolver: yupResolver(resetPasswordSchema),
    mode: 'onBlur',
  });

  const handleSubmit = async (data: PasswordFormData) => {
    setLoading(true);
    try {
      await resetPassword({ newPassword: data.password, confirmNewPassword: data.confirmPassword });
      setError(null);
      onSuccess();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Check your connection and try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormProvider {...methods}>
      <h1>Set a New Password</h1>
      <p>Choose a strong password for your account.</p>
      <form onSubmit={methods.handleSubmit(handleSubmit)} className="authForm" noValidate>
        {error && (
          <div className="errorMessage" role="alert">
            {error}
          </div>
        )}
        <Input
          name="password"
          label="New Password"
          type="password"
          isRequired
          autoComplete="new-password"
        />
        <PasswordChecklist name="password" id="reset-password-rules" />
        <Input
          name="confirmPassword"
          label="Confirm Password"
          type="password"
          isRequired
          autoComplete="new-password"
        />
        <Button type="submit" fullWidth loading={isLoading}>
          Update Password
        </Button>
      </form>
    </FormProvider>
  );
}

const noSubscribe = () => () => {};
const linkStepSnapshot = () =>
  new URLSearchParams(window.location.search).get('step') === 'password';
const linkStepServerSnapshot = () => false;

export default function ResetPassword() {
  const [chosenStep, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const { showToast } = useToast();
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  // The link in the reset email lands on /api/auth/callback, which verifies it, signs the member
  // in and sends them here with ?step=password: they skip straight to choosing a new password.
  const arrivedByLink = useSyncExternalStore(noSubscribe, linkStepSnapshot, linkStepServerSnapshot);
  const step: Step =
    chosenStep === 'email' && arrivedByLink && isAuthenticated ? 'password' : chosenStep;

  return (
    <div className={styles.container}>
      <section className={styles.form}>
        {step === 'email' && (
          <EmailStep
            onSuccess={(submittedEmail) => {
              setEmail(submittedEmail);
              setStep('otp');
            }}
          />
        )}
        {step === 'otp' && (
          <>
            <h1>Check Your Email</h1>
            <OtpInput
              email={email}
              mentionLink
              type="recovery"
              onSuccess={() => setStep('password')}
              onResend={async () => {
                await sendResetCode({ email });
              }}
            />
          </>
        )}
        {step === 'password' && (
          <PasswordStep
            onSuccess={() => {
              showToast({
                type: 'success',
                message: 'Password Updated',
                description: 'You are signed in with your new password.',
              });
              router.push('/');
            }}
          />
        )}
      </section>
    </div>
  );
}
