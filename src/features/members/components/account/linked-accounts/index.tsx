import { SiStripe } from 'react-icons/si';
import Button from '@/components/controls/button';
import SettingsSection from '@/components/layout/settings-section';
import styles from './linked-accounts.module.scss';

export default function LinkedAccounts() {
  return (
    <SettingsSection
      id="payout-account"
      title="Payout Account"
      description="Where the money from your sales is sent."
    >
      <div className={styles.row}>
        <span className={styles.icon} aria-hidden="true">
          <SiStripe />
        </span>
        <div className={styles.info}>
          <span className={styles.name}>Stripe Connect</span>
          <span className={styles.status}>Not Connected Yet</span>
        </div>
        <Button href="/dashboard/payouts" variant="light" outline size="sm">
          See Payouts
        </Button>
      </div>
    </SettingsSection>
  );
}
