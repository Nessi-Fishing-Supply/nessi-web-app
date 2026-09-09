import type { Metadata } from 'next';
import OnboardingWizard from '@/features/members/components/onboarding/onboarding-wizard';
import styles from './onboarding.module.scss';

export const metadata: Metadata = {
  title: 'Set up your profile',
};

export default function OnboardingPage() {
  return (
    <div className={styles.page}>
      <OnboardingWizard />
    </div>
  );
}
