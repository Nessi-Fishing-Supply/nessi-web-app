'use client';

import { useCallback, useState } from 'react';

export type NearMeStatus = 'idle' | 'locating' | 'found' | 'failed';

/**
 * Browse's "Use my location": the personalization feature's location flow, loaded when it is
 * first pressed.
 *
 * It is `useLocateMe({ save: true })` in everything but where the code lives: the same
 * `locateVisitor` (the only call to the browser's geolocation, which resolves the state on the
 * device and rounds the position), the same line for each outcome (`locateMessage`) and the
 * same save into the preference cookie (`saveLocation`). It imports them on demand because a
 * static import of that hook brings the personalization module graph with it (the state
 * outlines, about 21 KB gzipped, and the fishing-style table) into the first-load JavaScript of
 * every results page, for a button most visits never press.
 *
 * Wire `locate` to a press and nothing else: it is what raises the browser's permission prompt.
 * It never throws; `message` is one line for whichever way it ended.
 */
export function useNearMe() {
  const [status, setStatus] = useState<NearMeStatus>('idle');
  const [message, setMessage] = useState('');
  /** The state the visitor was found in, once they have been. */
  const [state, setState] = useState<string | null>(null);

  const locate = useCallback(async () => {
    setStatus('locating');
    setMessage('');
    try {
      const [{ locateVisitor, locateMessage }, { saveLocation }] = await Promise.all([
        import('@/features/personalization/utils/locate'),
        import('@/features/personalization/hooks/use-locate-me'),
      ]);
      const result = await locateVisitor();
      if (!result.ok) {
        setStatus('failed');
        setMessage(locateMessage(result));
        return;
      }
      await saveLocation(result.location);
      setState(result.location.state);
      setMessage('');
      setStatus('found');
    } catch {
      // The location was found and the save (or the code that does it) did not arrive.
      setStatus('failed');
      setMessage('We found you but could not save it. Try again.');
    }
  }, []);

  /** Put the last outcome's line away, once the visitor has moved on to something else. */
  const dismiss = useCallback(() => {
    setStatus((current) => (current === 'failed' ? 'idle' : current));
    setMessage('');
  }, []);

  return { status, message, state, locate, dismiss, isLocating: status === 'locating' };
}
