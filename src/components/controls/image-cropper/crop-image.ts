export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropOutput {
  /** The file's MIME type. WebP by default; a browser that cannot encode it writes PNG. */
  type?: string;
  /** Encoder quality, 0–1. */
  quality?: number;
  /** Scale the crop down so neither edge is longer than this. Never scales up. */
  maxEdge?: number;
}

/** The pixel size of a cropped image once `maxEdge` is applied. */
export function croppedSize(area: Pick<CropArea, 'width' | 'height'>, maxEdge?: number) {
  const width = Math.max(1, Math.round(area.width));
  const height = Math.max(1, Math.round(area.height));
  const longest = Math.max(width, height);
  if (!maxEdge || longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Crops an image using canvas and returns the result as a Blob.
 * Works with both object URLs and remote URLs (if CORS allows).
 */
export default async function cropImage(
  imageSrc: string,
  cropArea: CropArea,
  { type = 'image/webp', quality = 0.9, maxEdge }: CropOutput = {},
): Promise<Blob> {
  const image = await loadImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Couldn’t get canvas context');
  }

  const size = croppedSize(cropArea, maxEdge);
  canvas.width = size.width;
  canvas.height = size.height;

  ctx.drawImage(
    image,
    cropArea.x,
    cropArea.y,
    cropArea.width,
    cropArea.height,
    0,
    0,
    size.width,
    size.height,
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Canvas toBlob failed'));
        }
      },
      type,
      quality,
    );
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}
