import stylelint from 'stylelint';
import {
  exempt,
  inAtRule,
  inInteraction,
  precedingComment,
  relativeFile,
} from './design-system-shared.mjs';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'nessi/no-literal-values';

const HANDOFF = 'docs/audits/2026-12-03-style-refactor-handoff.md';

const messages = ruleMessages(ruleName, {
  literal: (prop, literal) =>
    `"${prop}: … ${literal} …" is a hard-coded design value. Every value comes from ` +
    `src/styles/tokens.scss: use the token (the mapping table is in ${HANDOFF}), or add one there.`,
  unitless: (prop, literal) =>
    `"${prop}: ${literal}" is a hard-coded value. Use a token: --line-height-*, --opacity-*, ` +
    `--z-{tier} / --z-local-*, or the line-clamp() mixin.`,
  radius: () => `"border-radius: 50%" is a literal. Use var(--radius-circle).`,
});

const meta = { url: HANDOFF };

/**
 * Lengths that are geometry, not design values (the allowlist in the style architecture audit,
 * B1). Everything else with a unit is a literal.
 */
const VIEWPORT_UNITS = new Set(['vh', 'vw', 'dvh', 'svh', 'lvh']);

/** Properties whose bare numbers are design values. */
const UNITLESS_GUARDED = new Set([
  'z-index',
  'opacity',
  'line-height',
  '-webkit-line-clamp',
  'line-clamp',
]);

/** Remove var(), env(), url(), strings and color functions — none of them is a literal here. */
function strip(value) {
  let out = value
    .replace(/url\(\s*(?:"[^"]*"|'[^']*'|[^)]*)\)/gi, ' ')
    .replace(/"[^"]*"|'[^']*'/g, ' ');
  // Innermost-first, so nested calls (`var(--a, var(--b))`, `color-mix(… var(--x) 8% …)`) unwind.
  for (let i = 0; i < 8; i += 1) {
    const next = out.replace(
      /\b(var|env|rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix|color)\([^()]*\)/gi,
      ' TOKEN ',
    );
    if (next === out) break;
    out = next;
  }
  return out;
}

function literalsIn(prop, rawValue) {
  const value = strip(rawValue);
  const found = [];
  const pattern = /(?<![\w#.-])(-?\d*\.?\d+)([a-z%]+)?(?![\w(])/gi;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    const number = parseFloat(match[1]);
    const unit = (match[2] ?? '').toLowerCase();
    const before = value.slice(0, match.index);
    const inFunction = (name) => new RegExp(`\\b${name}\\([^()]*$`, 'i').test(before);

    if (number === 0) continue;
    if (unit === 'ms' || unit === 's') continue; // durations: nessi/no-raw-design-values
    if (unit === 'fr' || unit === 'deg' || unit === 'turn') continue; // grid fractions, rotations
    if (unit === '') {
      if (UNITLESS_GUARDED.has(prop)) {
        if (prop === 'z-index' && Math.abs(number) <= 1 && Number.isInteger(number)) continue;
        if (prop === 'opacity' && (number === 1 || number === 0)) continue;
        found.push({ literal: match[0], unitless: true });
      }
      continue; // flex factors, grid lines, scale(), multipliers inside calc()
    }
    if (unit === '%') {
      if (prop === 'opacity') {
        if (number === 100) continue;
        found.push({ literal: match[0], unitless: true });
        continue;
      }
      if (Math.abs(number) === 100) continue;
      if (Math.abs(number) === 50 && !/radius$/.test(prop)) continue;
      if (inFunction('translate[XYZ3d]*') || inFunction('inset') || inFunction('scale')) continue;
      if (/^(transform|translate|background-position|object-position|mask-position)$/.test(prop))
        continue;
      if (prop === 'flex' || prop === 'flex-basis') continue; // a proportion of the row, like fr
      if (/radius$/.test(prop) && Math.abs(number) === 50) {
        found.push({ literal: match[0], radius: true });
        continue;
      }
      found.push({ literal: match[0] });
      continue;
    }
    if (VIEWPORT_UNITS.has(unit) && Math.abs(number) === 100) continue;
    if (unit === 'em' && number === 1) continue; // "as large as the text": a relation, not a size
    found.push({ literal: match[0] });
  }
  return found;
}

const rule = (primary) => (root, result) => {
  const valid = validateOptions(result, ruleName, { actual: primary, possible: [true, false] });
  if (!valid || !primary) return;

  const relative = relativeFile(root);
  if (exempt(relative)) return;
  // The breakpoint scale is a Sass map (a custom property cannot be read in a media query), so
  // its file is the one other place the scale's literals live.
  if (relative === 'src/styles/mixins/breakpoints.scss') return;

  root.walkDecls((decl) => {
    const prop = decl.prop.toLowerCase();
    if (/^(transition|animation)/.test(prop)) return;
    if (prop === 'font-weight' || prop === 'content' || prop === 'aspect-ratio') return;
    if (/^(order|flex-grow|flex-shrink|grid-(row|column)(-start|-end)?|grid-area)$/.test(prop))
      return;
    if (prop === 'animation-iteration-count') return;
    if (inInteraction(decl)) return;
    if (inAtRule(decl, (at) => /keyframes$/.test(at.name))) return;
    if (inAtRule(decl, (at) => at.name === 'mixin' && /^visually-hidden\b/.test(at.params))) return;

    // Component-tier escape hatch: a module's own `--{component}-*` custom property may hold a
    // literal when the comment above it cites the DS line it implements.
    if (prop.startsWith('--') && /\bDS:/.test(precedingComment(decl))) return;

    for (const hit of literalsIn(prop, decl.value)) {
      report({
        result,
        ruleName,
        node: decl,
        word: hit.literal,
        message: hit.radius
          ? messages.radius()
          : hit.unitless
            ? messages.unitless(decl.prop, hit.literal)
            : messages.literal(decl.prop, hit.literal),
      });
    }
  });
};

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;

export default createPlugin(ruleName, rule);
