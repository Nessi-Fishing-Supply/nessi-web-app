import Container from '@/components/layout/container';
import RecentlySoldTicker from '@/features/editorial/components/recently-sold-ticker';
import { getRecentSales } from '@/features/editorial/services/editorial';
import styles from './recent-sales-section.module.scss';
import { formatRelative } from '@/features/shared/utils/dates';

/** "3 days ago" beats a date here: the point of the block is that gear moved RECENTLY. */
const timeAgo = (iso: string): string => formatRelative(iso);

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
