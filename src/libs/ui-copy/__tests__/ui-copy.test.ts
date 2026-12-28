// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanUiCopy, type CopyViolation } from '../scan-ui-copy';

const ROOT = resolve(__dirname, '../../../..');

/**
 * Legitimate exceptions, as `file: text` (the exact text the scanner reports). Each needs a
 * reason. Keep this short: the fix is almost always to rewrite the string.
 */
const ALLOWLIST: Record<string, string> = {
  'src/app/(frontend)/dev/components/page.tsx: light':
    'The label is the variant’s own name, written as the prop takes it, like the rows beside it ' +
    'that print theirs from the prop.',
  'src/app/(frontend)/dev/components/page.tsx: inverse': 'As above: the variant’s own name.',
};

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry !== '__tests__' && entry !== 'node_modules') walk(path, out);
    } else if (
      /\.tsx?$/.test(entry) &&
      !/\.(test|spec)\.tsx?$/.test(entry) &&
      !entry.endsWith('.d.ts')
    ) {
      out.push(path);
    }
  }
  return out;
}

const texts = (violations: CopyViolation[]) => violations.map((v) => `${v.rule}: ${v.text}`);

describe('scanUiCopy', () => {
  it('flags banned patterns in JSX text, copy props and toasts', () => {
    const source = `
      export function A() {
        showToast({ type: 'error', message: 'Failed to save', description: 'Please try again.' });
        return (
          <div title="Oops">
            <p>Something went wrong</p>
            <Input placeholder={busy ? 'Saving' : 'Saved successfully'} />
            <p>Listing published!</p>
            <Button>Save changes</Button>
            <Button label="Back to dashboard" />
          </div>
        );
      }`;
    expect(texts(scanUiCopy('a.tsx', source))).toEqual([
      'no "Failed to": Failed to save',
      'no "Please": Please try again.',
      'no "Oops": Oops',
      'no "Something went wrong": Something went wrong',
      'no "successfully": Saved successfully',
      'no "!" at the end: Listing published!',
      'Title Case on buttons: Save changes',
      'Title Case on buttons: Back to dashboard',
    ]);
  });

  it('ignores comments, errors, class names, logic strings, sentences and labels composed with data', () => {
    const source = `
      // Please do not flag this: it is a comment.
      export function B() {
        console.error('Failed to load');
        if (status === 'failed to send!') throw new Error('Something went wrong');
        return (
          <div className="please">
            {/* Oops */}
            <Button>Pay with Stripe</Button>
            <Button>Copy ID</Button>
            <Button>Sign In to Check Out</Button>
            <Button>Yes, delete it.</Button>
            <Button>Show {count} more</Button>
            <Button label={\`Remove \${title} from your cart\`} />
            <button>&minus;</button>
            <p>Couldn’t save your profile. Check your connection and try again.</p>
          </div>
        );
      }`;
    expect(scanUiCopy('b.tsx', source)).toEqual([]);
  });

  it('reads every string in an email template and the text of an auth email', () => {
    expect(texts(scanUiCopy('e.ts', 'export const html = `<p>Great news!</p>`;', 'email'))).toEqual(
      ['no "!" at the end: Great news!'],
    );
    expect(
      texts(
        scanUiCopy('c.html', '<style>a{color:red!important}</style><p>Please confirm</p>', 'html'),
      ),
    ).toEqual(['no "Please": Please confirm']);
  });
});

describe('UI copy across the app', () => {
  it('follows the voice guide (docs/design/v1/voice-and-tone.md, "UI copy conventions")', () => {
    const violations: string[] = [];
    const used = new Set<string>();
    const record = (file: string, found: CopyViolation[]) => {
      for (const v of found) {
        if (ALLOWLIST[`${file}: ${v.text}`] !== undefined) {
          used.add(`${file}: ${v.text}`);
          continue;
        }
        violations.push(`${file}:${v.line}  ${v.rule}  "${v.text}"`);
      }
    };

    for (const path of walk(join(ROOT, 'src'))) {
      const file = relative(ROOT, path);
      const kind = file.startsWith('src/features/email/templates/') ? 'email' : 'component';
      record(file, scanUiCopy(file, readFileSync(path, 'utf8'), kind));
    }
    const templates = join(ROOT, 'supabase/templates');
    for (const entry of readdirSync(templates).filter((name) => name.endsWith('.html'))) {
      const file = `supabase/templates/${entry}`;
      record(file, scanUiCopy(file, readFileSync(join(templates, entry), 'utf8'), 'html'));
    }

    expect(violations).toEqual([]);
    // An entry nothing trips any longer is stale: the string changed, so the exception goes too.
    expect(Object.keys(ALLOWLIST).filter((key) => !used.has(key))).toEqual([]);
  });
});
