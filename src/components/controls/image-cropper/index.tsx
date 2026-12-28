'use client';

import React, { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import Cropper from 'react-easy-crop';
import type { Area, MediaSize, Point } from 'react-easy-crop';
import Button from '@/components/controls/button';
import PillSelector from '@/components/controls/pill-selector';
import cropImage, { type CropOutput } from './crop-image';
import styles from './image-cropper.module.scss';

/** One shape the crop can take. `original` is the photograph's own shape. */
export interface CropAspect {
  value: string;
  label: string;
  ratio: number | 'original';
  /** One line shown while this shape is selected, saying what it is good for. */
  hint?: string;
}

/** The crop as it stands: the part of the photograph inside the box. */
export interface CropSelection {
  /** Fractions (0–1) of the photograph's width and height. */
  region: { x: number; y: number; width: number; height: number };
  /** The same box in the photograph's own pixels. */
  pixels: { x: number; y: number; width: number; height: number };
  /** The selected shape's `value`, when `aspects` offers a choice. */
  shape: string | null;
}

interface ImageCropperProps {
  imageSrc: string;
  /** The crop's fixed shape (width / height). Ignored when `aspects` offers a choice. */
  aspect?: number;
  /**
   * Shapes to choose between, shown above the crop; the first is selected. Omit when the image
   * has exactly one home (an avatar is a circle, a banner is 3:1).
   */
  aspects?: readonly CropAspect[];
  cropShape?: 'rect' | 'round';
  onCrop: (croppedBlob: Blob) => void;
  onCancel: () => void;
  loading?: boolean;
  /** The confirm button's label. */
  applyLabel?: string;
  /** One line under the crop saying what the shape is for. */
  hint?: string;
  /**
   * `banner`: marks the middle of a 3:1 banner that every screen shows. The storefront shows the
   * banner at 2:1 on a phone (the sides are trimmed) and up to 4:1 on a wide screen (the top and
   * bottom are), so only the middle two thirds by three quarters is always in view.
   */
  guide?: 'banner';
  /** The cropped file: format, quality and the longest edge it may have. */
  output?: CropOutput;
  /**
   * Confirm only once the crop actually cuts something away. For editing a photo that is already
   * in place, where a crop of the whole picture would only re-encode it.
   */
  requireChange?: boolean;
  /**
   * The smallest crop, in the photograph's pixels, for a given shape. Zoom stops there, and a
   * photograph too small for the shape gets `tooSmallMessage` in place of a crop it cannot make.
   */
  minCropSize?: (aspect: number) => { width: number; height: number };
  /** Said when the photograph is too small to be cropped to the selected shape. */
  tooSmallMessage?: string;
  /** Said under the zoom slider when `minCropSize` stops it short of the usual 3x. */
  zoomLimitHint?: string;
  /** Told the crop on every move, for a live preview; `null` until the photograph has loaded. */
  onSelectionChange?: (selection: CropSelection | null) => void;
  /** Rendered right under the crop area: previews of the crop. */
  children?: ReactNode;
}

/** The furthest the crop may zoom when nothing limits it. */
const MAX_ZOOM = 3;

export default function ImageCropper({
  imageSrc,
  aspect = 1,
  aspects,
  cropShape = 'rect',
  onCrop,
  onCancel,
  loading = false,
  applyLabel = 'Apply',
  hint,
  guide,
  output,
  requireChange = false,
  minCropSize,
  tooSmallMessage = 'This photo is too small to crop to this shape.',
  zoomLimitHint,
  onSelectionChange,
  children,
}: ImageCropperProps) {
  const zoomId = useId();
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [aspectValue, setAspectValue] = useState(aspects?.[0]?.value ?? null);
  const [media, setMedia] = useState<{ width: number; height: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const onCropComplete = useCallback((_croppedArea: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  // Fires on every move (the one above only when a move ends), so a preview follows the finger.
  const onCropAreaChange = useCallback(
    (area: Area, pixels: Area) => {
      onSelectionChange?.({
        region: {
          x: area.x / 100,
          y: area.y / 100,
          width: area.width / 100,
          height: area.height / 100,
        },
        pixels,
        shape: aspectValue,
      });
    },
    [onSelectionChange, aspectValue],
  );

  // Leaving the crop (the panel closes, the tab changes) ends the live preview.
  useEffect(() => () => onSelectionChange?.(null), [onSelectionChange]);

  const onMediaLoaded = useCallback((loaded: MediaSize) => {
    if (loaded.naturalWidth && loaded.naturalHeight) {
      setMedia({ width: loaded.naturalWidth, height: loaded.naturalHeight });
    }
  }, []);

  const chosen = aspects?.find((option) => option.value === aspectValue);
  const activeAspect = chosen
    ? chosen.ratio === 'original'
      ? media
        ? media.width / media.height
        : aspect
      : chosen.ratio
    : aspect;

  // How far this photograph can zoom before the crop is smaller than it is allowed to be.
  const zoomRoom =
    minCropSize && media
      ? Math.min(media.width, media.height * activeAspect) / minCropSize(activeAspect).width
      : MAX_ZOOM;
  const tooSmall = zoomRoom < 1;
  const maxZoom = Math.max(1, Math.min(MAX_ZOOM, zoomRoom));
  const zoomLimited = !tooSmall && maxZoom < MAX_ZOOM;

  // The crop box still holds the whole picture (give or take a rounding pixel).
  const wholePhoto =
    !!media &&
    !!croppedAreaPixels &&
    croppedAreaPixels.width >= media.width - 1 &&
    croppedAreaPixels.height >= media.height - 1;

  const handleConfirm = async () => {
    if (!croppedAreaPixels) return;
    try {
      const blob = await cropImage(
        imageSrc,
        {
          x: croppedAreaPixels.x,
          y: croppedAreaPixels.y,
          width: croppedAreaPixels.width,
          height: croppedAreaPixels.height,
        },
        output,
      );
      onCrop(blob);
    } catch {
      setFailed(true);
    }
  };

  // A plain container: the Modal around it is already the named dialog (audit A-N8).
  return (
    <div className={styles.container}>
      {aspects && aspectValue && (
        <PillSelector
          label="Crop Shape"
          options={aspects}
          selected={[aspectValue]}
          onChange={(selected) => {
            // One shape at a time: the pill just pressed replaces the one that was on.
            const next = selected.find((value) => value !== aspectValue);
            if (!next) return;
            setAspectValue(next);
            setCrop({ x: 0, y: 0 });
            setZoom(1);
          }}
        />
      )}
      {chosen?.hint && <p className={styles.hint}>{chosen.hint}</p>}

      <div className={styles.cropArea} data-compact={children ? 'true' : undefined}>
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={Math.min(zoom, maxZoom)}
          maxZoom={maxZoom}
          aspect={activeAspect}
          cropShape={cropShape}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={onCropComplete}
          onCropAreaChange={onSelectionChange ? onCropAreaChange : undefined}
          onMediaLoaded={onMediaLoaded}
          showGrid={cropShape === 'rect' && guide !== 'banner'}
          classes={guide === 'banner' ? { cropAreaClassName: styles.bannerGuide } : undefined}
          mediaProps={{ onError: () => setFailed(true) }}
          cropperProps={{
            'aria-label':
              'Crop area. Drag the photo, or use the arrow keys, to choose what is kept.',
          }}
        />
      </div>

      <div className={styles.controls}>
        <label htmlFor={zoomId} className={styles.zoomLabel}>
          Zoom
        </label>
        <input
          id={zoomId}
          type="range"
          min={1}
          max={maxZoom}
          step={0.05}
          value={Math.min(zoom, maxZoom)}
          disabled={tooSmall || maxZoom <= 1}
          onChange={(e) => setZoom(Number(e.target.value))}
          className={styles.slider}
        />
      </div>
      {/* Said only once the slider is at its stop, where the seller would wonder why. */}
      {zoomLimited && zoomLimitHint && zoom >= maxZoom - 0.05 && (
        <p className={styles.hint} role="status">
          {zoomLimitHint}
        </p>
      )}

      {/* Whatever stops the confirm button is said here in words, never left as a gray button. */}
      {failed ? (
        <p className={styles.hint} role="alert">
          This photo can’t be opened for cropping in this browser.
        </p>
      ) : tooSmall ? (
        <p className={styles.notice} role="status">
          {tooSmallMessage}
        </p>
      ) : requireChange && wholePhoto ? (
        <p className={styles.hint} role="status">
          The whole photo is inside the box, so nothing would be cut. Zoom in or pick another shape
          to crop.
        </p>
      ) : (
        hint && <p className={styles.hint}>{hint}</p>
      )}

      {/* Previews come last: a reason the crop cannot be made is never the part below the fold. */}
      {children}

      <div className={styles.actions}>
        <Button variant="light" outline onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={handleConfirm}
          loading={loading}
          disabled={failed || tooSmall || (requireChange && (!croppedAreaPixels || wholePhoto))}
        >
          {applyLabel}
        </Button>
      </div>
    </div>
  );
}
