import KpiStatTile, { type KpiTrend } from '@/features/dashboard/components/kpi-stat-tile';
import styles from './hub-kpi-grid.module.scss';

export interface HubKpiTile {
  id: string;
  label: string;
  value: string;
  trend?: KpiTrend;
  isLoading?: boolean;
}

interface HubKpiGridProps {
  tiles: HubKpiTile[];
  note?: string;
}

export default function HubKpiGrid({ tiles, note }: HubKpiGridProps) {
  return (
    <div className={styles.root}>
      {tiles.length > 0 && (
        <ul className={styles.grid}>
          {tiles.map((tile) => (
            <li key={tile.id}>
              <KpiStatTile
                label={tile.label}
                value={tile.value}
                trend={tile.trend}
                isLoading={tile.isLoading}
              />
            </li>
          ))}
        </ul>
      )}
      {note && <p className={styles.note}>{note}</p>}
    </div>
  );
}
