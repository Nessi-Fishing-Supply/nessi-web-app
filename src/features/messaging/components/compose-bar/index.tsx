'use client';

import { useRef, useState, useCallback, useId, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { HiPaperAirplane, HiPlus, HiTag, HiCamera } from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import { useSendMessage } from '@/features/messaging/hooks/use-send-message';
import { useSendImages } from '@/features/messaging/hooks/use-send-images';
import ImagePreviewStrip from '@/features/messaging/components/image-preview-strip';
import { useMenu } from '@/components/controls/menu';
import type { ThreadType } from '@/features/messaging/types/thread';
import type { ParticipantRole } from '@/features/messaging/types/thread';
import styles from './compose-bar.module.scss';

interface ComposeBarProps {
  threadId: string;
  disabled?: boolean;
  /** Shown above the composer while it is disabled, and read with the message box. */
  disabledReason?: string;
  threadType?: ThreadType;
  currentUserRole?: ParticipantRole;
  onMakeOffer?: () => void;
  onTyping?: () => void;
}

const MAX_ROWS = 5;
const MAX_IMAGE_FILES = 4;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default function ComposeBar({
  threadId,
  disabled = false,
  disabledReason,
  threadType,
  currentUserRole,
  onMakeOffer,
  onTyping,
}: ComposeBarProps) {
  const { user } = useAuth();
  const [value, setValue] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ bottom: number; left: number } | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  // Why the last send failed, beside the composer. The draft stays in the box so nothing typed is
  // lost; editing it clears the reason.
  const [sendError, setSendError] = useState<string | null>(null);
  const reasonId = useId();
  const sendErrorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // The "+" menu is a real menu (audit A-S7): focus moves to its first item, arrows / Home / End
  // move within it, and Escape or Tab close it without dropping focus to <body>.
  const {
    triggerRef: actionBtnRef,
    menuRef,
    onTriggerKeyDown,
    onMenuKeyDown,
    closeAndFocusTrigger,
  } = useMenu<HTMLButtonElement, HTMLDivElement>({
    isOpen: menuOpen && !disabled,
    onOpenChange: setMenuOpen,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastTypingBroadcast = useRef(0);

  const { mutate, isPending } = useSendMessage({
    threadId,
    currentUserId: user?.id ?? '',
    onSuccess: () => {
      setValue('');
      setSendError(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.focus();
      }
    },
    onError: (error) => {
      setSendError(error.message || 'Your message was not sent. Try again.');
    },
  });

  const { mutate: sendImages, isPending: isUploadPending } = useSendImages({
    threadId,
    currentUserId: user?.id ?? '',
    onSuccess: () => {
      setSelectedFiles([]);
      setImageError(null);
    },
    onError: (error) => {
      setImageError(error.message);
    },
  });

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const lineHeight = parseInt(getComputedStyle(el).lineHeight, 10) || 24;
    const maxHeight = lineHeight * MAX_ROWS;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setValue(e.target.value);
      setSendError(null);
      adjustHeight();

      // Throttle typing broadcasts to once per second
      const now = Date.now();
      if (onTyping && now - lastTypingBroadcast.current > 1000) {
        lastTypingBroadcast.current = now;
        onTyping();
      }
    },
    [adjustHeight, onTyping],
  );

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || isPending || disabled) return;
    mutate(trimmed);
  }, [value, isPending, disabled, mutate]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  const handlePhotoSelect = useCallback(() => {
    // Focus goes back to the "+" button first, so it has somewhere to return to once the file
    // picker closes rather than the unmounted menu item.
    closeAndFocusTrigger();
    fileInputRef.current?.click();
  }, [closeAndFocusTrigger]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    // Reset input so the same file can be re-selected
    e.target.value = '';

    setImageError(null);

    // Validate file types
    const invalidType = files.find((f) => !ACCEPTED_IMAGE_TYPES.includes(f.type));
    if (invalidType) {
      setImageError('Invalid file type. Accepted: JPEG, PNG, WebP, GIF');
      return;
    }

    // Validate file sizes
    const oversized = files.find((f) => f.size > MAX_IMAGE_SIZE);
    if (oversized) {
      setImageError('One or more files exceed the 5MB limit');
      return;
    }

    // Limit to max files
    const accepted = files.slice(0, MAX_IMAGE_FILES);
    if (files.length > MAX_IMAGE_FILES) {
      setImageError(
        `Maximum ${MAX_IMAGE_FILES} images per message. Only the first ${MAX_IMAGE_FILES} were selected.`,
      );
    }

    setSelectedFiles(accepted);
  }, []);

  const handleRemoveFile = useCallback((index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSendImages = useCallback(() => {
    if (selectedFiles.length === 0 || isUploadPending) return;
    sendImages(selectedFiles);
  }, [selectedFiles, isUploadPending, sendImages]);

  // The buyer can make an offer from a question about the listing, or a new one in an offer thread.
  const showMakeOffer =
    (threadType === 'inquiry' || threadType === 'offer') &&
    currentUserRole === 'buyer' &&
    !!onMakeOffer;

  // Menu cannot be open while compose bar is disabled
  const isMenuOpen = menuOpen && !disabled;

  const handleMakeOffer = useCallback(() => {
    // The trigger takes focus first, so the offer sheet captures it as its opener and returns
    // focus there when it closes.
    closeAndFocusTrigger();
    onMakeOffer?.();
  }, [closeAndFocusTrigger, onMakeOffer]);

  const menuId = useId();
  const placeMenu = useCallback(() => {
    const rect = actionBtnRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMenuPosition({ bottom: window.innerHeight - rect.top + 8, left: rect.left });
  }, [actionBtnRef]);

  const isSendDisabled = !value.trim() || isPending || isUploadPending || disabled;

  return (
    <form
      role="form"
      aria-label="Compose message"
      className={styles.composeBar}
      aria-busy={isUploadPending}
    >
      <ImagePreviewStrip
        files={selectedFiles}
        onRemove={handleRemoveFile}
        onSend={handleSendImages}
        isPending={isUploadPending}
      />

      {disabled && disabledReason && (
        <p id={reasonId} className={styles.unavailable}>
          {disabledReason}
        </p>
      )}

      {imageError && (
        <p className={styles.imageError} role="alert">
          {imageError}
        </p>
      )}

      {sendError && !disabled && (
        <p id={sendErrorId} className={styles.imageError} role="alert">
          {sendError}
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className={styles.hiddenFileInput}
        onChange={handleFileChange}
        aria-hidden="true"
        tabIndex={-1}
      />
      <div className={styles.actionMenuAnchor}>
        <button
          ref={actionBtnRef}
          type="button"
          className={`${styles.actionBtn}${!disabled ? ` ${styles.actionBtnEnabled}` : ''}`}
          aria-label="Open action menu"
          aria-expanded={isMenuOpen}
          aria-haspopup="menu"
          aria-controls={isMenuOpen ? menuId : undefined}
          disabled={disabled}
          onClick={() => {
            if (!menuOpen) placeMenu();
            setMenuOpen((prev) => !prev);
          }}
          onKeyDown={(event) => {
            if (!menuOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) placeMenu();
            onTriggerKeyDown(event);
          }}
        >
          <HiPlus aria-hidden="true" />
        </button>

        {isMenuOpen &&
          menuPosition &&
          createPortal(
            <div
              ref={menuRef}
              id={menuId}
              className={styles.actionMenu}
              role="menu"
              aria-label="Message actions"
              onKeyDown={onMenuKeyDown}
              style={{
                position: 'fixed',
                bottom: menuPosition.bottom,
                left: menuPosition.left,
              }}
            >
              {showMakeOffer && (
                <button
                  type="button"
                  className={styles.menuItem}
                  role="menuitem"
                  onClick={handleMakeOffer}
                >
                  <HiTag aria-hidden="true" className={styles.menuItemIcon} />
                  Make an offer
                </button>
              )}
              <button
                type="button"
                className={styles.menuItem}
                role="menuitem"
                onClick={handlePhotoSelect}
              >
                <HiCamera aria-hidden="true" className={styles.menuItemIcon} />
                Send a photo
              </button>
            </div>,
            document.getElementById('modal-root') ?? document.body,
          )}
      </div>

      <textarea
        ref={textareaRef}
        className={styles.textarea}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder="Type a message"
        aria-label="Type a message"
        aria-multiline="true"
        rows={1}
        disabled={disabled}
        aria-describedby={
          disabled && disabledReason ? reasonId : sendError ? sendErrorId : undefined
        }
        aria-invalid={sendError && !disabled ? true : undefined}
      />

      <button
        type="button"
        className={styles.sendBtn}
        onClick={handleSend}
        disabled={isSendDisabled}
        aria-label="Send message"
        aria-busy={isPending}
      >
        <HiPaperAirplane aria-hidden="true" className={styles.sendIcon} />
      </button>
    </form>
  );
}
