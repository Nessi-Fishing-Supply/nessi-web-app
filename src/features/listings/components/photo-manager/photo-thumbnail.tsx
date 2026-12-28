'use client';

import React from 'react';
import Image from 'next/image';
import { HiXMark, HiArrowPath, HiPencil } from 'react-icons/hi2';
import Pill from '@/components/indicators/pill';
import styles from './photo-manager.module.scss';

interface PhotoThumbnailProps {
  photo: {
    id: string;
    image_url: string;
    thumbnail_url: string | null;
  };
  index: number;
  total: number;
  isUploading: boolean;
  uploadProgress: number;
  hasError: boolean;
  onRetry: () => void;
  onDelete: () => void;
  /** Opens the photo editor (crop and framing). Absent: the tile has no edit control. */
  onEdit?: () => void;
  /** Where the seller framed the photo; the tile crops it the way a listing card will. */
  focus?: { x: number; y: number } | null;
  isCover: boolean;
  dragAttributes?: Record<string, unknown>;
  dragListeners?: Record<string, unknown>;
  /** The sortable node: the whole tile, which moves. */
  setNodeRef?: (node: HTMLElement | null) => void;
  /** The drag handle: the only element that picks the tile up. */
  setActivatorNodeRef?: (node: HTMLElement | null) => void;
  style?: React.CSSProperties;
}

const PhotoThumbnail: React.FC<PhotoThumbnailProps> = ({
  photo,
  index,
  total,
  isUploading,
  uploadProgress,
  hasError,
  onRetry,
  onDelete,
  onEdit,
  focus,
  isCover,
  dragAttributes,
  dragListeners,
  setNodeRef,
  setActivatorNodeRef,
  style,
}) => {
  const imageSrc = photo.thumbnail_url ?? photo.image_url;
  const tileAriaLabel = `Photo ${index + 1} of ${total}.${isCover ? ' Cover photo.' : ''} Press space to pick up.`;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${styles.thumbnail}${hasError ? ` ${styles.thumbnailError}` : ''}`}
    >
      <div className={styles.thumbnailImage}>
        <Image
          src={imageSrc}
          alt={`Listing photo ${index + 1}`}
          fill
          sizes="(max-width: 768px) 80px, 120px"
          style={{
            objectFit: 'cover',
            ...(focus && { objectPosition: `${focus.x}% ${focus.y}%` }),
          }}
        />
      </div>

      {isCover && (
        <div className={styles.coverBadge} aria-hidden="true">
          <Pill color="success">Cover</Pill>
        </div>
      )}

      {isUploading && (
        <div
          className={styles.progressBar}
          role="progressbar"
          aria-valuenow={uploadProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Upload Progress"
        >
          <div className={styles.progressFill} style={{ width: `${uploadProgress}%` }} />
        </div>
      )}

      {/* The drag handle covers the tile but is a SIBLING of Delete and Retry, not their parent:
          a tile that was itself the role="button" nested both controls inside it (audit A-S8). */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        className={styles.dragHandle}
        {...(dragAttributes as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        {...(dragListeners as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        aria-roledescription="sortable"
        aria-label={tileAriaLabel}
        data-drag-handle
      />

      {hasError && (
        <div className={styles.errorOverlay}>
          <button
            type="button"
            onClick={onRetry}
            aria-label={`Retry upload for photo ${index + 1}`}
            className={styles.retryButton}
          >
            <HiArrowPath aria-hidden="true" />
          </button>
        </div>
      )}

      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit photo ${index + 1}`}
          className={`${styles.tileButton} ${styles.editButton}`}
        >
          <HiPencil aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete photo ${index + 1}`}
        className={`${styles.tileButton} ${styles.deleteButton}`}
      >
        <HiXMark aria-hidden="true" />
      </button>
    </div>
  );
};

export default PhotoThumbnail;
