'use client';

import AvatarUpload from '@/components/controls/avatar-upload';
import InlineEdit from '@/components/controls/inline-edit';
import Button from '@/components/controls/button';
import SettingsSection from '@/components/layout/settings-section';
import MemberCompleteness from '@/features/members/components/member-completeness';
import { useUpdateMember } from '@/features/members/hooks/use-member';
import type { Member } from '@/features/members/types/member';
import { useToast } from '@/components/indicators/toast/context';
import { createClient } from '@/libs/supabase/client';
import { formatMemberName } from '@/features/members/utils/format-name';
import styles from './personal-info.module.scss';

interface PersonalInfoProps {
  member: Member;
  userId: string;
}

export default function PersonalInfo({ member, userId }: PersonalInfoProps) {
  const { showToast } = useToast();
  const updateMember = useUpdateMember();

  const fullName = formatMemberName(member.first_name ?? '', member.last_name ?? '');

  const handleFirstNameSave = async (newFirstName: string) => {
    if (!newFirstName.trim()) return;
    await updateMember.mutateAsync({
      userId,
      data: { first_name: newFirstName.trim() },
    });
    const supabase = createClient();
    await supabase.auth.updateUser({
      data: { firstName: newFirstName.trim() },
    });
    showToast({
      message: 'Saved',
      description: 'Your first name has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  const handleLastNameSave = async (newLastName: string) => {
    if (!newLastName.trim()) return;
    await updateMember.mutateAsync({
      userId,
      data: { last_name: newLastName.trim() },
    });
    const supabase = createClient();
    await supabase.auth.updateUser({
      data: { lastName: newLastName.trim() },
    });
    showToast({
      message: 'Saved',
      description: 'Your last name has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  const handleBioSave = async (newBio: string) => {
    await updateMember.mutateAsync({
      userId,
      data: { bio: newBio || null },
    });
    showToast({
      message: 'Saved',
      description: 'Your bio has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  const handleAvatarUpload = async (url: string) => {
    await updateMember.mutateAsync({
      userId,
      data: { avatar_url: url },
    });
    showToast({
      message: 'Saved',
      description: 'Your profile photo has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  return (
    <SettingsSection
      id="profile"
      title="Profile"
      description="What other members see on your profile, your listings and your messages."
      action={
        member.slug && (
          <Button href={`/member/${member.slug}`} variant="light" outline size="sm">
            View Profile
          </Button>
        )
      }
    >
      <div className={styles.photo}>
        <AvatarUpload
          name={fullName}
          avatarUrl={member.avatar_url ?? null}
          onUpload={handleAvatarUpload}
          disabled={updateMember.isPending}
          size="md"
        />
        <div className={styles.photoText}>
          <p className={styles.label}>Profile Photo</p>
          <p className={styles.hint}>
            Shown beside your name across Nessi. JPG, PNG, WebP or GIF, up to 5 MB.
          </p>
        </div>
      </div>

      <div className={styles.fields}>
        <div className={styles.field}>
          <span className={styles.label}>First Name</span>
          <InlineEdit
            value={member.first_name ?? ''}
            onSave={handleFirstNameSave}
            placeholder="Add first name"
            ariaLabel="first name"
            validate={(v) => (v ? null : 'Enter your first name')}
          />
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Last Name</span>
          <InlineEdit
            value={member.last_name ?? ''}
            onSave={handleLastNameSave}
            placeholder="Add last name"
            ariaLabel="last name"
            validate={(v) => (v ? null : 'Enter your last name')}
          />
        </div>

        <div className={`${styles.field} ${styles.wide}`}>
          <span className={styles.label}>Handle</span>
          <span className={styles.static}>
            {member.slug ? `@${member.slug}` : 'Generated from your name'}
          </span>
        </div>

        <div className={`${styles.field} ${styles.wide}`}>
          <span className={styles.label}>Bio</span>
          <InlineEdit
            value={member.bio ?? ''}
            onSave={handleBioSave}
            maxLength={280}
            multiline
            placeholder="Tell buyers and sellers about yourself"
            ariaLabel="bio"
          />
        </div>
      </div>

      <MemberCompleteness member={member} bare />
    </SettingsSection>
  );
}
