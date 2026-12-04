/**
 * The voice guide's banned patterns (`docs/design/v1/voice-and-tone.md`, "UI copy conventions"),
 * found in the strings people actually read. Run by `src/libs/ui-copy/__tests__/ui-copy.test.ts`
 * over every source file, so a "Please", a "Failed to …" or a "Saved!" fails the test suite.
 *
 * What counts as user-visible copy (deliberately narrow, so the guard has no false alarms):
 *
 * - JSX text;
 * - string literals in a copy prop (`label`, `title`, `placeholder`, `message`, `description`,
 *   `aria-label`, …) — including both branches of a conditional;
 * - string literals anywhere in the arguments of a toast call (`showToast`, `toast`);
 * - every string in an email template (`src/features/email/templates/`), and the text of the
 *   Supabase auth emails (`supabase/templates/*.html`).
 *
 * Code comments, `console.*`, thrown `Error` messages and test files are never read. Title Case
 * is checked on button labels only (the text of a `<Button>` / `<button>` and its `label`-like
 * props), where the guide is unambiguous and proper nouns are rare.
 */
import ts from 'typescript';

export interface CopyViolation {
  file: string;
  line: number;
  rule: string;
  text: string;
}

const RULES: Array<{ rule: string; test: (text: string) => boolean }> = [
  { rule: 'no "Please"', test: (t) => /\bplease\b/i.test(t) },
  { rule: 'no "successfully"', test: (t) => /\bsuccessfully\b/i.test(t) },
  { rule: 'no "Oops"', test: (t) => /\boops\b/i.test(t) },
  { rule: 'no "Something went wrong"', test: (t) => /something went wrong/i.test(t) },
  { rule: 'no "Failed to"', test: (t) => /\bfailed to\b/i.test(t) },
  { rule: 'no "Unable to"', test: (t) => /\bunable to\b/i.test(t) },
  { rule: 'no "!" at the end', test: (t) => /[\p{L}\p{N})]!+["'’”]?$/u.test(t.trim()) },
];

/** Words that keep their capital inside a sentence-case label. */
const PROPER_NOUNS = new Set([
  'Nessi',
  'Stripe',
  'Apple',
  'Google',
  'Pay',
  'PayPal',
  'Connect',
  'Express',
  'USPS',
  'UPS',
  'FedEx',
  'DHL',
  'I',
]);

const COPY_PROP =
  /^(aria-label|aria-description|alt|label|.*Label|title|.*Title|placeholder|message|.*Message|description|.*Description|heading|subheading|subtitle|hint|helperText|helpText|caption|body|cta|confirmText|cancelText|emptyText|text)$/;

const BUTTON_TAGS = new Set(['Button', 'button']);
const BUTTON_LABEL_PROP = /^(label|.*Label|confirmText|cancelText|cta|children)$/;

function isTitleCase(text: string): boolean {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return false;
  return words.slice(1).some((raw) => {
    const word = raw.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    if (word.length < 2 || PROPER_NOUNS.has(word)) return false;
    if (word === word.toUpperCase()) return false; // an acronym: "ID", "PDF"
    return /^\p{Lu}/u.test(word);
  });
}

function check(
  file: string,
  sf: ts.SourceFile,
  node: ts.Node,
  text: string,
  out: CopyViolation[],
  buttonLabel = false,
) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!/\p{L}/u.test(clean)) return;
  const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  for (const { rule, test } of RULES) {
    if (test(clean)) out.push({ file, line, rule, text: clean });
  }
  if (buttonLabel && isTitleCase(clean)) {
    out.push({ file, line, rule: 'sentence case on buttons', text: clean });
  }
}

function tagName(node: ts.JsxOpeningLikeElement): string {
  return node.tagName.getText();
}

