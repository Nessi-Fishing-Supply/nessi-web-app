import Image from 'next/image';
import type { PhotoRegion } from '@/features/listings/utils/photo-frames';
import styles from './photo-editor.module.scss';

interface FramePreviewProps {
  src: string;
  /** The part of the photo this frame shows (`frameView`); absent until the photo has loaded. */
  region: PhotoRegion | null;
  /** The frame's shape, width / height. */
  aspect: number;
  /** Where buyers see this shape. */
  label: string;
}

/**
 * One frame of the site, at its real shape, showing exactly the part of the photo it would show.
 * Not interactive: it follows the crop being made above it. The photo is sized and offset so
 * `region` fills the frame, which is the same picture `object-fit: cover` gives once the crop is
 * applied.
 */
export default function FramePreview({ src, region, aspect, label }: FramePreviewProps) {
  return (
    <figure className={styles.preview}>
      <div className={styles.previewFrame} style={{ aspectRatio: aspect }}>
        {region && (
          // The whole photo, sized and offset so `region` is the part inside the frame. The box
          // carries the geometry because next/image will not let a `fill` image be resized.
          <div
            className={styles.previewPhoto}
            style={{
              width: `${100 / region.width}%`,
              height: `${100 / region.height}%`,
              left: `${(-region.x / region.width) * 100}%`,
              top: `${(-region.y / region.height) * 100}%`,
            }}
          >
            {/* A form preview of a file being edited (often a local `blob:`): plain next/image. */}
            <Image src={src} alt="" fill sizes="400px" draggable={false} />
          </div>
        )}
      </div>
      <figcaption className={styles.previewCaption}>{label}</figcaption>
    </figure>
  );
}
