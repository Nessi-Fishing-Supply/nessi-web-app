/**
 * Shared by the design-system guards: nessi/no-literal-values, nessi/semantic-colors-only and
 * nessi/ds-entry-only (plus scripts/check-unused-tokens.mjs and scripts/check-dead-classes.mjs).
 *
 * Every stylesheet under src/ is held to the rules. There is no exemption list: the refactor's
 * baseline was emptied and deleted in Wave 7. The only files the guards skip are the token library
 * itself (the one place literals live) and anything outside src/.
 */

/** Repo-relative path of the file a stylelint root belongs to, or null. */
export function relativeFile(root) {
  const file = root.source?.input?.file;
  if (!file) return null;
  return file.split(`${process.cwd()}/`).pop() ?? file;
}

/** True when the guards should skip this file: not under src/, or the token library. */
export function exempt(relative) {
  if (!relative || !relative.startsWith('src/')) return true;
  return relative === 'src/styles/tokens.scss';
}

export function inAtRule(node, test) {
  for (let parent = node.parent; parent && parent.type !== 'root'; parent = parent.parent) {
    if (parent.type === 'atrule' && test(parent)) return true;
  }
  return false;
}
