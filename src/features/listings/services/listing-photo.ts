import { patch, post, put } from '@/libs/fetch';
import { FetchError } from '@/libs/fetch-error';
import useContextStore from '@/features/context/stores/context-store';
import type { ListingPhoto, UploadResult } from '../types/listing-photo';
import type { PhotoFocus } from '../utils/photo-focus';

const UPLOAD_URL = '/api/listings/upload';
const DELETE_URL = '/api/listings/upload/delete';

/** Uploads a new photo; `focus` is where the seller framed it before saving (else the center). */
export const uploadListingPhoto = async (
  file: File,
  listingId: string,
  focus?: PhotoFocus | null,
): Promise<UploadResult> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('listingId', listingId);
  if (focus) {
    formData.append('focalX', String(focus.x));
    formData.append('focalY', String(focus.y));
  }
  return post<UploadResult>(UPLOAD_URL, formData);
};

/** Saves a stored photo's focal point (`PATCH /api/listings/[id]/photos/[photoId]`). */
export const setListingPhotoFocus = async (
  listingId: string,
  photoId: string,
  focus: PhotoFocus,
): Promise<{ photo: ListingPhoto }> =>
  patch<{ photo: ListingPhoto }>(`/api/listings/${listingId}/photos/${photoId}`, {
    focal_x: focus.x,
    focal_y: focus.y,
  });

export const deleteListingPhoto = async (
  imageUrl: string,
  thumbnailUrl: string,
): Promise<{ success: boolean }> => {
  const { activeContext } = useContextStore.getState();
  const contextHeader = activeContext.type === 'member' ? 'member' : `shop:${activeContext.shopId}`;

  const res = await fetch(DELETE_URL, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'X-Nessi-Context': contextHeader,
    },
    body: JSON.stringify({ imageUrl, thumbnailUrl }),
  });

  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const errorData = await res.json();
      if (errorData.error) message = errorData.error;
      else if (errorData.message) message = errorData.message;
    } catch {
      // Response body is not JSON — use default message
    }
    throw new FetchError(message, res.status);
  }

  return res.json();
};

/** The listing's final photo order; photos left out are deleted (`PUT /api/listings/[id]/photos`). */
export const setListingPhotoOrder = async (
  listingId: string,
  order: string[],
): Promise<{ photos: ListingPhoto[] }> =>
  put<{ photos: ListingPhoto[] }>(`/api/listings/${listingId}/photos`, { order });
