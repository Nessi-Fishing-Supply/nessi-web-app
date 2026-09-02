import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * `false` during SSR and hydration, `true` once the component has mounted on the client.
 * The Navbar/SideNav idiom, extracted: gate auth-, context- and storage-dependent markup behind it
 * (with a fixed-size placeholder) so server and client HTML always match.
 */
export function useIsMounted(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
