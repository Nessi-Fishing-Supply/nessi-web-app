import { describe, it, expect, vi, beforeEach } from 'vitest';

const services = vi.hoisted(() => ({
  uploadListingPhoto: vi.fn(),
  setListingPhotoOrder: vi.fn(),
  setListingPhotoFocus: vi.fn(),
}));
vi.mock('@/features/listings/services/listing-photo', () => services);

import { commitWizardPhotos } from '../commit-wizard-photos';
import type { WizardPhoto } from '@/features/listings/stores/wizard-photo-store';

const file = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

beforeEach(() => {
  vi.clearAllMocks();
  let n = 0;
  services.uploadListingPhoto.mockImplementation(async () => ({ photo: { id: `new-${++n}` } }));
  services.setListingPhotoOrder.mockResolvedValue({ photos: [] });
  services.setListingPhotoFocus.mockResolvedValue({ photo: {} });
});

describe('commitWizardPhotos', () => {
  it('uploads only new files and saves the wizard order, stored photos included', async () => {
    const photos: WizardPhoto[] = [
      { id: 'local-a', file: file('a.jpg'), position: 0, previewUrl: 'blob:a' },
      { id: 'server-s1', serverId: 's1', file: null, position: 1, previewUrl: 'http://x/s1' },
      { id: 'local-b', file: file('b.jpg'), position: 2, previewUrl: 'blob:b' },
    ];
    const progress = vi.fn();
    await commitWizardPhotos('draft-1', photos, progress);

    expect(services.uploadListingPhoto).toHaveBeenCalledTimes(2);
    expect(services.uploadListingPhoto).toHaveBeenCalledWith(photos[0].file, 'draft-1');
    expect(services.setListingPhotoOrder).toHaveBeenCalledWith('draft-1', ['new-1', 's1', 'new-2']);
    expect(progress).toHaveBeenCalledWith('Uploading photo 1 of 2...');
  });

  it('still saves the order when nothing new was added, so removed photos are deleted', async () => {
    await commitWizardPhotos('draft-1', [
      { id: 'server-s2', serverId: 's2', file: null, position: 0, previewUrl: 'http://x/s2' },
    ]);
    expect(services.uploadListingPhoto).not.toHaveBeenCalled();
    expect(services.setListingPhotoOrder).toHaveBeenCalledWith('draft-1', ['s2']);
  });

  it('uploads a new file with the framing the seller chose for it', async () => {
    const photos: WizardPhoto[] = [
      {
        id: 'local-a',
        file: file('a.jpg'),
        position: 0,
        previewUrl: 'blob:a',
        focus: { x: 20, y: 80 },
      },
    ];
    await commitWizardPhotos('draft-1', photos);
    expect(services.uploadListingPhoto).toHaveBeenCalledWith(photos[0].file, 'draft-1', {
      x: 20,
      y: 80,
    });
  });

  it('saves a stored photo’s new framing before the order, and only when it changed', async () => {
    const calls: string[] = [];
    services.setListingPhotoFocus.mockImplementation(async () => {
      calls.push('focus');
      return { photo: {} };
    });
    services.setListingPhotoOrder.mockImplementation(async () => {
      calls.push('order');
      return { photos: [] };
    });

    await commitWizardPhotos('draft-1', [
      {
        id: 'server-s1',
        serverId: 's1',
        file: null,
        position: 0,
        previewUrl: 'http://x/s1',
        focus: { x: 0, y: 100 },
        focusChanged: true,
      },
      {
        id: 'server-s2',
        serverId: 's2',
        file: null,
        position: 1,
        previewUrl: 'http://x/s2',
        focus: { x: 10, y: 10 },
      },
    ]);

    expect(services.setListingPhotoFocus).toHaveBeenCalledTimes(1);
    expect(services.setListingPhotoFocus).toHaveBeenCalledWith('draft-1', 's1', { x: 0, y: 100 });
    expect(calls).toEqual(['focus', 'order']);
    expect(services.setListingPhotoOrder).toHaveBeenCalledWith('draft-1', ['s1', 's2']);
  });
});
