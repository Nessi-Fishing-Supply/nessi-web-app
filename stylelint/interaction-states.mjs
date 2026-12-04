import stylelint from 'stylelint';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'nessi/interaction-states';

const MIXINS_FILE = 'src/styles/mixins/interaction.scss';

const messages = ruleMessages(ruleName, {
  hover: () =>
    `Hand-written ":hover". Hover goes through src/styles/mixins/interaction.scss — @include ` +
    `hover / interactive-fill / interactive-tint / interactive-surface / link-underline / ` +
    `ink-step / field-border / hover-from — so it is gated on (hover: hover), skips disabled, ` +
    `busy and selected controls, and uses the state tokens.`,
  all: (prop) =>
    `"${prop}: all" animates layout and the focus outline along with the state. Name the ` +
    `properties, or use @include motion(control | surface | media).`,
  easing: (prop, word) =>
    `"${prop}" carries the raw easing "${word}". Use var(--ease-standard) (every state change) or ` +
    `var(--ease-exit) (dismissals), or @include motion().`,
  invalid: (prop) =>
    `"${prop}" puts a property name in front of a --transition-* composite, which already names ` +
    `its own properties: the declaration is invalid and the browser drops it. Use ` +
    `@include motion(), or write "<property> var(--motion-*) var(--ease-standard)".`,
  focusGlow: () =>
    `A hand-written focus glow (--shadow-focus-* in a :focus rule). A field's focus is ` +
    `@include field-focus; a control's is the ring (@include focus-ring, or the global one); a ` +
    `control on a photo takes @include focus-ring-on-photo — all in ` +
    `src/styles/mixins/interaction.scss, so every field and control focuses the same way.`,
  deprecated: (token) =>
    `${token} is deprecated (it used to be "all"). Use @include motion(control | surface | media).`,
});

const meta = { url: 'docs/audits/2026-12-03-hover-interaction-audit.md' };

const TRANSITION_PROPS = new Set(['transition', 'transition-property']);
const EASING_PROPS = new Set(['transition', 'transition-timing-function']);

const RAW_EASING =
  /\b(?:ease-in-out|ease-in|ease-out|ease|linear|step-start|step-end)\b|\bcubic-bezier\(|\bsteps\(/;

/** Drop `var(...)` (custom property names contain words like `ease`) and comments. */
function stripVars(value) {
  return value.replace(/var\([^)]*\)/g, ' ').replace(/\/\*[^]*?\*\//g, ' ');
}

const rule = (primary) => (root, result) => {
  const valid = validateOptions(result, ruleName, { actual: primary, possible: [true, false] });
  if (!valid || !primary) return;

  const file = root.source?.input?.file ?? '';
  const relative = file.split(`${process.cwd()}/`).pop() ?? file;
  const isMixinsFile = relative.endsWith(MIXINS_FILE);

  if (!isMixinsFile) {
    root.walkRules((node) => {
      const selector = node.selector.replace(/\/\*[^]*?\*\//g, '');
      if (/:hover\b/.test(selector)) {
        report({ result, ruleName, node, word: ':hover', message: messages.hover() });
      }
    });
  }

  root.walkDecls((decl) => {
    const prop = decl.prop.toLowerCase();
    if (prop.startsWith('--')) return;
    const value = decl.value;

    if (!isMixinsFile && prop === 'box-shadow' && /--shadow-focus-/.test(value)) {
      let parent = decl.parent;
      while (parent && parent.type !== 'root') {
        if (
          parent.type === 'rule' &&
          /:focus(?:-visible|-within)?\b|\.focused\b/.test(parent.selector)
        ) {
          report({ result, ruleName, node: decl, message: messages.focusGlow() });
          break;
        }
        parent = parent.parent;
      }
    }

    if (TRANSITION_PROPS.has(prop) && /(^|[\s,])all(?=[\s,]|$)/.test(stripVars(value))) {
      report({ result, ruleName, node: decl, word: 'all', message: messages.all(decl.prop) });
    }

    if (EASING_PROPS.has(prop)) {
      const match = stripVars(value).match(RAW_EASING);
      if (match) {
        report({
          result,
          ruleName,
          node: decl,
          word: match[0],
          message: messages.easing(decl.prop, match[0]),
        });
      }
    }

    if (prop === 'transition') {
      if (/[a-z-]+\s+var\(--transition-/i.test(value)) {
        report({ result, ruleName, node: decl, message: messages.invalid(decl.prop) });
      }
      const deprecated = value.match(/--transition-(?:basic|smooth|bounce)\b/);
      if (deprecated) {
        report({
          result,
          ruleName,
          node: decl,
          word: deprecated[0],
          message: messages.deprecated(deprecated[0]),
        });
      }
    }
  });
};

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;

export default createPlugin(ruleName, rule);
