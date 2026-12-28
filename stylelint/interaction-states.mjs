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
  fieldFocus: (prop) =>
    `A hand-written "${prop}" in a field's focus rule. An input, select or text area focuses ` +
    `with @include field-focus (src/styles/mixins/interaction.scss): the border takes the ring ` +
    `color and one opaque ring hugs it. A plain outline on top of that draws a second ring.`,
  fieldRadius: () =>
    `A field's corner radius changes on focus. A field keeps its resting radius in every state; ` +
    `the field-focus ring follows it.`,
  deprecated: (token) =>
    `${token} is deprecated (it used to be "all"). Use @include motion(control | surface | media).`,
});

const meta = { url: 'docs/audits/2026-12-03-hover-interaction-audit.md' };

const TRANSITION_PROPS = new Set(['transition', 'transition-property']);
const EASING_PROPS = new Set(['transition', 'transition-timing-function']);

const RAW_EASING =
  /\b(?:ease-in-out|ease-in|ease-out|ease|linear|step-start|step-end)\b|\bcubic-bezier\(|\bsteps\(/;

const FOCUS_SELECTOR = /:focus(?:-visible|-within)?\b|\.focused\b/;

/** An input, select or text area: the element, a class naming one, or a field-mixin host. */
const FIELD_SELECTOR =
  /(?:^|[\s,>+~(&])(?:input|select|textarea)\b|\.[\w-]*(?:input|select|textarea|composer)[\w-]*/i;
const FIELD_MIXIN = /^(?:field-shell|field-border|field-focus)\b/;
/** A checkbox, radio or switch is a control: it takes the plain ring, never the field focus. */
const CHOICE_SELECTOR = /checkbox|radio|switch|toggle/i;

/** Does focus land on the element this rule styles (not a sibling or a `:has()` descendant)? */
function focusesSubject(selector) {
  return selector.split(',').some((part) => {
    const bare = part.replace(/:(?:has|not)\([^)]*\)/g, '');
    const last =
      bare
        .trim()
        .split(/\s*[>+~]\s*|\s+/)
        .pop() ?? '';
    return FOCUS_SELECTOR.test(last);
  });
}

function isFieldRule(node) {
  if (FIELD_SELECTOR.test(node.selector.replace(/\/\*[^]*?\*\//g, ''))) return true;
  return (node.nodes ?? []).some(
    (child) =>
      child.type === 'atrule' && child.name === 'include' && FIELD_MIXIN.test(child.params),
  );
}

/** The nearest enclosing focus rule, when it (or a rule around it) is a field. */
function fieldFocusRule(decl) {
  let focusRule = null;
  let field = false;
  let parent = decl.parent;
  while (parent && parent.type !== 'root') {
    if (parent.type === 'rule') {
      if (CHOICE_SELECTOR.test(parent.selector)) return null;
      if (!focusRule && FOCUS_SELECTOR.test(parent.selector)) {
        if (!focusesSubject(parent.selector)) return null;
        focusRule = parent;
      }
      if (isFieldRule(parent)) field = true;
    }
    parent = parent.parent;
  }
  return focusRule && field ? focusRule : null;
}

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
        if (parent.type === 'rule' && FOCUS_SELECTOR.test(parent.selector)) {
          report({ result, ruleName, node: decl, message: messages.focusGlow() });
          break;
        }
        parent = parent.parent;
      }
    }

    if (!isMixinsFile && prop === 'border-radius' && fieldFocusRule(decl)) {
      report({ result, ruleName, node: decl, message: messages.fieldRadius() });
    }

    if (
      !isMixinsFile &&
      (prop === 'box-shadow' || prop.startsWith('outline')) &&
      value.trim() !== 'none' &&
      fieldFocusRule(decl)
    ) {
      report({
        result,
        ruleName,
        node: decl,
        word: decl.prop,
        message: messages.fieldFocus(decl.prop),
      });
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
