import stylelint from 'stylelint';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'nessi/no-raw-design-values';

const messages = ruleMessages(ruleName, {
  fontWeight: (value) =>
    `"font-weight: ${value}" is a raw value. Use a --font-weight-* token (300/400/500/600/700) ` +
    `so a weight change is one edit in src/styles/variables/typography.scss, not 300.`,
  duration: (prop, value) =>
    `"${prop}" carries the raw duration "${value}". Use a --duration-* token (100ms / 180ms / ` +
    `300ms / 450ms / 600ms) so motion stays on one ramp. A keyframe rotation period is the one ` +
    `exception — add its @keyframes name to ignoreAnimations and say why at the declaration.`,
  color: (prop, literal) =>
    `"${prop}" carries the raw color "${literal}". Every hue this app paints is a token in ` +
    `src/styles/variables/colors.scss — use var(--color-*), or a --surface-* / --scrim alias. ` +
    `Two exceptions, both sanctioned in docs/design/v1/components/exceptions.md: a TRANSLUCENT ` +
    `black or white film over photography (rgb(0 0 0 / 65%) and friends — a seller's photo is not ` +
    `a palette ground), and a color-mix(in srgb, var(--token) N%, transparent) tint.`,
});

const meta = { url: 'docs/design/v1/components/exceptions.md' };

/** Properties whose value is a design-system transition/animation duration. */
const TIMED_PROPERTIES = new Set([
  'transition',
  'transition-duration',
  'transition-delay',
  'animation',
  'animation-duration',
  'animation-delay',
]);

/** `bold` and friends are raw values too — they resolve to numbers the token ramp already names. */
const RAW_WEIGHT_KEYWORDS = new Set(['bold', 'bolder', 'lighter', 'normal']);

/**
 * A time literal that is not zero. `0s` and `0ms` are allowed: they mean "no delay", not a design
 * value, and the closed-state `visibility 0s var(--duration-300)` idiom in BottomSheet and
 * SlidePanel depends on writing one.
 */
const NONZERO_TIME = /(?<![\w.-])(?!0+(?:\.0+)?m?s)(\d*\.?\d+)(ms|s)(?![\w-])/;

/** The `animation` shorthand's first identifier is its @keyframes name. */
function animationName(value) {
  for (const token of value.split(/[\s,]+/)) {
    if (!token) continue;
    if (/^[a-zA-Z_-][\w-]*$/.test(token) && !token.startsWith('--')) return token;
  }
  return null;
}

/**
 * Does this `animation-*` declaration belong to a keyframe the config has excused?
 *
 * The shorthand carries its own name. `animation-delay` and `animation-duration` do not, so we
 * walk out through the enclosing blocks for the `animation` / `animation-name` that governs them —
 * a stagger offset belongs to its keyframe, and excusing the loop period while failing its delays
 * would leave the escape hatch unusable for anything that staggers. The typing indicator is the
 * case: `animation: bounce …` sits on `.dot` and the two offsets on nested `&:nth-child()` blocks.
 */
function ignoredKeyframe(decl, ignoreAnimations) {
  if (decl.prop.toLowerCase() === 'animation') {
    const direct = animationName(decl.value);
    return Boolean(direct && ignoreAnimations.has(direct));
  }

  for (let scope = decl.parent; scope; scope = scope.parent) {
    let named = null;
    scope.each?.((sibling) => {
      if (sibling.type !== 'decl') return;
      const prop = sibling.prop.toLowerCase();
      if (prop === 'animation' || prop === 'animation-name') named = animationName(sibling.value);
    });
    if (named) return ignoreAnimations.has(named);
  }
  return false;
}

// ---------------------------------------------------------------------------
// Raw colors
// ---------------------------------------------------------------------------

/**
 * Named CSS colors. `transparent` and `currentcolor` are deliberately absent — neither names a
 * hue, and `color-mix(… , transparent)` is a sanctioned tinting idiom here.
 */
const NAMED_COLORS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet
   brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan
   darkblue darkcyan darkgoldenrod darkgray darkgrey darkgreen darkkhaki darkmagenta darkolivegreen
   darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey
   darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
   forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray grey green greenyellow honeydew
   hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue
   lightcoral lightcyan lightgoldenrodyellow lightgray lightgrey lightgreen lightpink lightsalmon
   lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
   limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple
   mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue
   mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
   palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
   powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen
   seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal
   thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(/\s+/),
);

/** Functional color notations. `color-mix` is absent on purpose — see the tint exception. */
const COLOR_FUNCTIONS = new Set([
  'rgb',
  'rgba',
  'hsl',
  'hsla',
  'hwb',
  'lab',
  'lch',
  'oklab',
  'oklch',
  'color',
]);

/**
 * Properties whose value can carry a bare named color. Restricted, because a name like `tan`,
 * `linen` or `plum` is a perfectly ordinary identifier elsewhere in CSS. Hex and functional
 * notations are unambiguous and are checked on every property instead.
 */
const COLOR_PROPERTIES = new Set([
  'background',
  'background-image',
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-block',
  'border-inline',
  'box-shadow',
  'column-rule',
  'fill',
  'filter',
  'backdrop-filter',
  'mask',
  'outline',
  'stroke',
  'text-decoration',
  'text-emphasis',
  'text-shadow',
]);

