'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Button from '@/components/controls/button';
import ImageCropper, {
  type CropAspect,
  type CropSelection,
} from '@/components/controls/image-cropper';
import Tabs from '@/components/controls/tabs';
import InlineBanner from '@/components/indicators/inline-banner';
import Modal from '@/components/layout/modal';
import type { PhotoEdit } from '@/features/listings/stores/wizard-photo-store';
import {
  FOCAL_CENTER,
  isCenteredFocus,
  type PhotoFocus,
} from '@/features/listings/utils/photo-focus';
import {
  LISTING_CROP_SHAPES,
  LOW_VISIBLE_SHARE,
  MIN_VISIBLE_SHARE,
  PREVIEW_FRAMES,
  describeShare,
  frameView,
  minimumCropSize,
  visibleShare,
  worstVisibleShare,
} from '@/features/listings/utils/photo-frames';
import FocalFrame from './focal-frame';
import FramePreview from './frame-preview';
import styles from './photo-editor.module.scss';

const TABS = [{ label: 'Framing' }, { label: 'Crop' }];

/** What each offered shape is good for, said while it is selected. */
const SHAPE_HINTS: Record<string, string> = {
  square: 'Recommended. The shape of every listing card, so search results show all of it.',
  landscape:
    'Good for long gear like rods. Listing cards show the middle three quarters of this shape.',
};

/** Only the shapes that suit every frame (`LISTING_CROP_SHAPES`); the first is preselected. */
const CROP_SHAPES: readonly CropAspect[] = LISTING_CROP_SHAPES.map((shape) => ({
  ...shape,
  hint: SHAPE_HINTS[shape.value],
}));

/** How far under `MIN_VISIBLE_SHARE` a photo may measure before it is told to crop. */
const SHAPE_SLACK = 0.02;

// The longest edge the upload route keeps (`LISTING_PHOTO_MAX`): a crop is never sent larger.
const CROP_MAX_EDGE = 2000;

interface PhotoEditorProps {
  isOpen: boolean;
  onClose: () => void;
  /** The whole photograph: a new file's object URL, or a stored photo's full `image_url`. */
  src: string;
  /** Where the photo is framed now. Absent: the center. */
  focus?: PhotoFocus | null;
  /** The first photo: its framing is the listing's face on every card. */
  isCover: boolean;
  /** Handed the result once, when the seller saves. Closing any other way changes nothing. */
  onSave: (edit: PhotoEdit) => void;
  returnFocusTo?: HTMLElement | null;
}

/**
 * The seller's two tools for one listing photo, in one dialog, with the photo shown throughout
 * in the real shapes the site crops it to (`PREVIEW_FRAMES`: the square card, the listing page
 * and the wide shop strip).
 *
 * - **Framing** chooses the focal point: the photo is dragged inside those frames. Nothing is cut
 *   away. A photo whose shape loses a lot on a card gets a nudge toward Crop.
 * - **Crop** cuts the photograph itself down, to one of the shapes that suit every frame, never
 *   below the size the listing page needs, with the three frames previewing the result live. The
 *   crop always starts from the original and can be undone until the seller saves.
 *
 * It owns no listing state: it works on a copy and reports once through `onSave`. Cancel, the
 * close button, Escape and the scrim all discard the copy.
 */
