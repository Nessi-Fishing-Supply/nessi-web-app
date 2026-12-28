import type { ReactNode } from 'react';
import { FaFish, FaStar } from 'react-icons/fa';
import { HiLocationMarker, HiOutlineClock } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import Pill from '@/components/indicators/pill';
import type { MemberFact, MemberMeta, MemberMetaId } from '@/features/members/utils/member-facts';
import styles from './profile-header.module.scss';

/** A labeled run of chips under the meta line: "Fishes For" Trout, Walleye. */
export interface ProfileInterestGroup {
  label: string;
  items: string[];
  /** Species take the green chip, techniques the orange one. */
  tone: 'primary' | 'secondary';
}

interface ProfileHeaderProps {
  name: string;
  handle: string;
  avatarUrl: string | null;
  avatarAlt: string;
  /** The member's own line about themselves, set as the lead under the name. */
  lead?: string | null;
  /** Where they are based, how long they have fished, how fast they reply. */
  meta: MemberMeta[];
  /** What they fish for and how, as labeled chips. Empty groups are not rendered. */
  interests?: ProfileInterestGroup[];
  /** The ruled row of figures (`getMemberFacts`). */
  facts: MemberFact[];
  /** The live follower figure, shown in place of the server's count. */
  followers?: ReactNode;
  /** Where the rating links to: the page's Reviews section, when it has one. */
  reviewsHref?: string;
  /** Follow, Message and Block; "Edit Profile" on your own. */
  actions?: ReactNode;
}

const META_ICONS: Record<MemberMetaId, typeof HiLocationMarker> = {
  place: HiLocationMarker,
  years: FaFish,
  replies: HiOutlineClock,
};

/**
 * The public member profile's identity block, in the storefront's family and lighter than it: a
 * person has no banner, so it opens on the photo beside the name, then the bio as the lead, one
 * quiet line of where and how long, what they fish for as labeled chips, the actions (at the far
 * end of the row from lg) and one ruled row of figures in the shop page's own vocabulary.
 *
 * It used to be a run of text: stars, a dotted facts line, the bio, two buttons, with the fishing
 * preferences as a whole section of their own for one chip.
 */
export default function ProfileHeader({
  name,
  handle,
  avatarUrl,
  avatarAlt,
  lead,
  meta,
  interests = [],
  facts,
  followers,
  reviewsHref,
  actions,
}: ProfileHeaderProps) {
  const groups = interests.filter((group) => group.items.length > 0);
  const hasAbout = Boolean(lead) || meta.length > 0 || groups.length > 0;

  return (
    <header className={styles.header}>
      <div className={styles.identity}>
        {/* 64px beside the name on a phone, 144px from md. Never preloaded: it is above the fold
            but it is not the page's LCP element (the first listing card is). */}
        <span className={styles.avatar}>
          <Avatar
            name={name}
            alt={avatarAlt}
            imageUrl={avatarUrl ?? undefined}
            size={{ base: 'xl', md: '3xl' }}
          />
        </span>

        <div className={styles.title}>
          <h1 className={styles.name}>{name}</h1>
          <p className={styles.handle}>@{handle}</p>
        </div>

        {hasAbout && (
          <div className={styles.about}>
            {lead && <p className={styles.lead}>{lead}</p>}

            {meta.length > 0 && (
              <ul className={styles.meta}>
                {meta.map(({ id, text }) => {
                  const Icon = META_ICONS[id];
                  return (
                    <li key={id} className={styles.metaItem}>
                      <Icon className={styles.metaIcon} aria-hidden="true" />
                      {text}
                    </li>
                  );
                })}
              </ul>
            )}

            {groups.length > 0 && (
              <dl className={styles.interests}>
                {groups.map((group) => (
                  <div key={group.label} className={styles.interest}>
                    <dt className={styles.interestLabel}>{group.label}</dt>
                    {group.items.map((item) => (
                      <dd key={item} className={styles.interestItem}>
                        <Pill color={group.tone}>{item}</Pill>
                      </dd>
                    ))}
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}

        {actions && <div className={styles.actions}>{actions}</div>}
      </div>

      {facts.length > 0 && (
        // Label first in the markup ("3 reviews: 4.7 out of 5"), figure first on screen.
        <dl className={styles.facts} data-count={facts.length}>
          {facts.map((fact) => (
            <div key={fact.id} className={styles.fact} data-fact={fact.id}>
              <dt className={styles.factLabel}>{fact.label}</dt>
              <dd className={styles.factValue}>
                {fact.id === 'rating' ? (
                  <Rating value={fact.value} href={reviewsHref} />
                ) : fact.id === 'followers' && followers ? (
                  followers
                ) : (
                  fact.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

function Rating({ value, href }: { value: string; href?: string }) {
  const figure = (
    <>
      <FaStar className={styles.star} aria-hidden="true" />
      {value}
      <span className="sr-only"> out of 5</span>
    </>
  );
  return href ? (
    <a href={href} className={styles.ratingLink}>
      {figure}
    </a>
  ) : (
    figure
  );
}
