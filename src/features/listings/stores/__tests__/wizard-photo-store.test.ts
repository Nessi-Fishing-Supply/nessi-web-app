import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/indexed-db', () => ({
  idbGetAll: vi.fn(),
  idbPut: vi.fn(),
  idbDelete: vi.fn(),
  idbClear: vi.fn(),
}));

import { idbPut } from '@/libs/indexed-db';
import {
  applyPhotoEdit,
  saveWizardPhoto,
  serverPhotosToWizard,
  wizardPhotoPreviewUrl,
  type WizardPhoto,
} from '../wizard-photo-store';

const stored: WizardPhoto = {
  id: 'server-p1',
  serverId: 'p1',
  file: null,
  position: 2,
  previewUrl: 'http://s/thumbs/p1.webp',
  fullUrl: 'http://s/p1.webp',
};

const local: WizardPhoto = {
  id: 'local-1',
  file: new File(['x'], 'reel.jpg', { type: 'image/jpeg' }),
  position: 0,
  previewUrl: 'blob:local-1',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:new'),
    revokeObjectURL: vi.fn(),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('applyPhotoEdit', () => {
  it('re-frames a stored photo in place and marks it to be saved', () => {
    const next = applyPhotoEdit(stored, { focus: { x: 20, y: 80 } });
    expect(next).toEqual({ ...stored, focus: { x: 20, y: 80 }, focusChanged: true });
  });

  it('re-frames a new file without marking it: its framing goes up with the upload', () => {
    const next = applyPhotoEdit(local, { focus: { x: 0, y: 100 } });
    expect(next.id).toBe('local-1');
    expect(next.file).toBe(local.file);
    expect(next.focus).toEqual({ x: 0, y: 100 });
    expect(next.focusChanged).toBeUndefined();
  });

  it('turns a cropped stored photo into a new file in the same place', () => {
    const cropped = new Blob(['c'], { type: 'image/jpeg' });
    const next = applyPhotoEdit(stored, { focus: { x: 50, y: 30 }, cropped });
    // No serverId: the saved order drops the original, exactly as a removed photo.
    expect(next.serverId).toBeUndefined();
    expect(next.id).not.toBe(stored.id);
    expect(next.position).toBe(2);
    expect(next.file).toBeInstanceOf(File);
    expect(next.file?.type).toBe('image/jpeg');
    expect(next.previewUrl).toBe('blob:new');
    expect(next.focus).toEqual({ x: 50, y: 30 });
  });
});

describe('wizardPhotoPreviewUrl', () => {
  it('is the stored thumbnail until the photo is re-framed, then the whole photo', () => {
    expect(wizardPhotoPreviewUrl(stored)).toBe('http://s/thumbs/p1.webp');
    expect(wizardPhotoPreviewUrl({ ...stored, focus: { x: 1, y: 1 }, focusChanged: true })).toBe(
      'http://s/p1.webp',
    );
    expect(wizardPhotoPreviewUrl(local)).toBe('blob:local-1');
  });
});

describe('serverPhotosToWizard', () => {
  it('carries each stored photo’s framing and whole-photo URL, in saved order', () => {
    const photos = serverPhotosToWizard([
      { id: 'b', image_url: 'http://s/b.webp', thumbnail_url: null, position: 1 },
      {
        id: 'a',
        image_url: 'http://s/a.webp',
        thumbnail_url: 'http://s/thumbs/a.webp',
        position: 0,
        focal_x: 10,
        focal_y: 90,
      },
    ]);
    expect(photos.map((p) => p.serverId)).toEqual(['a', 'b']);
    expect(photos[0].focus).toEqual({ x: 10, y: 90 });
    expect(photos[0].fullUrl).toBe('http://s/a.webp');
    expect(photos[0].previewUrl).toBe('http://s/thumbs/a.webp');
    expect(photos[1].focus).toBeUndefined();
  });
});

describe('saveWizardPhoto', () => {
  it('keeps a new file’s edit, and never writes a stored photo to the browser', async () => {
    await saveWizardPhoto({ ...local, focus: { x: 5, y: 5 } });
    expect(idbPut).toHaveBeenCalledTimes(1);
    await saveWizardPhoto(stored);
    expect(idbPut).toHaveBeenCalledTimes(1);
  });
});
