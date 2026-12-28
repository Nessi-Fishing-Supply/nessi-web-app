'use client';

import React, { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import useOnboardingStore from '@/features/members/stores/onboarding-store';
import Stepper from '@/components/layout/stepper';
import StepDisplayName from '@/features/members/components/onboarding/step-display-name';
import StepIntent from '@/features/members/components/onboarding/step-intent';
import StepFishingIdentity from '@/features/members/components/onboarding/step-fishing-identity';
import StepSellerType from '@/features/members/components/onboarding/step-seller-type';
import StepBio from '@/features/members/components/onboarding/step-bio';
import styles from './onboarding-wizard.module.scss';
import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';

function computeVisualStep(currentStep: number, isBuyer: boolean): number {
  if (isBuyer) {
    // Buyer path: internal 1,2,3,5 → visual 1,2,3,4
    if (currentStep <= 3) return currentStep;
    if (currentStep === 5) return 4;
  }
  return currentStep;
}

export default function OnboardingWizard() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const currentStep = useOnboardingStore.use.currentStep();
  const intentData = useOnboardingStore.use.intentData();
  const totalSteps = useOnboardingStore.use.totalSteps();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/');
    }
  }, [isLoading, isAuthenticated, router]);

  // Next and Back replace the step, and the button that had focus goes with it: focus fell to the
  // page, so a keyboard or screen reader user started again from the top bar. It lands on the new
  // step's heading instead (the step's question). Not on arrival: only when the step changes.
  const stepContentRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef(currentStep);
  useEffect(() => {
    if (shownStep.current === currentStep) return;
    shownStep.current = currentStep;
    stepContentRef.current?.querySelector<HTMLElement>('h1')?.focus();
  }, [currentStep]);

  if (isLoading) {
    return (
      <SkeletonGroup label="Loading" className={styles.loading}>
        <SkeletonText width="50%" size="lg" />
        <Skeleton height="dimension-sm" radius="lg" />
      </SkeletonGroup>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const isBuyer = intentData.intent === 'buyer';
  const visualStep = computeVisualStep(currentStep, isBuyer);

  // Onboarding is numbers-only at every width — the step names are the headings on each screen.
  const stepperSteps = Array.from({ length: totalSteps }, () => ({}));

  return (
    <div className={styles.wizard}>
      <div className={styles.progressWrapper}>
        <Stepper steps={stepperSteps} current={visualStep} ariaLabel="Onboarding Progress" />
      </div>
      <div key={currentStep} ref={stepContentRef} className={styles.stepContent}>
        {currentStep === 1 && <StepDisplayName />}
        {currentStep === 2 && <StepIntent />}
        {currentStep === 3 && <StepFishingIdentity />}
        {currentStep === 4 && !isBuyer && <StepSellerType />}
        {currentStep === 5 && <StepBio />}
      </div>
    </div>
  );
}
