import { idbGetAll, idbPut, idbDelete, idbClear } from '@/libs/indexed-db';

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
}

/** A listing's stored photos, as wizard photos, in their saved order. */
export function serverPhotosToWizard(
  photos: { id: string; image_url: string; thumbnail_url: string | null; position: number }[],
): WizardPhoto[] {
  return [...photos]
    .sort((a, b) => a.position - b.position)
    .map((p, index) => ({
      id: `server-${p.id}`,
      serverId: p.id,
      file: null,
      position: index,
      previewUrl: p.thumbnail_url ?? p.image_url,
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
