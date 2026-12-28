import type { Member } from '@/features/members/types/member';
import styles from './member-completeness.module.scss';

interface MemberCompletenessProps {
  member: Member;
  /**
   * No card of its own: for use inside a section that already has one (the Profile section of
   * account settings). The account hub keeps the card.
   */
  bare?: boolean;
}

/** The five things a complete profile has, each named as it reads after "Still to add:". */
function missingParts(member: Member): string[] {
  const parts: [boolean, string][] = [
    [!!member.avatar_url, 'a profile photo'],
    [!!member.bio, 'a bio'],
    [!!member.primary_species && member.primary_species.length > 0, 'what you fish for'],
    [!!member.primary_technique && member.primary_technique.length > 0, 'how you fish'],
    [!!member.home_state, 'your home state'],
  ];
  return parts.filter(([done]) => !done).map(([, label]) => label);
}

const TOTAL_PARTS = 5;

/** "a photo", "a photo and a bio", "a photo, a bio and your home state". */
function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * How complete the public profile is, and exactly what is missing. Hidden at 100%. It used to
 * show a percentage, a bar and five dots that repeated the bar, and never said what to add.
 */
export default function MemberCompleteness({ member, bare = false }: MemberCompletenessProps) {
  const missing = missingParts(member);
  if (missing.length === 0) return null;

  const percentage = ((TOTAL_PARTS - missing.length) / TOTAL_PARTS) * 100;

  return (
    <div className={`${styles.container} ${bare ? styles.bare : styles.card}`}>
      <div className={styles.labelRow}>
        <span className={styles.label}>Profile Completeness</span>
        <span className={styles.percentage}>{percentage}%</span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Member Completeness"
      >
        <div className={styles.fill} style={{ width: `${percentage}%` }} />
      </div>
      <p className={styles.missing}>Still to add: {joinParts(missing)}.</p>
    </div>
  );
}
