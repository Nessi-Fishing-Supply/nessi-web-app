import { TIME_ZONE_COOKIE } from '@/features/shared/utils/dates';
import { EARLY_ACTION_SCRIPT } from './capture-script';

/**
 * Records the browser's IANA zone in a cookie, so the next server render paints dates in the
 * viewer's own day (`ViewerTimeZoneProvider`). Written only when it changes; a year, lax, no
 * secrets in it.
 */
const TIME_ZONE_SCRIPT = `(function(){try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone;var n='${TIME_ZONE_COOKIE}=';if(z&&document.cookie.indexOf(n+encodeURIComponent(z))===-1){document.cookie=n+encodeURIComponent(z)+';path=/;max-age=31536000;samesite=lax'+(location.protocol==='https:'?';secure':'');}}catch(e){}})();`;

/** Everything the document head runs before the app's JavaScript (`RootDocument`). */
export const HEAD_SCRIPT = `${EARLY_ACTION_SCRIPT}${TIME_ZONE_SCRIPT}`;