export default function PhotoEditor({
  isOpen,
  onClose,
  src,
  focus,
  isCover,
  onSave,
  returnFocusTo,
}: PhotoEditorProps) {
  const idPrefix = useId();
  const [tab, setTab] = useState(0);
  const [draft, setDraft] = useState<PhotoFocus>(focus ?? FOCAL_CENTER);
  const [cropped, setCropped] = useState<{ blob: Blob; url: string; shape: string } | null>(null);
  const [photoAspect, setPhotoAspect] = useState<number | null>(null);
  const [selection, setSelection] = useState<CropSelection | null>(null);
  const croppedUrl = useRef<string | null>(null);

  // The cropped copy lives in an object URL for as long as the editor does.
  useEffect(
    () => () => {
      if (croppedUrl.current) URL.revokeObjectURL(croppedUrl.current);
    },
    [],
  );

  const working = cropped?.url ?? src;

  function handleCrop(blob: Blob) {
    if (croppedUrl.current) URL.revokeObjectURL(croppedUrl.current);
    const url = URL.createObjectURL(blob);
    croppedUrl.current = url;
    const shape = CROP_SHAPES.find((option) => option.value === selection?.shape)?.label ?? '';
    setCropped({ blob, url, shape });
    // A different picture: the old focal point no longer means anything.
    setDraft(FOCAL_CENTER);
    setPhotoAspect(null);
    setTab(0);
  }

  function handleUndoCrop() {
    if (croppedUrl.current) URL.revokeObjectURL(croppedUrl.current);
    croppedUrl.current = null;
    setCropped(null);
    setDraft(focus ?? FOCAL_CENTER);
    setPhotoAspect(null);
  }

  function handleSave() {
    onSave({ focus: draft, ...(cropped && { cropped: cropped.blob }) });
    onClose();
  }

  // How much of this photo the everyday frames show. A tall or very wide photo loses a lot on a
  // square card whatever the focal point is, and the fix for that is a crop.
  // The shape is read off the preview image, whose reported size is rounded to whole pixels, so
  // a photo exactly at the limit (a 4:3 photo on a square card) needs a little slack.
  const worstShare = photoAspect !== null ? worstVisibleShare(photoAspect) : 1;
  const losesTooMuch = worstShare < MIN_VISIBLE_SHARE - SHAPE_SLACK;

  /** The line under a frame that shows less than half of the photo. */
  function shareNote(frameAspect: number): string | undefined {
    if (photoAspect === null) return undefined;
    const share = visibleShare(photoAspect, frameAspect);
    return share < LOW_VISIBLE_SHARE ? `Shows ${describeShare(share)} of the photo` : undefined;
  }

  // The crop tab's photo is the original, so its shape comes from the crop box itself.
  const cropPhotoAspect =
    selection && selection.region.width > 0 && selection.region.height > 0
      ? selection.pixels.width /
        selection.region.width /
        (selection.pixels.height / selection.region.height)
      : null;

  const [card, stage, banner] = PREVIEW_FRAMES;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Photo" returnFocusTo={returnFocusTo}>
      <div className={styles.editor}>
        <Tabs
          items={TABS}
          activeIndex={tab}
          onChange={setTab}
          ariaLabel="Photo Tools"
          idPrefix={idPrefix}
          fit
        />

        {tab === 0 ? (
          <div
            role="tabpanel"
            id={`${idPrefix}-panel-0`}
            aria-labelledby={`${idPrefix}-tab-0`}
            className={styles.panel}
          >
            <p className={styles.lead}>
              {isCover
                ? 'This is your cover photo. These are the three shapes buyers see it in. Drag the photo in any of them until your item is whole in all three.'
                : 'These are the three shapes buyers see this photo in. Drag the photo in any of them until your item is whole in all three.'}
            </p>

            <div className={styles.frames}>
              <FocalFrame
                src={working}
                focus={draft}
                onChange={setDraft}
                aspect={card.aspect}
                label={card.label}
                onAspect={setPhotoAspect}
                note={shareNote(card.aspect)}
              />
              <FocalFrame
                src={working}
                focus={draft}
                onChange={setDraft}
                aspect={stage.aspect}
                label={stage.label}
                emphasis="aside"
                note={shareNote(stage.aspect)}
              />
              <div className={styles.wideFrame}>
                <FocalFrame
                  src={working}
                  focus={draft}
                  onChange={setDraft}
                  aspect={banner.aspect}
                  label={banner.label}
                  emphasis="aside"
                  note={shareNote(banner.aspect)}
                />
              </div>
            </div>

            {losesTooMuch && (
              <InlineBanner
                variant="info"
                announce="none"
                title="Parts of This Photo Get Cut Off"
                description={`Some places on Nessi show only ${describeShare(worstShare)} of a photo this ${
                  photoAspect !== null && photoAspect < 1 ? 'tall' : 'wide'
                }. Crop it to choose exactly what buyers see.`}
                action={{ label: 'Crop Photo', onClick: () => setTab(1) }}
              />
            )}

            <div className={styles.tools}>
              <Button
                variant="light"
                outline
                size="sm"
                onClick={() => setDraft(FOCAL_CENTER)}
                disabled={isCenteredFocus(draft)}
              >
                Reset
              </Button>
              {cropped && (
                <Button variant="light" outline size="sm" onClick={handleUndoCrop}>
                  Undo Crop
                </Button>
              )}
            </div>

            {cropped && (
              <p className={styles.status} role="status">
                {cropped.shape ? `Cropped to ${cropped.shape}.` : 'Cropped.'} Nothing changes on
                your listing until you save.
              </p>
            )}

            <div className={styles.actions}>
              <Button variant="light" outline onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleSave}>
                Save Photo
              </Button>
            </div>
          </div>
        ) : (
          <div
            role="tabpanel"
            id={`${idPrefix}-panel-1`}
            aria-labelledby={`${idPrefix}-tab-1`}
            className={styles.panel}
          >
            <ImageCropper
              imageSrc={src}
              aspects={CROP_SHAPES}
              onCrop={handleCrop}
              onCancel={onClose}
              applyLabel="Apply Crop"
              requireChange
              hint="Drag the photo to choose what to keep. Everything outside the box is cut away."
              output={{ type: 'image/jpeg', quality: 0.92, maxEdge: CROP_MAX_EDGE }}
              minCropSize={minimumCropSize}
              tooSmallMessage="This photo is too small to crop to this shape: it would look blurry on the listing page. It is fine as it is, or you can add a larger photo."
              zoomLimitHint="Zoom stops where the photo would start to look blurry on the listing page."
              onSelectionChange={setSelection}
            >
              <section className={styles.previewBlock} aria-label="How Buyers Will See It">
                <p className={styles.previewTitle}>How Buyers Will See It</p>
                <div className={styles.previews}>
                  {PREVIEW_FRAMES.map((frame) => (
                    <FramePreview
                      key={frame.id}
                      src={src}
                      aspect={frame.aspect}
                      label={frame.label}
                      region={
                        selection && cropPhotoAspect
                          ? frameView(cropPhotoAspect, frame.aspect, null, selection.region)
                          : null
                      }
                    />
                  ))}
                </div>
              </section>
            </ImageCropper>
          </div>
        )}
      </div>
    </Modal>
  );
}
