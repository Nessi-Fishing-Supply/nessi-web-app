'use client';

import {
  HiOutlineCollection,
  HiOutlineGlobeAlt,
  HiOutlineTag,
  HiOutlineUserGroup,
} from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import ShopCreationForm from '@/features/shops/components/shop-creation-form';
import SettingsSection from '@/components/layout/settings-section';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import styles from './create-shop.module.scss';

/** What a shop is, before the form asks for anything (audit SS-S24). */
const POINTS = [
  {
    icon: HiOutlineGlobeAlt,
    title: 'Its Own Page',
    text: 'A name, handle, photo and banner at /shop/your-handle, separate from your profile.',
  },
  {
    icon: HiOutlineTag,
    title: 'It’s Free',
    text: 'Opening a shop costs nothing. Shop sales pay the same fee as selling on your profile.',
  },
  {
    icon: HiOutlineUserGroup,
    title: 'A Team',
    text: 'Up to five people in all, each as Owner, Manager or Contributor.',
  },
  {
    icon: HiOutlineCollection,
    title: 'Your Listings Stay Put',
    text: 'What you list today stays on your profile. Listings you create while acting as the shop belong to the shop.',
  },
];

function Header() {
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>Create Your Shop</h1>
      <p className={styles.subtitle}>
        A shop is a storefront for selling as a business or a team, next to your personal profile.
      </p>
    </header>
  );
}

export default function CreateShop() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className={styles.page}>
        <Header />
        <SkeletonGroup label="Loading">
          <Skeleton height="dimension-lg" radius="lg" />
        </SkeletonGroup>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className={styles.page}>
      <Header />

      <div className={styles.sections}>
        <SettingsSection title="What You Get">
          <ul className={styles.points}>
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className={styles.point}>
                <span className={styles.pointIcon} aria-hidden="true">
                  <Icon />
                </span>
                <span className={styles.pointText}>
                  <strong>{title}</strong>
                  {text}
                </span>
              </li>
            ))}
          </ul>
        </SettingsSection>

        <SettingsSection
          title="Name Your Shop"
          description="You can change all of this later in shop settings, where you also add its photo and banner."
        >
          <ShopCreationForm ownerId={user.id} />
        </SettingsSection>
      </div>
    </div>
  );
}
