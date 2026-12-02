import type { Metadata } from 'next';
import AccountHub from '@/features/dashboard/components/account-hub';

export const metadata: Metadata = {
  title: 'Your account',
};

export default function DashboardPage() {
  return <AccountHub />;
}
