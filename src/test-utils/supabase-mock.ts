import { vi } from 'vitest';
import { createClient } from '@/libs/supabase/client';

type Spy = ReturnType<typeof vi.fn>;

export type ChainSpies = Record<string, Spy>;

/**
 * Stubs createClient with a Supabase query chain: each name returns the next
 * link and the last one resolves to `result`. Returns the spies keyed by name
 * so a test can assert what each step was called with.
 *
 * The calling test file must declare `vi.mock('@/libs/supabase/client')`.
 */
export function mockChain(names: string[], result: unknown): ChainSpies {
  const spies: ChainSpies = {};
  let link: unknown = Promise.resolve(result);
  for (const name of [...names].reverse()) {
    const spy = vi.fn().mockReturnValue(link);
    spies[name] = spy;
    link = { [name]: spy };
  }
  vi.mocked(createClient).mockReturnValue(link as any);
  return spies;
}

/**
 * Stubs createClient with a `supabase.auth` namespace built from the given
 * spies, and returns them so a test can assert what each was called with.
 *
 * The calling test file must declare `vi.mock('@/libs/supabase/client')`.
 */
export function mockAuth<T extends Record<string, Spy>>(methods: T): T {
  vi.mocked(createClient).mockReturnValue({ auth: methods } as any);
  return methods;
}
