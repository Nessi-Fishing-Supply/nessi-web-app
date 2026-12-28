import type { ReactNode } from 'react';
import QuickActionCard from '@/features/dashboard/components/quick-action-card';
import styles from './hub-quick-actions.module.scss';

export interface HubQuickAction {
  id: string;
  icon: ReactNode;
  label: string;
  href: string;
  badge?: number;
  badgeLabel?: string;
  badgeLoading?: boolean;
  subtitle?: string;
}

interface HubQuickActionsProps {
  actions: HubQuickAction[];
}

export default function HubQuickActions({ actions }: HubQuickActionsProps) {
  return (
    <ul className={styles.list}>
      {actions.map((action) => (
        <li key={action.id}>
          <QuickActionCard
            icon={action.icon}
            label={action.label}
            href={action.href}
            badge={action.badge}
            badgeLabel={action.badgeLabel}
            badgeLoading={action.badgeLoading}
            subtitle={action.subtitle}
          />
        </li>
      ))}
    </ul>
  );
}
