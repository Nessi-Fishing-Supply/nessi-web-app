'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { Announcements, DragEndEvent, UniqueIdentifier } from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { HiPhoto, HiCamera, HiPlus } from 'react-icons/hi2';
import BottomSheet from '@/components/layout/bottom-sheet';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import PhotoThumbnail from './photo-thumbnail';
import { wizardPhotoPreviewUrl } from '../../stores/wizard-photo-store';
import type { PhotoEdit, WizardPhoto } from '../../stores/wizard-photo-store';
import styles from './photo-manager.module.scss';

// The editor (and the crop library inside it) loads the first time a seller opens it.
const PhotoEditor = dynamic(() => import('../photo-editor'), { ssr: false });

interface PhotoManagerProps {
  photos: WizardPhoto[];
  onPhotosChange: (photos: WizardPhoto[]) => void;
  onPhotosAdd: (files: File[]) => void;
  onPhotoRemove: (id: string) => void;
  /**
   * The seller saved an edit to one photo (its framing, and a cropped copy when they cut it).
   * Without it the photos have no edit control.
   */
  onPhotoEdit?: (id: string, edit: PhotoEdit) => void;
  maxPhotos?: number;
  /** Unused: the photos step says how many are needed. Kept so call sites compile. */
  minPhotos?: number;
  /** The step refused Next for want of photos: the add control takes focus and the message. */
  invalid?: boolean;
  describedBy?: string;
}

interface SortableItemRenderProps {
  setNodeRef: (node: HTMLElement | null) => void;
  setActivatorNodeRef: (node: HTMLElement | null) => void;
  style: React.CSSProperties;
  dragAttributes: Record<string, unknown>;
  dragListeners: Record<string, unknown>;
}

