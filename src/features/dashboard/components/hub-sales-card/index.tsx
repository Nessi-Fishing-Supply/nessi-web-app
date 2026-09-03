import Sparkline from '@/features/dashboard/components/sparkline';
import styles from './hub-sales-card.module.scss';

interface HubSalesCardProps {
  weeklyOrders: number[];
  ordersLast8Weeks: number;
  ordersThisWeek: number;
}

export default function HubSalesCard({
  weeklyOrders,
  ordersLast8Weeks,
  ordersThisWeek,
}: HubSalesCardProps) {
  return (
    <div className={styles.card}>
      <p className={styles.label}>Orders · last 8 weeks</p>
      <div className={styles.row}>
        <p className={styles.value} aria-hidden="true">
          {ordersLast8Weeks}
        </p>
        <Sparkline data={weeklyOrders} width={120} height={32} />
      </div>
      <p className="sr-only">
        {ordersLast8Weeks} orders in the last 8 weeks, {ordersThisWeek} this week
      </p>
      <p className={styles.meta} aria-hidden="true">
        {ordersThisWeek} this week
      </p>
    </div>
  );
}
