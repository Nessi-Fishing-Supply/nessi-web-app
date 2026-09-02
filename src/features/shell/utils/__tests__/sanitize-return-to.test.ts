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
  ])('rejects %s', (_label, input) => {
    expect(sanitizeReturnTo(input)).toBeNull();
  });
});
