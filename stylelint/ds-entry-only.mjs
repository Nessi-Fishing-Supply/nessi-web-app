import stylelint from 'stylelint';
import { exempt, relativeFile } from './design-system-shared.mjs';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'nessi/ds-entry-only';

const messages = ruleMessages(ruleName, {
  entry: (params) =>
    `"${params}": a stylesheet loads the design system through one entry, ` +
    `\`@use '@/styles/ds' as *;\`, which forwards every mixin. Do not reach into src/styles/ ` +
    `(and never load tokens.scss: it would emit a second copy of every token into this chunk).`,
  tokens: () => `tokens.scss is emitted once, by globals.scss. Nothing else may load it.`,
});

const meta = { url: 'docs/audits/2026-12-03-style-refactor-handoff.md' };

const rule = (primary) => (root, result) => {
  const valid = validateOptions(result, ruleName, { actual: primary, possible: [true, false] });
  if (!valid || !primary) return;

  const relative = relativeFile(root);
  if (!relative) return;

  root.walkAtRules(/^(use|import|forward)$/, (at) => {
    const target = at.params.match(/['"]([^'"]+)['"]/)?.[1] ?? at.params;

    if (relative.startsWith('src/styles/')) {
      // Inside the design system, files reach each other freely; only the token emission is guarded.
      if (/(^|\/)tokens$/.test(target) && relative !== 'src/styles/globals.scss') {
        report({ result, ruleName, node: at, message: messages.tokens() });
      }
      return;
    }

    if (exempt(relative)) return;
    if (target.startsWith('sass:')) return;
    if (target === '@/styles/ds') return;
    report({ result, ruleName, node: at, message: messages.entry(at.params) });
  });
};

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;

export default createPlugin(ruleName, rule);
