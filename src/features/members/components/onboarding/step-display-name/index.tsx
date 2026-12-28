'use client';

import AvatarUpload from '@/components/controls/avatar-upload';
import { useAuth } from '@/features/auth/context';
import { formatMemberName } from '@/features/members/utils/format-name';
import useOnboardingStore from '@/features/members/stores/onboarding-store';
import Button from '@/components/controls/button';
import { useToast } from '@/components/indicators/toast/context';
import { useUpdateMember } from '@/features/members/hooks/use-member';
import StepShell from '@/features/members/components/onboarding/step-shell';
import styles from './step-display-name.module.scss';

export default function StepAvatar() {
  const { user } = useAuth();
  const avatarUrl = useOnboardingStore.use.avatarUrl();
  const setAvatarUrl = useOnboardingStore.use.setAvatarUrl();
  const nextStep = useOnboardingStore.use.nextStep();
  const updateMember = useUpdateMember();
  const { showToast } = useToast();

  // Saved to the profile the moment it is uploaded, as account settings does. It used to ride in
  // the store to the last step, whose save goes through the moderated-text route
  // (/api/members/profile) because it includes the bio — and that route's whitelist has no
  // avatar_url, so the photo was silently dropped (audit SB-S3).
  const handleUpload = async (url: string) => {
    setAvatarUrl(url);
    if (!user?.id) return;
    try {
      await updateMember.mutateAsync({ userId: user.id, data: { avatar_url: url } });
    } catch {
      showToast({
        type: 'error',
        message: 'Couldn’t save your photo',
        description: 'Try adding it again, or add one later from your account.',
      });
    }
  };

  const firstName = user?.user_metadata?.firstName ?? '';
  const lastName = user?.user_metadata?.lastName ?? '';
  const fullName = formatMemberName(firstName, lastName);

  return (
    <StepShell
      title="Add a Profile Photo"
      subtitle="Buyers and sellers see it beside your name."
      footer={
        <Button
          type="button"
          variant="primary"
          fullWidth
          onClick={nextStep}
          ariaLabel="Continue to Next Step"
        >
          {avatarUrl ? 'Next' : 'Skip for Now'}
        </Button>
      }
    >
      <div className={styles.photo}>
        <AvatarUpload
          name={fullName}
          avatarUrl={avatarUrl}
          onUpload={handleUpload}
          disabled={updateMember.isPending}
        />
        <p className={styles.hint}>
          A clear photo of you, or of you on the water. JPG, PNG, WebP or GIF, up to 5 MB. You can
          change it any time from your account.
        </p>
      </div>
    </StepShell>
  );
}
