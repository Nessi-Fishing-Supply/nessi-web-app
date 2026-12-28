import {
  setListingPhotoFocus,
  setListingPhotoOrder,
  uploadListingPhoto,
} from '@/features/listings/services/listing-photo';
import type { WizardPhoto } from '@/features/listings/stores/wizard-photo-store';

/**
 * Write the wizard's photos to a listing: upload the new files, then save the whole order — the
 * stored photos the seller kept, wherever they moved — which also deletes the ones they removed.
 * The order is always saved, even with nothing new, because a removal is only a change of order.
 *
 * Framing travels with it: a new file is uploaded with its focal point (so its thumbnail is cut
 * around it), and a stored photo the seller re-framed here is saved before the order is, so the
 * cover the order names already has its new thumbnail. A photo cropped in the editor is a new
 * file like any other; the stored photo it replaced is simply absent from the order.
 */
export async function commitWizardPhotos(
  listingId: string,
  photos: WizardPhoto[],
  onProgress?: (message: string) => void,
): Promise<void> {
  const newCount = photos.filter((p) => !p.serverId && p.file).length;
  const order: string[] = [];
  let uploaded = 0;

  for (const photo of photos) {
    if (photo.serverId) {
      if (photo.focusChanged && photo.focus) {
        await setListingPhotoFocus(listingId, photo.serverId, photo.focus);
      }
      order.push(photo.serverId);
      continue;
    }
    if (!photo.file) continue;
    uploaded += 1;
    onProgress?.(`Uploading photo ${uploaded} of ${newCount}...`);
    const { photo: stored } = photo.focus
      ? await uploadListingPhoto(photo.file, listingId, photo.focus)
      : await uploadListingPhoto(photo.file, listingId);
    order.push(stored.id);
  }

  await setListingPhotoOrder(listingId, order);
}
