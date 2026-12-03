/**
 * Shared by the design-system guards: nessi/no-literal-values, nessi/semantic-colors-only and
 * nessi/ds-entry-only (plus scripts/check-unused-tokens.mjs and scripts/check-dead-classes.mjs).
 *
 * The baseline (`stylelint/design-system-baseline.json`) lists the stylesheets the style refactor
 * has NOT migrated yet. The guards skip them; every other stylesheet is held to the rules. Each
 * feature wave deletes its files from the list as it migrates them, until the list is empty and
 * the guards cover everything (docs/audits/2026-12-03-style-refactor-handoff.md).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASELINE_PATH = fileURLToPath(new URL('./design-system-baseline.json', import.meta.url));

let cache = null;

export function baseline() {
  if (!cache) {
    const raw = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
    cache = {
      files: new Set(raw.files ?? []),
      pendingTokens: new Set(raw.pendingTokens ?? []),
      raw,
    };
  }
  return cache;
}

/** Repo-relative path of the file a stylelint root belongs to, or null. */
export function relativeFile(root) {
  const file = root.source?.input?.file;
  if (!file) return null;
  return file.split(`${process.cwd()}/`).pop() ?? file;
}

/** True when the guards should skip this file: not under src/, the token library, or baselined. */
export function exempt(relative) {
  if (!relative || !relative.startsWith('src/')) return true;
  if (relative === 'src/styles/tokens.scss') return true;
  return baseline().files.has(relative);
}

/** The interaction-system's territory: hover, press, focus and state motion. Not ours to police. */
const INTERACTION_SELECTOR =
  /:(hover|active|focus|focus-visible|focus-within)\b|\[aria-pressed|\[data-pressed/;
const INTERACTION_INCLUDE =
  /^(hover|hover-from|focus-from|pressed|motion|interactive-[\w-]+|link-underline|ink-step|field-border|media-zoom|reveal|focus-ring|disabled-state)\b/;

export function inInteraction(node) {
  for (let parent = node.parent; parent && parent.type !== 'root'; parent = parent.parent) {
    if (parent.type === 'rule' && INTERACTION_SELECTOR.test(parent.selector)) return true;
    if (parent.type === 'atrule' && parent.name === 'include') {
      if (INTERACTION_INCLUDE.test(parent.params)) return true;
    }
  }
  return false;
}

export function inAtRule(node, test) {
  for (let parent = node.parent; parent && parent.type !== 'root'; parent = parent.parent) {
    if (parent.type === 'atrule' && test(parent)) return true;
  }
  return false;
}

/**
 * Text of the comment above a node. For a custom-property definition the walk passes over the
 * run of custom properties above it, so one comment can cite the DS for a block of them.
 */
export function precedingComment(node) {
  let prev = node.prev();
  while (prev && prev.type === 'decl' && prev.prop.startsWith('--')) prev = prev.prev();
  return prev && prev.type === 'comment' ? prev.text : '';
}