/** `url("data:image/svg+xml,…%23808080…")` and quoted strings are content, not design values. */
function stripLiterals(value) {
  return value
    .replace(/url\(\s*(?:"[^"]*"|'[^']*'|[^)]*)\)/gi, ' ')
    .replace(/"[^"]*"|'[^']*'/g, ' ');
}

/** Pull the argument text of every `name(...)` call, tracking nesting so inner calls survive. */
function functionCalls(value) {
  const calls = [];
  const pattern = /([a-zA-Z][\w-]*)\(/g;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    let depth = 1;
    let index = pattern.lastIndex;
    while (index < value.length && depth > 0) {
      if (value[index] === '(') depth += 1;
      else if (value[index] === ')') depth -= 1;
      index += 1;
    }
    calls.push({
      name: match[1].toLowerCase(),
      args: value.slice(pattern.lastIndex, depth === 0 ? index - 1 : value.length),
      text: value.slice(match.index, depth === 0 ? index : value.length),
    });
  }
  return calls;
}

/**
 * The sanctioned film: a translucent PURE BLACK or PURE WHITE `rgb()`/`hsl()`. There is no palette
 * ground behind a seller's photograph, so these composite against the photo rather than against a
 * token — `docs/design/v1/components/exceptions.md`, ruling 6. Opaque black or white is NOT this
 * exception: it has a token (`--color-white`, the neutral ramp) and must use it.
 */
function isSanctionedFilm(name, args) {
  if (args.includes('var(')) return true; // already token-sourced, e.g. rgb(var(--x) / 50%)
  const parts = args
    .split(/[,/]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length !== 2 && parts.length !== 4) return false;

  let channels;
  let alpha;
  if (parts.length === 4) {
    channels = parts.slice(0, 3);
    alpha = parts[3];
  } else {
    channels = parts[0].split(/\s+/);
    alpha = parts[1];
    if (channels.length !== 3) return false;
  }

  const opacity = alpha.endsWith('%') ? parseFloat(alpha) / 100 : parseFloat(alpha);
  if (!Number.isFinite(opacity) || opacity >= 1) return false; // opaque black/white has a token

  if (name === 'rgb' || name === 'rgba') {
    const values = channels.map((c) =>
      c.endsWith('%') ? (parseFloat(c) * 255) / 100 : parseFloat(c),
    );
    if (values.some((v) => !Number.isFinite(v))) return false;
    return values.every((v) => v === 0) || values.every((v) => v === 255);
  }
  if (name === 'hsl' || name === 'hsla') {
    const lightness = parseFloat(channels[2]);
    return lightness === 0 || lightness === 100;
  }
  return false;
}

/** Every raw color literal in a declaration value, or an empty array. */
function rawColors(prop, rawValue) {
  const value = stripLiterals(rawValue);
  const found = [];

  for (const hex of value.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
    if (/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex)) found.push(hex);
  }

  for (const call of functionCalls(value)) {
    if (!COLOR_FUNCTIONS.has(call.name)) continue;
    if (isSanctionedFilm(call.name, call.args)) continue;
    found.push(call.text);
  }

  if (COLOR_PROPERTIES.has(prop) || prop.endsWith('-color') || prop === 'color') {
    // Only bare words — anything inside a function call was handled above.
    const bare = value.replace(/[a-zA-Z][\w-]*\([^]*?\)/g, ' ');
    for (const word of bare.match(/[a-zA-Z]+/g) ?? []) {
      if (NAMED_COLORS.has(word.toLowerCase())) found.push(word);
    }
  }

  return found;
}

const rule =
  (primary, secondary = {}) =>
  (root, result) => {
    const valid = validateOptions(
      result,
      ruleName,
      { actual: primary, possible: [true, false] },
      {
        actual: secondary,
        possible: { include: [() => true], ignoreAnimations: [() => true] },
        optional: true,
      },
    );
    if (!valid || !primary) return;

    // Repo-wide since 2026-09-05. It began scoped to `src/components/` because the routes and
    // feature bodies still carried legacy raw values; widening it to `src/` cost exactly 58
    // fixes, all font-weights and durations, and it now guards every stylesheet in the app —
    // which is what several grep-based unit tests were standing in for.
    const include = secondary.include ?? ['src/components/'];
    const ignoreAnimations = new Set(secondary.ignoreAnimations ?? []);

    const file = root.source?.input?.file;
    if (!file) return;
    const relative = file.split(`${process.cwd()}/`).pop() ?? file;
    if (!relative.endsWith('.module.scss')) return;
    if (!include.some((prefix) => relative.startsWith(prefix))) return;

    root.walkDecls((decl) => {
      const prop = decl.prop.toLowerCase();
      const value = decl.value.trim();

      if (prop === 'font-weight') {
        const bare = value.toLowerCase();
        if (/^\d+$/.test(bare) || RAW_WEIGHT_KEYWORDS.has(bare)) {
          report({
            result,
            ruleName,
            node: decl,
            word: value,
            message: messages.fontWeight(value),
          });
        }
        return;
      }

      for (const literal of rawColors(prop, value)) {
        report({
          result,
          ruleName,
          node: decl,
          word: literal,
          message: messages.color(decl.prop, literal),
        });
      }

      if (!TIMED_PROPERTIES.has(prop)) return;
      if (!NONZERO_TIME.test(value)) return;
      if (prop.startsWith('animation') && ignoredKeyframe(decl, ignoreAnimations)) return;
      report({
        result,
        ruleName,
        node: decl,
        word: value.match(NONZERO_TIME)?.[0],
        message: messages.duration(decl.prop, value),
      });
    });
  };

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;

export default createPlugin(ruleName, rule);