/** Every string a copy-bearing expression can evaluate to (both sides of `?:` and `??`, etc.). */
function stringsIn(expr: ts.Node, visit: (node: ts.Node, text: string) => void) {
  const walk = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      visit(node, node.text);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      // Join the static parts; the substitutions stand in as a placeholder word.
      const text = [node.head.text, ...node.templateSpans.map((s) => `x ${s.literal.text}`)].join(
        '',
      );
      visit(node, text);
      return;
    }
    // Strings that are compared, indexed or passed to a call are not what renders.
    if (ts.isCallExpression(node) || ts.isBinaryExpression(node)) {
      if (ts.isBinaryExpression(node)) {
        const op = node.operatorToken.kind;
        if (
          op === ts.SyntaxKind.QuestionQuestionToken ||
          op === ts.SyntaxKind.BarBarToken ||
          op === ts.SyntaxKind.AmpersandAmpersandToken ||
          op === ts.SyntaxKind.PlusToken
        ) {
          if (op !== ts.SyntaxKind.AmpersandAmpersandToken) walk(node.left);
          walk(node.right);
        }
      }
      return;
    }
    if (ts.isConditionalExpression(node)) {
      walk(node.whenTrue);
      walk(node.whenFalse);
      return;
    }
    if (ts.isParenthesizedExpression(node)) walk(node.expression);
  };
  walk(expr);
}

const TOAST_CALL = /^(showToast|toast|toast\.\w+)$/;

function scanTs(file: string, source: string, out: CopyViolation[], everyString: boolean) {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);

  const visit = (node: ts.Node) => {
    if (everyString) {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        for (const chunk of node.text.replace(/<[^>]+>/g, '\n').split('\n')) {
          check(file, sf, node, chunk, out);
        }
      } else if (ts.isTemplateExpression(node)) {
        // An HTML email body: check each line of static text on its own.
        for (const part of [node.head, ...node.templateSpans.map((s) => s.literal)]) {
          for (const chunk of part.text.replace(/<[^>]+>/g, '\n').split('\n')) {
            check(file, sf, part, chunk, out);
          }
        }
      }
    }

    if (ts.isJsxText(node)) {
      const parent = node.parent;
      const inButton = ts.isJsxElement(parent) && BUTTON_TAGS.has(tagName(parent.openingElement));
      check(file, sf, node, node.text, out, inButton);
    } else if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText();
      if (COPY_PROP.test(name) || BUTTON_LABEL_PROP.test(name)) {
        const element = node.parent.parent as ts.JsxOpeningLikeElement;
        const buttonLabel = BUTTON_TAGS.has(tagName(element)) && BUTTON_LABEL_PROP.test(name);
        const init = node.initializer;
        const expr = ts.isJsxExpression(init) ? init.expression : init;
        if (expr && (COPY_PROP.test(name) || name === 'children')) {
          stringsIn(expr, (n, text) => check(file, sf, n, text, out, buttonLabel));
        }
      }
    } else if (ts.isCallExpression(node) && TOAST_CALL.test(node.expression.getText())) {
      for (const arg of node.arguments) {
        const walk = (n: ts.Node): void => {
          if (ts.isPropertyAssignment(n)) {
            if (/^(message|description|title)$/.test(n.name.getText())) {
              stringsIn(n.initializer, (s, text) => check(file, sf, s, text, out));
            }
            return;
          }
          if (ts.isStringLiteral(n)) {
            check(file, sf, n, n.text, out);
            return;
          }
          ts.forEachChild(n, walk);
        };
        walk(arg);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

/** Violations in one file's source. `kind: 'email'` reads every string (an email template). */
export function scanUiCopy(
  file: string,
  source: string,
  kind: 'component' | 'email' | 'html' = 'component',
): CopyViolation[] {
  const out: CopyViolation[] = [];
  if (kind === 'html') {
    const body = source.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
    body.split('\n').forEach((lineText, index) => {
      for (const chunk of lineText.replace(/<[^>]+>/g, '\n').split('\n')) {
        const clean = chunk.replace(/\{\{[^}]*\}\}/g, 'x').trim();
        if (!/\p{L}/u.test(clean)) continue;
        for (const { rule, test } of RULES) {
          if (test(clean)) out.push({ file, line: index + 1, rule, text: clean });
        }
      }
    });
    return out;
  }
  scanTs(file, source, out, kind === 'email');
  return out;
}
