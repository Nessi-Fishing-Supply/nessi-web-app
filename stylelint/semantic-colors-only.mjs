import stylelint from 'stylelint';
import { exempt, inInteraction, relativeFile } from './design-system-shared.mjs';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'nessi/semantic-colors-only';

const messages = ruleMessages(ruleName, {
  raw: (token) =>
    `"${token}" is a raw palette step. Components read the semantic tier — --text-*, ` +
    `--surface-*, --border-*, --fill-* (src/styles/tokens.scss, tier 2) — so a role can change ` +
    `color in one place. The mapping is in docs/audits/2026-12-03-style-refactor-handoff.md.`,
});

const meta = { url: 'docs/audits/2026-12-03-style-refactor-handoff.md' };

const RAW_PALETTE =
  /var\(\s*(--color-(?:primary|accent|surface|destructive|neutral|success|warning|error|info)-\d+|--color-white)\b/g;

const rule = (primary) => (root, result) => {
  const valid = validateOptions(result, ruleName, { actual: primary, possible: [true, false] });
  if (!valid || !primary) return;

  const relative = relativeFile(root);
  // src/styles/ is the design system itself: it is where palette steps become roles.
  if (exempt(relative) || relative.startsWith('src/styles/')) return;

  root.walkDecls((decl) => {
    if (inInteraction(decl)) return; // owned by the interaction system
    for (const match of decl.value.matchAll(RAW_PALETTE)) {
      report({ result, ruleName, node: decl, word: match[1], message: messages.raw(match[1]) });
    }
  });
};

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;

export default createPlugin(ruleName, rule);
