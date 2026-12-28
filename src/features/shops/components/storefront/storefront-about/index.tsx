import Link from 'next/link';
import Avatar from '@/components/controls/avatar';
import Panel from '@/components/layout/panel';
import SectionHeader from '@/components/layout/section-header';
import type { ShopOwnerProfile } from '@/features/shops/services/shop-server';
import { getOwnerFacts } from '../derive';
import styles from './storefront-about.module.scss';

interface StorefrontAboutProps {
  /** The section's id, the in-page nav's "About" target. */
  id: string;
  shopName: string;
  /** The shop in its owner's words. Empty falls back to `summary`. */
  description: string | null;
  /** `describeInventory`: one generated sentence about what the shop sells. */
  summary: string;
  identityTags: string[];
  /** The owner's public member profile; the "Who Runs It" card needs at least a first name. */
  owner: ShopOwnerProfile | null;
}

/**
 * About: the shop's description as readable prose at the reading measure, its identity tags as
 * chips, and beside it "Who Runs It", the owner's own member profile (photo, name, home state,
 * years fishing, species, bio) linking to their page.
 *
 * Nothing is written on the owner's behalf. A shop with no description gets one generated
 * sentence that only counts its listings, and every line of the owner card is left out when
 * their profile does not have it.
 */
export default function StorefrontAbout({
  id,
  shopName,
  description,
  summary,
  identityTags,
  owner,
}: StorefrontAboutProps) {
  const paragraphs = (description ?? '')
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const ownerName = owner ? [owner.first_name, owner.last_name].filter(Boolean).join(' ') : '';
  const ownerFacts = owner ? getOwnerFacts(owner) : [];

  return (
    <section id={id} className={styles.section} aria-labelledby="shop-about-heading">
      <Panel
        tone="raised"
        className={styles.panel}
        data-owner={owner && ownerName ? 'true' : 'false'}
      >
        <div className={styles.story}>
          <SectionHeader id="shop-about-heading" title={`About ${shopName}`} size="md" />
          {(paragraphs.length > 0 ? paragraphs : [summary]).map((paragraph) => (
            <p key={paragraph} className={styles.prose}>
              {paragraph}
            </p>
          ))}
          {identityTags.length > 0 && (
            <ul className={styles.tags} aria-label="What This Shop Is Known For">
              {identityTags.map((tag) => (
                <li key={tag} className={styles.tag}>
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>

        {owner && ownerName && (
          <div className={styles.owner}>
            <h3 className={styles.ownerLabel}>Who Runs It</h3>
            <div className={styles.ownerHead}>
              {/* Named by the name printed beside it. */}
              <Avatar
                size="xl"
                name={ownerName}
                imageUrl={owner.avatar_url ?? undefined}
                decorative
              />
              <div className={styles.ownerText}>
                <p className={styles.ownerName}>{ownerName}</p>
                {ownerFacts.length > 0 && (
                  <ul className={styles.ownerFacts}>
                    {ownerFacts.map((fact) => (
                      <li key={fact}>{fact}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {owner.bio?.trim() && <p className={styles.ownerBio}>{owner.bio.trim()}</p>}
            <Link href={`/member/${owner.slug}`} className={styles.ownerLink}>
              {owner.first_name ? `See ${owner.first_name}’s Profile` : 'See Their Profile'}
            </Link>
          </div>
        )}
      </Panel>
    </section>
  );
}
