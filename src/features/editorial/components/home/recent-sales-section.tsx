import Container from '@/components/layout/container';
import RecentlySoldTicker from '@/features/editorial/components/recently-sold-ticker';
import { getRecentSales } from '@/features/editorial/services/editorial';
import styles from './recent-sales-section.module.scss';

/** "3 days ago" beats a date here: the point of the block is that gear moved RECENTLY. */
function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
  const weeks = Math.round(days / 7);
  return weeks === 1 ? 'last week' : `${weeks} weeks ago`;
}

/**
 * The proof that gear actually moves here.
 *
 * This block could not exist until 2026-09-09. `getRecentSales` had always been written and had
 * always returned `[]`, because the listings SELECT policy stopped at 'active' and 'reserved' and
 * a sold row never came back — so the ticker sat in `/dev/components` with nothing to show. The
 * policy now includes 'sold'.
 *
 * It is deliberately NOT the stats strip that used to sit near here. With real data that one read
 * "7 gear listed, 3 anglers", and a small true number is worse than saying nothing: it is
 * anti-proof. Real transactions with real dates make the same point honestly at any scale, and
 * this block renders nothing at all when there are none.
 */
export default async function RecentSalesSection() {
  const sales = await getRecentSales(6);
  if (sales.length === 0) return null;

  return (
    <div className={styles.band}>
      <Container>
        <RecentlySoldTicker
          sales={sales.map((sale) => ({
            title: sale.title,
            price: sale.price,
            thumbnail: sale.thumbnail,
            timeAgo: timeAgo(sale.soldAt),
          }))}
        />
      </Container>
    </div>
  );
}
