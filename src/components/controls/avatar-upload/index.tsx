'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import { HiCamera } from 'react-icons/hi';
import dynamic from 'next/dynamic';
import Modal from '@/components/layout/modal';
import styles from './avatar-upload.module.scss';

// The cropper (and react-easy-crop) loads when a photo has been picked, not with the page.
const ImageCropper = dynamic(() => import('@/components/controls/image-cropper'), { ssr: false });

interface AvatarUploadProps {
  name: string;
  avatarUrl: string | null;
  onUpload: (url: string) => void;
  disabled?: boolean;
  /**
   * The viewer may see the photo but never change it (a shop Manager reading shop settings): it
   * renders at full strength as a plain image, with no button, badge, file input or focus stop.
   */
  readOnly?: boolean;
  uploadUrl?: string;
  extraFormData?: Record<string, string>;
  /**
   * Upload the cropped image yourself and resolve to its URL. A shop avatar needs this: its route
   * reads the shop context header, which only the `@/libs/fetch` wrapper sends (audit SS-B8).
   */
  upload?: (image: Blob) => Promise<string>;
  /** Called when the upload fails, so the page can say so instead of showing nothing. */
  onError?: (error: unknown) => void;
  /**
   * `lg` (default) is the hero circle of onboarding (120px, 148px from md). `md` is the photo
   * beside its fields on a settings page (80px, 96px from md), where the large one outweighed
   * everything else in the section.
   */
  size?: 'md' | 'lg';
}

export default function AvatarUpload({
  name,
  avatarUrl,
  onUpload,
  disabled,
  readOnly,
  uploadUrl,
  extraFormData,
  upload,
  onError,
  size = 'lg',
}: AvatarUploadProps) {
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
      if (upload) {
        onUpload(await upload(croppedBlob));
        return;
      }
      const formData = new FormData();
      formData.append('file', croppedBlob, 'avatar.webp');

      if (extraFormData) {
        Object.entries(extraFormData).forEach(([key, value]) => {
          formData.append(key, value);
        });
      }

      const response = await fetch(uploadUrl ?? '/api/members/avatar', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const data = await response.json();
      onUpload(data.url);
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
      <div className={styles.wrapper} data-size={size}>
        <div className={`${styles.button} ${styles.static}`}>
          {avatarUrl ? (
            <Image src={avatarUrl} alt={name} fill sizes="120px" style={{ objectFit: 'cover' }} />
          ) : (
            <span className={styles.placeholder} role="img" aria-label={name} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper} data-size={size}>
      <button
        type="button"
        className={styles.button}
        onClick={handleButtonClick}
        aria-label="Upload Avatar Photo"
        aria-busy={isUploading}
        disabled={disabled || isUploading}
      >
        {avatarUrl ? (
          <Image src={avatarUrl} alt={name} fill sizes="120px" style={{ objectFit: 'cover' }} />
        ) : (
          <span className={styles.placeholder} aria-hidden="true">
            <HiCamera className={styles.placeholderIcon} />
            <span className={styles.placeholderText}>Add Photo</span>
          </span>
        )}

        {isUploading && (
          <span className={styles.spinnerOverlay} aria-hidden="true">
            <span className={styles.spinner} />
          </span>
        )}
      </button>

      {/* The badge marks an existing photo as changeable. With no photo the placeholder already
          shows a camera and its label, and a badge on top covered the label (audit SB-S22). A
          viewer who cannot change it (a shop Manager reading shop settings) gets no badge. */}
      {avatarUrl && !disabled && (
        <span className={styles.cameraIcon} aria-hidden="true">
          <HiCamera />
        </span>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className={styles.hiddenInput}
        onChange={handleFileChange}
        aria-label="Choose Avatar Image"
        tabIndex={-1}
      />

      <Modal isOpen={!!cropSource} onClose={handleCancelCrop} title="Crop Your Photo">
        {cropSource && (
          <ImageCropper
            imageSrc={cropSource}
            aspect={1}
            cropShape="round"
            hint="Drag the photo to move it and use Zoom to size it. It is shown as a circle."
            onCrop={handleCrop}
            onCancel={handleCancelCrop}
            loading={isUploading}
          />
        )}
      </Modal>
    </div>
  );
}
