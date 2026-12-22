/**
 * Whether `/dev/components` renders the component library.
 *
 * Always in development. In a production build only when the build set
 * `NEXT_PUBLIC_COMPONENT_LIBRARY=1`, which `pnpm demo:build` does so a walkthrough served by
 * `next start` can show it. A deployed build never sets it, so the page stays "Not available"
 * there.
 */
export function isComponentLibraryEnabled(
  nodeEnv: string | undefined,
  flag: string | undefined,
): boolean {
  return nodeEnv !== 'production' || flag === '1';
}
