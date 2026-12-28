/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Suspense, lazy } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { AuthProvider, useAuth } from '../context';

const auth = vi.hoisted(() => ({
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
}));
vi.mock('@/libs/supabase/client', () => ({ createClient: () => ({ auth }) }));

/** The shell's account control: hydrated at once, and a reader of the auth context. */
function AccountControl() {
  const { isLoading, isAuthenticated } = useAuth();
  return <span>{isLoading ? 'account…' : isAuthenticated ? 'signed in' : 'sign in'}</span>;
}

function ListingBody() {
  return <p>Server-rendered listing</p>;
}

let releasePageCode: () => void = () => {};

/**
 * The shell, and a route below it behind its `loading.tsx` boundary. In the browser the route's
 * code arrives last on a slow connection: here it is a lazy component that stays pending until the
 * test releases it, so the boundary is still dehydrated (server HTML, no handlers) when the
 * session resolves above it.
 */
// One file, one test: a lazy component caches its result, so it is declared once, here.
const PageCode = lazy(
  () =>
    new Promise<{ default: typeof ListingBody }>((resolve) => {
      releasePageCode = () => resolve({ default: ListingBody });
    }),
);

function Tree({ client }: { client: boolean }) {
  return (
    <AuthProvider>
      <AccountControl />
      <main>
        <Suspense fallback={<p>Loading…</p>}>{client ? <PageCode /> : <ListingBody />}</Suspense>
      </main>
    </AuthProvider>
  );
}

const tick = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));
let root: Root | null = null;

afterEach(() => {
  root?.unmount();
  root = null;
  document.body.innerHTML = '';
});

describe('AuthProvider during hydration', () => {
  it('never swaps server-rendered page content for the loading fallback when the session resolves', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Tree client={false} />);
    document.body.appendChild(container);

    const painted = new Set<string>();
    const observer = new MutationObserver(() => painted.add(container.textContent ?? ''));
    observer.observe(container, { childList: true, subtree: true, characterData: true });

    root = hydrateRoot(container, <Tree client />, { onRecoverableError: () => {} });
    // The provider asks from an effect, which a busy machine can run later than any fixed wait.
    await vi.waitFor(() => expect(auth.getUser).toHaveBeenCalled(), { timeout: 2000 });
    await tick();
    // The session has resolved while the page's code is still on its way.
    expect(container.textContent).toContain('Server-rendered listing');
    expect(container.textContent).not.toContain('Loading…');

    releasePageCode();
    // The session update is a transition: it commits once the page has hydrated, however long
    // that takes on a busy machine. Wait for it rather than for a fixed number of milliseconds.
    for (let i = 0; i < 100 && !container.textContent?.includes('signed in'); i++) await tick();
    observer.disconnect();
    expect(container.textContent).toContain('signed in');
    expect(container.textContent).toContain('Server-rendered listing');
    expect([...painted].some((text) => text.includes('Loading…'))).toBe(false);
  });
});
