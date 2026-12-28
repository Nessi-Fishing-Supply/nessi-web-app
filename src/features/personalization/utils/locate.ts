import type { LatLng } from '@/features/personalization/config/state-geo';
import { coarsePosition } from '@/features/personalization/utils/geo';
import { stateName } from '@/features/personalization/utils/summary';

/** Why "Use My Location" did not produce a place. Every one falls back to choosing a state. */
export type LocateFailure = 'unsupported' | 'denied' | 'unavailable' | 'timeout' | 'outside';

export type FoundLocation = {
  state: string;
  /** Already rounded to one decimal place. The precise fix never leaves `locateVisitor`. */
  near: LatLng;
};

export type LocateResult =
  | { ok: true; location: FoundLocation }
  | { ok: false; reason: LocateFailure };

/** Low accuracy is all a state needs, and it answers fast without waking the GPS. */
const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 10 * 60 * 1000,
};

/**
 * Ask the browser where the visitor is and turn the answer into a state, entirely on the device.
 *
 * **Call it only from a press.** This is what raises the browser's permission prompt, and a
 * browser lets a site ask once: a prompt fired on page load is mostly denied, and a denial cannot
 * be asked again. Nothing in this feature calls it on its own.
 *
 * It never rejects. Each way it can fail is a `reason`, so a caller has no path that ends in an
 * unhandled error: no geolocation or an insecure page (`unsupported`), the visitor said no
 * (`denied`), the device had no fix (`unavailable`), no answer in ten seconds (`timeout`), or a
 * position that is not in the United States (`outside`).
 *
 * The state is resolved from the precise fix, in memory; what is returned, and so all that can be
 * stored or sent anywhere, is the position rounded to one decimal place.
 */
export function locateVisitor(): Promise<LocateResult> {
  return new Promise((resolve) => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.geolocation ||
      (typeof window !== 'undefined' && window.isSecureContext === false)
    ) {
      resolve({ ok: false, reason: 'unsupported' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const precise = { lat: coords.latitude, lng: coords.longitude };
        // On demand: the outlines are only needed once someone has actually shared a position.
        import('@/features/personalization/utils/state-at')
          .then(({ stateForCoordinates }) => {
            const state = stateForCoordinates(precise);
            resolve(
              state
                ? { ok: true, location: { state, near: coarsePosition(precise) } }
                : { ok: false, reason: 'outside' },
            );
          })
          .catch(() => resolve({ ok: false, reason: 'unavailable' }));
      },
      (error) => {
        const reason: LocateFailure =
          error.code === 1 ? 'denied' : error.code === 3 ? 'timeout' : 'unavailable';
        resolve({ ok: false, reason });
      },
      GEOLOCATION_OPTIONS,
    );
  });
}

const FAILURE_MESSAGES: Record<LocateFailure, string> = {
  unsupported: 'Location is not available in this browser. Pick your state instead.',
  denied: 'No problem. Pick your state instead.',
  unavailable: 'We could not get a location from this device. Pick your state instead.',
  timeout: 'That took too long. Pick your state instead.',
  outside: 'That does not look like the United States. Pick the state you fish in.',
};

/** One calm line for each way locating can end. */
export function locateMessage(result: LocateResult): string {
  return result.ok
    ? `Near ${stateName(result.location.state)}. Not right? Pick your state instead.`
    : FAILURE_MESSAGES[result.reason];
}
