'use client';

import PillSelector from '@/components/controls/pill-selector';
import { useToast } from '@/components/indicators/toast/context';
import SettingsSection from '@/components/layout/settings-section';
import Select from '@/components/controls/select';
import InlineEdit from '@/components/controls/inline-edit';
import { useAutosaveField } from '@/features/members/hooks/use-autosave-field';
import { useUpdateMember } from '@/features/members/hooks/use-member';
import type { Member } from '@/features/members/types/member';
import { SPECIES_OPTIONS, TECHNIQUE_OPTIONS, US_STATES } from '@/features/members/types/onboarding';

import styles from './fishing-identity.module.scss';

interface FishingIdentityProps {
  member: Member;
  userId: string;
}

export default function FishingIdentity({ member, userId }: FishingIdentityProps) {
  const updateMember = useUpdateMember();
  const { showToast } = useToast();

  const saved = () =>
    showToast({
      message: 'Saved',
      description: 'Your changes have been saved',
      type: 'success',
      duration: 2000,
    });
  const failed = () =>
    showToast({
      message: 'Couldn’t save your changes',
      description: 'Nothing was changed. Try again.',
      type: 'error',
    });

  // Each field shows a tap at once and writes one save at a time, always the whole selection:
  // see useAutosaveField for the two ways taps were being lost before.
  const [species, setSpecies] = useAutosaveField<string[]>(member.primary_species ?? [], {
    save: (selected) => updateMember.mutateAsync({ userId, data: { primary_species: selected } }),
    onSaved: saved,
    onError: failed,
  });

  const [technique, setTechnique] = useAutosaveField<string[]>(member.primary_technique ?? [], {
    save: (selected) => updateMember.mutateAsync({ userId, data: { primary_technique: selected } }),
    onSaved: saved,
    onError: failed,
  });

  const [homeState, setHomeState] = useAutosaveField<string>(member.home_state ?? '', {
    save: (value) => updateMember.mutateAsync({ userId, data: { home_state: value || null } }),
    onSaved: saved,
    onError: failed,
  });

  const handleYearsSave = async (val: string) => {
    const parsed = parseInt(val, 10);
    await updateMember.mutateAsync({ userId, data: { years_fishing: parsed || null } });
    saved();
  };

  return (
    <SettingsSection
      id="fishing"
      title="Fishing Identity"
      description="What you fish for and how. Shown on your public profile."
    >
      <div className={styles.group}>
        <p className={styles.label}>What do you fish for?</p>
        <PillSelector
          layout="wrap"
          options={SPECIES_OPTIONS}
          selected={species}
          onChange={setSpecies}
          label="Species"
        />
      </div>

      <div className={styles.group}>
        <p className={styles.label}>How do you fish?</p>
        <PillSelector
          layout="wrap"
          options={TECHNIQUE_OPTIONS}
          selected={technique}
          onChange={setTechnique}
          label="Technique"
        />
      </div>

      <div className={styles.details}>
        <div className={styles.select}>
          <Select
            name="homeState"
            label="Home State"
            options={[...US_STATES]}
            placeholder="Select State"
            value={homeState}
            onChange={(e) => setHomeState(e.target.value)}
          />
        </div>

        <div className={styles.group}>
          <p className={styles.label}>Years Fishing</p>
          <InlineEdit
            value={member.years_fishing != null ? String(member.years_fishing) : ''}
            onSave={handleYearsSave}
            placeholder="Add years fishing"
            ariaLabel="years fishing"
            inputMode="numeric"
            compact
          />
        </div>
      </div>
    </SettingsSection>
  );
}
