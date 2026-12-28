'use client';

import { refusalMessage } from '@/libs/fetch-error';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

import Button from '@/components/controls/button';
import Textarea from '@/components/controls/text-area';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import { useUpdateMember, useCompleteOnboarding } from '@/features/members/hooks/use-member';
import useOnboardingStore from '@/features/members/stores/onboarding-store';
import { onboardingNextStep } from '@/features/members/utils/onboarding-next-step';
import StepShell from '@/features/members/components/onboarding/step-shell';

const MAX_CHARS = 280;

export default function StepBio() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const intentData = useOnboardingStore.use.intentData();
  const fishingData = useOnboardingStore.use.fishingData();
  const sellerTypeData = useOnboardingStore.use.sellerTypeData();
  const bioData = useOnboardingStore.use.bioData();
  const setBioData = useOnboardingStore.use.setBioData();
  const prevStep = useOnboardingStore.use.prevStep();
  const reset = useOnboardingStore.use.reset();

  const [bio, setBio] = useState(bioData.bio);

  const updateMember = useUpdateMember();
  const completeOnboarding = useCompleteOnboarding();

  const charCount = bio.length;
  const isOverLimit = charCount > MAX_CHARS;

  const handleBioChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setBio(value);
    setBioData({ bio: value });
  };

  const handleFinish = async (skipBio = false) => {
    if (!user?.id) return;

    const bioValue = skipBio ? '' : bio;

    const isSeller = intentData.intent === 'seller' && sellerTypeData.sellerType === 'free';

    try {
      await updateMember.mutateAsync({
        userId: user.id,
        data: {
          primary_species: fishingData.primarySpecies,
          primary_technique: fishingData.primaryTechnique,
          home_state: fishingData.homeState || null,
          bio: bioValue || null,
          ...(isSeller ? { is_seller: true } : {}),
        },
      });

      await completeOnboarding.mutateAsync(user.id);

      const next = onboardingNextStep(intentData.intent, sellerTypeData.sellerType);
      showToast({ message: 'Welcome to Nessi', description: next.description, type: 'success' });

      reset();
      router.push(next.href);
    } catch (err) {
      showToast({
        message: 'Couldn’t save your profile',
        description: refusalMessage(err) ?? 'Try again in a moment.',
        type: 'error',
      });
    }
  };

  const isPending = updateMember.isPending || completeOnboarding.isPending;

  return (
    <StepShell
      title="Tell Your Story"
      subtitle="A few lines about who you are. It shows at the top of your profile."
      onBack={prevStep}
      footer={
        <>
          <Button
            type="button"
            fullWidth
            loading={isPending}
            disabled={isOverLimit}
            onClick={() => handleFinish(false)}
          >
            Finish
          </Button>
          <Button
            type="button"
            variant="ghost"
            fullWidth
            onClick={() => handleFinish(true)}
            disabled={isPending}
            ariaLabel="Skip Bio and Complete Setup"
          >
            Skip for Now
          </Button>
        </>
      }
    >
      <Textarea
        name="bio"
        label="Bio"
        value={bio}
        onChange={handleBioChange}
        maxLength={MAX_CHARS + 1}
        rows={5}
        placeholder="How long you’ve been fishing, where you fish, what you target."
        helperText={`${charCount} of ${MAX_CHARS} characters`}
        error={isOverLimit ? `Keep it to ${MAX_CHARS} characters.` : undefined}
      />
    </StepShell>
  );
}
