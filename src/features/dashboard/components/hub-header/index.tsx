'use client';

import Link from 'next/link';
import { HiExternalLink } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import SettingsRow from '@/components/indicators/settings-row';
import { formatMemberName } from '@/features/members/utils/format-name';
import type { HubSummary } from '@/features/dashboard/hooks/use-hub-summary';
import MetaLine from '@/components/indicators/meta-line';
import { countLabel } from '@/features/shared/utils/format';
import styles from './hub-header.module.scss';

interface HubHeaderProps {
  summary: HubSummary;
  onSwitch: () => void;
}

export default function HubHeader({ summary, onSwitch }: HubHeaderProps) {
  const { isShopCtx, member, shop, shops, user } = summary;
  const memberName = member ? formatMemberName(member.first_name, member.last_name) : null;
  const showSwitch = shops.length > 0;

  if (isShopCtx) {
    const shopName = shop?.shop_name ?? 'Your shop';
    return (
      <div className={styles.root}>
        <div className={styles.identity}>
          <Avatar
            size="lg"
            name={shopName}
            imageUrl={shop?.avatar_url ?? undefined}
            isShop
            colorSeed={shop?.id ?? shopName}
            decorative
          />
          <div className={styles.text}>
            <h1 className={styles.title}>{shopName}</h1>
            <MetaLine
              className={styles.meta}
              parts={[
                shop ? countLabel(shop.follower_count ?? 0, 'follower') : null,
                memberName ? `Logged in as ${memberName}` : null,
              ]}
            />
          </div>
        </div>
        {shop && (
          <Link href={`/shop/${shop.slug}`} className={styles.link}>
            View shop page <HiExternalLink aria-hidden="true" />
          </Link>
        )}
        {showSwitch && (
          <SettingsRow
            type="nav"
            label={`Acting as ${shopName}`}
            value="Switch"
            onClick={onSwitch}
            className={styles.switchRow}
          />
        )}
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.identity}>
        <Avatar
          size="lg"
          name={memberName ?? 'You'}
          imageUrl={member?.avatar_url ?? undefined}
          colorSeed={user?.id ?? 'member'}
          decorative
        />
        <div className={styles.text}>
          <h1 className={styles.title}>
            {memberName ? `Welcome back, ${memberName}` : 'Welcome back'}
          </h1>
        </div>
      </div>
      {member?.slug && (
        <Link href={`/member/${member.slug}`} className={styles.link}>
          View profile <HiExternalLink aria-hidden="true" />
        </Link>
      )}
      {showSwitch && (
        <SettingsRow
          type="nav"
          label={`Acting as ${memberName ?? 'yourself'}`}
          value="Switch"
          onClick={onSwitch}
          className={styles.switchRow}
        />
      )}
    </div>
  );
}
