import { describe, it, expect } from 'vitest';
import { sanitizeReturnTo } from '../sanitize-return-to';

describe('sanitizeReturnTo', () => {
  it.each([
    ['/dashboard/orders?x=1', '/dashboard/orders?x=1'],
    ['/', '/'],
    ['/dashboard/messages/abc#reply', '/dashboard/messages/abc#reply'],
  ])('accepts %s', (input, expected) => {
    expect(sanitizeReturnTo(input)).toBe(expected);
  });

  it.each([
    ['protocol-relative', '//evil.com'],
    ['absolute https', 'https://evil.com'],
    ['backslash trick', '/\\evil.com'],
    ['scheme without slashes', 'javascript:alert(1)'],
    ['relative path', 'dashboard/orders'],
    ['empty string', ''],
    ['null', null],
    ['undefined', undefined],
    ['control character embedded mid-path', '/dashboard/or\tders?x=1'],
  ])('rejects %s', (_label, input) => {
    expect(sanitizeReturnTo(input)).toBeNull();
  });

  // The WHATWG URL parser (used by `new URL()` and every browser) strips tab,
  // CR and LF before parsing. A payload shaped like "/\t/evil.com" looks like
  // a same-origin path to a naive check but resolves off-origin the instant
  // it is navigated to — that's the open-redirect this guard must close.
  it.each([
    ['tab-prefixed', '/\t/evil.com'],
    ['newline-prefixed', '/\n/evil.com'],
    ['carriage-return-prefixed', '/\r/evil.com'],
  ])(
    'rejects %s control-character payloads that the URL parser would strip into an open redirect',
    (_label, input) => {
      expect(sanitizeReturnTo(input)).toBeNull();

      // Prove the consequence, not just the return value: without this guard,
      // the payload resolves to a different origin than the app.
      const resolved = new URL(input, 'https://nessi.example');
      expect(resolved.origin).not.toBe('https://nessi.example');
      expect(resolved.origin).toBe('https://evil.com');
    },
  );
});
