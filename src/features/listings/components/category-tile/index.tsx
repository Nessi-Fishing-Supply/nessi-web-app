import IntentLink from '@/components/navigation/intent-link';
import Photo from '@/components/media/photo';
import styles from './category-tile.module.scss';

interface CategoryTileProps {
  name: string;
  image: string;
  href: string;
  className?: string;
}

export default function CategoryTile({ name, image, href, className }: CategoryTileProps) {
  return (
    <IntentLink href={href} className={`${styles.tile} ${className ?? ''}`}>
      <Photo
        src={image}
        alt={name}
        fill
        sizes="(max-width: 767px) calc(50vw - 36px), (max-width: 1023px) calc(33vw - 40px), 200px"
        style={{ objectFit: 'cover' }}
      />
      <div className={styles.overlay} aria-hidden="true" />
      <span className={styles.label}>{name}</span>
    </IntentLink>
  );
}
