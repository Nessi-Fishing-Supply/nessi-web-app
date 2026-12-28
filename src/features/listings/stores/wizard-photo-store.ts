import { idbGetAll, idbPut, idbDelete, idbClear } from '@/libs/indexed-db';
import { photoFocus, type PhotoFocus } from '@/features/listings/utils/photo-focus';

const STORE_NAME = 'wizard-photos';

export interface WizardPhoto {
  id: string;
  file: File | null;
  position: number;
  previewUrl: string;
  /**
   * Set when the photo is already stored on the listing (a resumed draft, or an edit): its
   * `listing_photos.id`. Such a photo has no `file` and never enters IndexedDB; only new files do.
   */
  serverId?: string;
  /**
   * The whole photograph, for the editor: a stored photo's `image_url` (its `previewUrl` is the
   * square thumbnail, which has already lost what the seller would be framing). A new file's
   * preview is the whole photograph already.
   */
  fullUrl?: string;
  /** Where the seller framed the photo (percent from the left / top). Absent: the center. */
  focus?: PhotoFocus;
  /** A stored photo re-framed here and not saved yet (`commitWizardPhotos` saves it). */
  focusChanged?: boolean;
}

/**
 * What a wizard tile or preview shows. A stored photo's `previewUrl` is its square thumbnail, cut
 * around the focal point it was saved with; once the seller re-frames it here that crop is out of
 * date, so the whole photograph is shown instead and positioned by the new focal point.
 */
export function wizardPhotoPreviewUrl(photo: WizardPhoto): string {
  return photo.focusChanged && photo.fullUrl ? photo.fullUrl : photo.previewUrl;
}

/** What the photo editor hands back: the framing, and the cropped image when one was cut. */
export interface PhotoEdit {
  focus: PhotoFocus;
  cropped?: Blob;
}

/**
 * A wizard photo after an edit. Framing alone changes only its focal point. A crop makes it a
 * new file under a new id: a stored photo is never rewritten in place, so the cropped copy is
 * uploaded like any new photo and the original leaves the listing with the saved order, exactly
 * as a removed photo does. Nothing touches the server until the seller saves or publishes.
 */
export function applyPhotoEdit(photo: WizardPhoto, edit: PhotoEdit): WizardPhoto {
  if (!edit.cropped) {
    return { ...photo, focus: edit.focus, focusChanged: photo.serverId ? true : undefined };
  }
  const type = edit.cropped.type || 'image/jpeg';
  const file = new File([edit.cropped], `cropped.${type === 'image/png' ? 'png' : 'jpg'}`, {
    type,
  });
  return {
    id: crypto.randomUUID(),
    file,
    position: photo.position,
    previewUrl: URL.createObjectURL(file),
    focus: edit.focus,
  };
}

/** A listing's stored photos, as wizard photos, in their saved order. */
export function serverPhotosToWizard(
  photos: {
    id: string;
    image_url: string;
    thumbnail_url: string | null;
    position: number;
    focal_x?: number | null;
    focal_y?: number | null;
  }[],
): WizardPhoto[] {
  return [...photos]
    .sort((a, b) => a.position - b.position)
    .map((p, index) => ({
      id: `server-${p.id}`,
      serverId: p.id,
      file: null,
      position: index,
      previewUrl: p.thumbnail_url ?? p.image_url,
      fullUrl: p.image_url,
      focus: photoFocus(p),
    }));
}

export async function getWizardPhotos(): Promise<WizardPhoto[]> {
  try {
    const photos = await idbGetAll<WizardPhoto>(STORE_NAME);
    return photos.sort((a, b) => a.position - b.position);
  } catch {
    return [];
  }
}

export async function addWizardPhoto(file: File, position: number): Promise<WizardPhoto> {
  const id = crypto.randomUUID();
  const previewUrl = URL.createObjectURL(file);
  const photo: WizardPhoto = { id, file, position, previewUrl };
  await idbPut(STORE_NAME, photo);
  return photo;
}

/** Keeps a new file's edit (its framing, or its cropped copy) across a refresh. */
export async function saveWizardPhoto(photo: WizardPhoto): Promise<void> {
  if (photo.serverId) return;
  await idbPut(STORE_NAME, photo);
}

export async function removeWizardPhoto(id: string): Promise<void> {
  await idbDelete(STORE_NAME, id);
}

export async function reorderWizardPhotos(photos: WizardPhoto[]): Promise<void> {
  for (let i = 0; i < photos.length; i++) {
    // Stored photos live on the server, not here; their order is saved with the listing.
    if (photos[i].serverId) continue;
    const updated = { ...photos[i], position: i };
    await idbPut(STORE_NAME, updated);
  }
}

export async function clearWizardPhotos(): Promise<void> {
  await idbClear(STORE_NAME);
}
