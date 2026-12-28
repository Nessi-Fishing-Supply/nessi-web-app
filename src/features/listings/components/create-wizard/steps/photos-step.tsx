'use client';

import { useState } from 'react';
import { HiOutlineQuestionMarkCircle } from 'react-icons/hi2';

import Button from '@/components/controls/button';
import BottomSheet from '@/components/layout/bottom-sheet';
import PhotoManager from '@/features/listings/components/photo-manager';
import type { PhotoEdit, WizardPhoto } from '@/features/listings/stores/wizard-photo-store';

import styles from './photos-step.module.scss';

const PHOTO_GUIDANCE_TIPS = [
  'Use natural lighting — outdoors or near a window works best.',
  'Include photos from multiple angles: front, back, sides, and bottom.',
  'Show any wear, scratches, or imperfections clearly — honesty builds trust.',
  'Place the item against a plain, neutral background to reduce distractions.',
  'The first photo becomes your cover image, so make it your best shot.',
  'For rods and reels, photograph the grip, guides, and hardware up close.',
];

interface PhotosStepProps {
  photos: WizardPhoto[];
  onPhotosChange: (photos: WizardPhoto[]) => void;
  onPhotosAdd: (files: File[]) => void;
  onPhotoRemove: (id: string) => void;
  /** The seller saved a crop or a framing for one photo. */
  onPhotoEdit?: (id: string, edit: PhotoEdit) => void;
  /** Why Next refused (too few photos). */
  error?: string;
}

export default function PhotosStep({
  photos,
  onPhotosChange,
  onPhotosAdd,
  onPhotoRemove,
  onPhotoEdit,
  error,
}: PhotosStepProps) {
  const [showGuidance, setShowGuidance] = useState(false);

  return (
    <div className={styles.photosStep}>
      <div className={styles.header}>
        <h2 className={styles.title}>Add Photos</h2>
        <Button
          iconOnly
          variant="quiet"
          className={styles.guidanceButton}
          onClick={() => setShowGuidance(true)}
          ariaLabel="Photo Tips"
          icon={<HiOutlineQuestionMarkCircle aria-hidden="true" />}
        />
      </div>

      {error ? (
        <p id="photos-error" className={styles.error}>
          {error}. You have {photos.length}.
        </p>
      ) : (
        photos.length < 2 && <p className={styles.minPhotosHint}>Add at least 2 photos</p>
      )}

      <PhotoManager
        photos={photos}
        onPhotosChange={onPhotosChange}
        onPhotosAdd={onPhotosAdd}
        onPhotoRemove={onPhotoRemove}
        onPhotoEdit={onPhotoEdit}
        minPhotos={2}
        invalid={!!error}
        describedBy={error ? 'photos-error' : undefined}
      />

      {/* Read-only and educational, which is the shape the DS gives its bottom sheets rather than
          its centered modals (`docs/design/v1/components/extraction.md:417`); the owner's
          2026-09-05 ruling moved the sell flow's photo overlays across. The sheet renders the
          heading, and its CTA both dismisses the sheet and supplies the bottom gutter. */}
      <BottomSheet
        title="Photo Tips"
        isOpen={showGuidance}
        onClose={() => setShowGuidance(false)}
        cta={{ label: 'Got It', onClick: () => setShowGuidance(false) }}
      >
        <ul className={styles.guidanceList}>
          {PHOTO_GUIDANCE_TIPS.map((tip) => (
            <li key={tip} className={styles.guidanceTip}>
              {tip}
            </li>
          ))}
        </ul>
      </BottomSheet>
    </div>
  );
}