function SortableItem({
  id,
  children,
}: {
  id: string;
  children: (props: SortableItemRenderProps) => React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div role="listitem">
      {children({
        // The tile is the sortable node; a handle inside it, beside (not around) Delete, is the
        // only activator, so Space on Delete deletes rather than picking the tile up.
        setNodeRef,
        setActivatorNodeRef,
        style,
        dragAttributes: attributes as unknown as Record<string, unknown>,
        dragListeners: listeners as Record<string, unknown>,
      })}
    </div>
  );
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

export default function PhotoManager({
  photos,
  onPhotosChange,
  onPhotosAdd,
  onPhotoRemove,
  onPhotoEdit,
  maxPhotos = 12,
  invalid = false,
  describedBy,
}: PhotoManagerProps) {
  // Rejected files are said here, under the photos, rather than in toasts that stack over the
  // wizard's own Next button.
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showSourceSheet, setShowSourceSheet] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const isTouchDevice = typeof window !== 'undefined' && 'ontouchstart' in window;

  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const positionOf = (id: UniqueIdentifier) => photosRef.current.findIndex((p) => p.id === id) + 1;
  const total = photos.length;
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up photo ${positionOf(active.id)} of ${total}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
    onDragOver: ({ active, over }) =>
      over
        ? `Photo ${positionOf(active.id)} is over position ${positionOf(over.id)} of ${total}.`
        : `Photo ${positionOf(active.id)} is no longer over a position.`,
    onDragEnd: ({ active, over }) => {
      if (!over) return `Photo ${positionOf(active.id)} dropped where it was.`;
      const to = positionOf(over.id);
      return `Photo moved to position ${to} of ${total}.${to === 1 ? ' It is now the cover photo.' : ''}`;
    },
    onDragCancel: ({ active }) =>
      `Moving canceled. Photo ${positionOf(active.id)} stayed where it was.`,
  };

  const processFiles = useCallback(
    (files: File[]) => {
      const validFiles: File[] = [];
      const problems: string[] = [];
      for (const file of files) {
        if (!ALLOWED_MIME_TYPES.includes(file.type)) {
          problems.push(`${file.name} is not a photo we can use (JPEG, PNG, WebP or HEIC).`);
          continue;
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
          problems.push(`${file.name} is over 20MB.`);
          continue;
        }
        validFiles.push(file);
      }

      const available = Math.max(maxPhotos - photosRef.current.length, 0);
      if (validFiles.length > available) {
        problems.push(
          `A listing holds ${maxPhotos} photos, so ${available === 0 ? 'none' : `only ${available}`} of these could be added.`,
        );
      }
      setFileError(problems.length > 0 ? problems.join(' ') : null);
      if (available <= 0) return;

      const filesToAdd = validFiles.slice(0, available);
      if (filesToAdd.length > 0) {
        onPhotosAdd(filesToAdd);
      }
    },
    [maxPhotos, onPhotosAdd],
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        processFiles(Array.from(e.target.files));
        e.target.value = '';
      }
    },
    [processFiles],
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) processFiles(files);
    },
    [processFiles],
  );

  const handleAddClick = useCallback(() => {
    if (isTouchDevice) {
      setShowSourceSheet(true);
    } else {
      fileInputRef.current?.click();
    }
  }, [isTouchDevice]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const oldIndex = photosRef.current.findIndex((p) => p.id === active.id);
      const newIndex = photosRef.current.findIndex((p) => p.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return;

      const reordered = arrayMove(photosRef.current, oldIndex, newIndex).map((p, idx) => ({
        ...p,
        position: idx,
      }));
      onPhotosChange(reordered);
    },
    [onPhotosChange],
  );

  const handleDeleteConfirm = useCallback(() => {
    if (!showDeleteConfirm) return;
    onPhotoRemove(showDeleteConfirm);
    setShowDeleteConfirm(null);
  }, [showDeleteConfirm, onPhotoRemove]);

  const canAddMore = photos.length < maxPhotos;
  const editing = editingId ? photos.find((p) => p.id === editingId) : undefined;

  return (
    <div className={styles.photoManager}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileChange}
        aria-hidden="true"
        tabIndex={-1}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        capture="environment"
        style={{ display: 'none' }}
        onChange={handleFileChange}
        aria-hidden="true"
        tabIndex={-1}
      />

      {photos.length === 0 ? (
        <div
          role="button"
          tabIndex={0}
          className={`${styles.dropZone}${isDragOver ? ` ${styles.dragOver}` : ''}`}
          onClick={handleAddClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleAddClick();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label="Add photos — drag photos here or tap to upload"
          aria-describedby={describedBy}
          data-error-focus={invalid || undefined}
        >
          <HiPhoto className={styles.dropZoneIcon} aria-hidden="true" />
          <span className={styles.dropZoneText}>Drag photos here or tap to upload</span>
          <span className={styles.dropZoneHint}>JPEG, PNG, WebP, or HEIC — 20MB max per photo</span>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable:
                'To reorder, press Space to pick the photo up, the arrow keys to move it, and Space again to drop it. Escape cancels. The first photo is the cover.',
            },
          }}
        >
          <SortableContext items={photos.map((p) => p.id)} strategy={rectSortingStrategy}>
            <div
              role="list"
              className={styles.grid}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {photos.map((photo, index) => (
                <SortableItem key={photo.id} id={photo.id}>
                  {({ setNodeRef, setActivatorNodeRef, style, dragAttributes, dragListeners }) => (
                    <PhotoThumbnail
                      photo={{
                        id: photo.id,
                        image_url: wizardPhotoPreviewUrl(photo),
                        thumbnail_url: null,
                      }}
                      focus={photo.focus}
                      onEdit={onPhotoEdit ? () => setEditingId(photo.id) : undefined}
                      index={index}
                      total={photos.length}
                      isUploading={false}
                      uploadProgress={0}
                      hasError={false}
                      onRetry={() => {}}
                      onDelete={() => setShowDeleteConfirm(photo.id)}
                      isCover={index === 0}
                      setNodeRef={setNodeRef}
                      setActivatorNodeRef={setActivatorNodeRef}
                      style={style}
                      dragAttributes={dragAttributes}
                      dragListeners={dragListeners}
                    />
                  )}
                </SortableItem>
              ))}

              {/* Its own list item: a bare button directly inside role="list" is invalid (A-S8). */}
              {canAddMore && (
                <div role="listitem" className={styles.addItem}>
                  <button
                    type="button"
                    className={styles.addButton}
                    onClick={handleAddClick}
                    aria-label="Add More Photos"
                    aria-describedby={describedBy}
                    data-error-focus={invalid || undefined}
                  >
                    <HiPlus className={styles.addButtonIcon} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {onPhotoEdit && photos.length > 0 && (
        <p className={styles.coverHint}>
          The first photo is your cover. Use the pencil on a photo to crop it, or to choose what
          listing cards show of it.
        </p>
      )}

      {fileError && (
        <p className={styles.fileError} role="alert">
          {fileError}
        </p>
      )}

      {/* DS overlay type #1 — "confirm destructive (centered, no scrim dismiss)"
          (`docs/design/v1/components/extraction.md:414`). This one was already centered and stays
          centered; what it gained is the shared dialog, so a stray background click can no longer
          discard the decision and the actions are the DS's Danger and Ghost buttons rather than two
          unstyled native ones. */}
      <ConfirmationDialog
        isOpen={showDeleteConfirm !== null}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete this photo?"
        message="It comes off this listing when you save or publish. Until then, you can add it again."
        confirmLabel="Delete"
        variant="destructive"
      />

      {editing && onPhotoEdit && (
        <PhotoEditor
          key={editing.id}
          isOpen
          onClose={() => setEditingId(null)}
          src={editing.fullUrl ?? editing.previewUrl}
          focus={editing.focus}
          isCover={photos[0]?.id === editing.id}
          onSave={(edit) => onPhotoEdit(editing.id, edit)}
        />
      )}

      {/* The photo-source picker: a sheet in everything but its component since it was written —
          it even styled itself `.bottomSheet` inside a centered Modal. The owner's 2026-09-05
          ruling made it one. */}
      <BottomSheet
        title="Add Photos"
        isOpen={showSourceSheet}
        onClose={() => setShowSourceSheet(false)}
      >
        <div className={styles.bottomSheet}>
          <button
            type="button"
            className={styles.bottomSheetOption}
            onClick={() => {
              setShowSourceSheet(false);
              cameraInputRef.current?.click();
            }}
          >
            <HiCamera className={styles.bottomSheetIcon} aria-hidden="true" />
            Take Photo
          </button>
          <button
            type="button"
            className={styles.bottomSheetOption}
            onClick={() => {
              setShowSourceSheet(false);
              fileInputRef.current?.click();
            }}
          >
            <HiPhoto className={styles.bottomSheetIcon} aria-hidden="true" />
            Choose from Library
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
