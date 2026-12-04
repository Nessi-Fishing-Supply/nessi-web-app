'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import { HiPhotograph } from 'react-icons/hi';
import dynamic from 'next/dynamic';
import Modal from '@/components/layout/modal';
import { uploadShopHeroBanner } from '@/features/shops/services/shop';
import styles from './hero-banner-upload.module.scss';

// The cropper (and react-easy-crop) loads when a photo has been picked, not with the page.
const ImageCropper = dynamic(() => import('@/components/controls/image-cropper'), { ssr: false });

interface HeroBannerUploadProps {
  shopId: string;
  heroBannerUrl: string | null;
  onUpload: (url: string) => void;
  onError?: (error: unknown) => void;
  disabled?: boolean;
  /**
   * The viewer may see the banner but never change it (a shop Manager reading shop settings): a
   * plain image at full strength, with no button, hover prompt, dashed frame or focus stop.
   */
  readOnly?: boolean;
}

export default function HeroBannerUpload({
  shopId,
  heroBannerUrl,
  onUpload,
  onError,
  disabled,
  readOnly,
}: HeroBannerUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleButtonClick = () => {
    if (!disabled && !isUploading) {
      inputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    setCropSource(objectUrl);

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleCrop = async (croppedBlob: Blob) => {
    setIsUploading(true);
    try {
      // Through the context-aware wrapper: the route needs the shop context header (SS-B8).
      onUpload(await uploadShopHeroBanner(shopId, croppedBlob));
    } catch (error) {
      onError?.(error);
    } finally {
      setIsUploading(false);
      handleCancelCrop();
    }
  };

  const handleCancelCrop = () => {
    if (cropSource) {
      URL.revokeObjectURL(cropSource);
    }
    setCropSource(null);
  };

  if (readOnly) {
    return (
      <div className={styles.wrapper}>
        <div className={`${styles.button} ${styles.static}`}>
          {heroBannerUrl ? (
            <Image
              src={heroBannerUrl}
              alt="Shop hero banner"
              fill
              sizes="(max-width: 768px) 100vw, 600px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <span className={styles.placeholder} role="img" aria-label="No hero banner">
              <HiPhotograph className={styles.placeholderIcon} aria-hidden="true" />
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.button}
        onClick={handleButtonClick}
        aria-label="Upload hero banner photo"
        aria-busy={isUploading}
        disabled={disabled || isUploading}
      >
        {heroBannerUrl ? (
          <>
            <Image
              src={heroBannerUrl}
              alt="Shop hero banner"
              fill
              sizes="(max-width: 768px) 100vw, 600px"
              style={{ objectFit: 'cover' }}
            />
            <span className={styles.hoverOverlay} aria-hidden="true">
              <HiPhotograph className={styles.hoverIcon} />
              <span className={styles.hoverText}>Change banner</span>
            </span>
          </>
        ) : (
          <span className={styles.placeholder} aria-hidden="true">
            <HiPhotograph className={styles.placeholderIcon} />
            <span className={styles.placeholderText}>Upload banner</span>
          </span>
        )}

        {isUploading && (
          <span className={styles.spinnerOverlay} aria-hidden="true">
            <span className={styles.spinner} />
          </span>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className={styles.hiddenInput}
        onChange={handleFileChange}
        aria-label="Choose hero banner image"
        tabIndex={-1}
      />

      <Modal isOpen={!!cropSource} onClose={handleCancelCrop} title="Crop your banner">
        {cropSource && (
          <ImageCropper
            imageSrc={cropSource}
            aspect={3}
            cropShape="rect"
            onCrop={handleCrop}
            onCancel={handleCancelCrop}
            loading={isUploading}
          />
        )}
      </Modal>
    </div>
  );
}
