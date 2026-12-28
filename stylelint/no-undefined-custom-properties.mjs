import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import stylelint from 'stylelint';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'nessi/no-undefined-custom-properties';

const messages = ruleMessages(ruleName, {
  undefined: (name) =>
    `"${name}" is never defined. The browser drops the whole declaration, so this line renders nothing.`,
  fallbackOnly: (name, fallback) =>
    `"${name}" is never defined, so the fallback "${fallback}" is what actually renders. ` +
    `Use a real token instead of a value the design system does not own.`,
});

const meta = { url: 'docs/superpowers/specs/2026-09-02-ui-redesign-program.md' };

/**
 * Every custom property DEFINED anywhere under src/. Collected once per process.
 *
 * Deliberately whole-tree rather than just src/styles/tokens.scss: a component may legitimately
 * define a local custom property in its own module and consume it two rules later, and scoping
 * the scan to the foundation would fail that correct code.
 */
let definedCache = null;

function collectDefined(root) {
  if (definedCache) return definedCache;
  const defined = new Set();
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (entry === 'node_modules' || entry === '.next' || entry === '.git') continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(scss|css)$/.test(entry)) {
        for (const match of readFileSync(full, 'utf8').matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) {
          defined.add(match[1]);
        }
      }
    }
  };
  walk(root);
  definedCache = defined;
  return defined;
}

/** Splits a var() expression into its name and its fallback, tolerating a nested var() fallback. */
function splitVarExpression(inner) {
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    const char = inner[i];
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (char === ',' && depth === 0) {
      return { name: inner.slice(0, i).trim(), fallback: inner.slice(i + 1).trim() };
    }
  }
  return { name: inner.trim(), fallback: null };
}

/** Yields every var() reference in a value, paren-balanced so nesting is handled correctly. */
function* eachVarReference(value) {
  let index = 0;
  while (index < value.length) {
    const start = value.indexOf('var(', index);
    if (start === -1) return;
    let depth = 0;
    let end = start + 3;
    for (; end < value.length; end++) {
      if (value[end] === '(') depth++;
      else if (value[end] === ')') {
        depth--;
        if (depth === 0) break;
      }
    }
    yield splitVarExpression(value.slice(start + 4, end));
    index = end + 1;
  }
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
        possible: { ignore: [() => true], sourceRoot: [() => true] },
        optional: true,
      },
    );
    if (!valid || !primary) return;

    // Properties injected at runtime (React inline styles, next/font) are defined in TS, never in
    // SCSS, so a source scan cannot see them. Without this list the rule fails correct code.
    const ignore = new Set(secondary.ignore ?? []);
    const defined = collectDefined(secondary.sourceRoot ?? 'src');

    const check = (node, value) => {
      for (const { name, fallback } of eachVarReference(value)) {
        if (defined.has(name) || ignore.has(name)) continue;
        report({
          result,
          ruleName,
          node,
          word: name,
          message: fallback ? messages.fallbackOnly(name, fallback) : messages.undefined(name),
        });
      }
    };

    root.walkDecls((decl) => check(decl, decl.value));
    root.walkAtRules((atRule) => atRule.params && check(atRule, atRule.params));
  };

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;

export default createPlugin(ruleName, rule);
