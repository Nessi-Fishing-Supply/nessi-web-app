'use client';

import { useCallback, useState } from 'react';
import { patch } from '@/libs/fetch';
import {
  locateMessage,
  locateVisitor,
  type FoundLocation,
  type LocateFailure,
} from '@/features/personalization/utils/locate';

export const LOCATION_ENDPOINT = '/api/personalization/preferences';

/**
 * Save a found location into the preference cookie, keeping whatever else the visitor chose. The
 * server validates and rounds it again, then answers with `Set-Cookie`. Rejects if the request
 * fails. Refresh the route afterwards to render with it.
 */
export function saveLocation(location: FoundLocation): Promise<unknown> {
  return patch(LOCATION_ENDPOINT, { state: location.state, near: location.near });
}

export type LocateStatus = 'idle' | 'locating' | 'found' | 'unsaved' | LocateFailure;

interface UseLocateMeOptions {
  /**
   * Save the location to the cookie as soon as it is found (Browse's "Near me"). Off by default:
   * the picker keeps it in its draft and saves everything together.
   */
  save?: boolean;
  onFound?: (location: FoundLocation) => void;
}

/**
 * The "Use My Location" action: ask the browser, resolve the state on the device, optionally save.
 *
 * Wire `locate` to a button's press and nothing else (see `locateVisitor`). `status` drives the
 * button (`aria-busy` while `locating`) and `message` is one line for a `role="status"` region:
 * where the visitor is, or why the manual choice is the way forward. It never throws and never
 * asks on its own; after a failure the button simply stays available.
 */
export function useLocateMe({ save = false, onFound }: UseLocateMeOptions = {}) {
  const [status, setStatus] = useState<LocateStatus>('idle');
  const [message, setMessage] = useState('');
  const [location, setLocation] = useState<FoundLocation | null>(null);

  const locate = useCallback(async () => {
    setStatus('locating');
    setMessage('');
    const result = await locateVisitor();
    if (!result.ok) {
      setStatus(result.reason);
      setMessage(locateMessage(result));
      return;
    }
    if (save) {
      try {
        await saveLocation(result.location);
      } catch {
        setStatus('unsaved');
        setMessage('We found you but could not save it. Try again.');
        return;
      }
    }
    setLocation(result.location);
    setStatus('found');
    setMessage(locateMessage(result));
    onFound?.(result.location);
  }, [save, onFound]);

  /** Forget the last outcome, for when the visitor chooses by hand instead. */
  const reset = useCallback(() => {
    setStatus('idle');
    setMessage('');
    setLocation(null);
  }, []);

  return { status, message, location, locate, reset, isLocating: status === 'locating' };
}
