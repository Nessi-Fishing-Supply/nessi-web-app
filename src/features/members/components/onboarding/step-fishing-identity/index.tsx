'use client';

import React, { useState } from 'react';

import Button from '@/components/controls/button';
import PillSelector from '@/components/controls/pill-selector';
import Select from '@/components/controls/select';
import useOnboardingStore from '@/features/members/stores/onboarding-store';
import { SPECIES_OPTIONS, TECHNIQUE_OPTIONS, US_STATES } from '@/features/members/types/onboarding';
import StepShell from '@/features/members/components/onboarding/step-shell';

import styles from './step-fishing-identity.module.scss';

export default function StepFishingIdentity() {
  const fishingData = useOnboardingStore.use.fishingData();
  const setFishingData = useOnboardingStore.use.setFishingData();
  const nextStep = useOnboardingStore.use.nextStep();
  const prevStep = useOnboardingStore.use.prevStep();

  const [primarySpecies, setPrimarySpecies] = useState<string[]>(fishingData.primarySpecies);
  const [primaryTechnique, setPrimaryTechnique] = useState<string[]>(fishingData.primaryTechnique);
  const [homeState, setHomeState] = useState<string>(fishingData.homeState);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFishingData({ primarySpecies, primaryTechnique, homeState });
    nextStep();
  };

  return (
    <StepShell
      title="What’s your style?"
      subtitle="It shows on your profile, so other anglers know what you fish. All optional."
      onBack={prevStep}
      onSubmit={handleSubmit}
      footer={
        <Button type="submit" fullWidth>
          Next
        </Button>
      }
    >
      <div className={styles.section}>
        <p className={styles.sectionLabel}>What do you fish for?</p>
        <PillSelector
          layout="wrap"
          options={SPECIES_OPTIONS}
          selected={primarySpecies}
          onChange={setPrimarySpecies}
          label="Species You Fish For"
        />
      </div>

      <div className={styles.section}>
        <p className={styles.sectionLabel}>How do you fish?</p>
        <PillSelector
          layout="wrap"
          options={TECHNIQUE_OPTIONS}
          selected={primaryTechnique}
          onChange={setPrimaryTechnique}
          label="Fishing Techniques You Use"
        />
      </div>

      <div className={styles.state}>
        <Select
          name="homeState"
          label="Home State"
          options={[...US_STATES]}
          placeholder="Select a State"
          value={homeState}
          onChange={(e) => setHomeState(e.target.value)}
          autoComplete="address-level1"
        />
      </div>
    </StepShell>
  );
}
