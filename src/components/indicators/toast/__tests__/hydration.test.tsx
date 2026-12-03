/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { Suspense, lazy, useEffect } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { ToastProvider, useToast } from '../context';

vi.mock('next/navigation', () => ({ usePathname: () => '/listing/abc' }));

let raise: (() => void) | null = null;

/** Something in the shell that raises a toast before the route below it has hydrated. */
function ShellRaiser() {
  const { showToast } = useToast();
  useEffect(() => {
    raise = () => showToast({ type: 'success', message: 'Email verified', description: '' });
  }, [showToast]);
  return null;
}

function ListingBody() {
  return <p>Server-rendered listing</p>;
}

// Never resolves: the route's code is still on its way over a slow connection.
const PageCode = lazy(() => new Promise<{ default: typeof ListingBody }>(() => {}));

function Tree({ client }: { client: boolean }) {
  return (
    <ToastProvider>
      <ShellRaiser />
      <main>
        <Suspense fallback={<p>Loading…</p>}>{client ? <PageCode /> : <ListingBody />}</Suspense>
      </main>
    </ToastProvider>
  );
}

let root: Root | null = null;
afterEach(() => {
  root?.unmount();
  root = null;
  document.body.innerHTML = '';
});

describe('ToastProvider during hydration', () => {
  it('raising a toast never swaps server-rendered page content for the loading fallback', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Tree client={false} />);
    document.body.appendChild(container);
    root = hydrateRoot(container, <Tree client />, { onRecoverableError: () => {} });
    // The shell has hydrated once its effect has handed over `raise`. Wait for that, not for a
    // fixed time: on a busy machine hydration can take longer than any constant chosen here.
    for (let i = 0; i < 100 && !raise; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(raise).toBeDefined();

    raise?.();
    // Wait for the toast to paint rather than for a fixed time: on a busy machine 20ms is not
    // always enough, and the assertions below are about what is on screen once it has.
    for (let i = 0; i < 100 && !container.textContent?.includes('Email verified'); i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(container.textContent).toContain('Email verified');
    expect(container.textContent).toContain('Server-rendered listing');
    expect(container.textContent).not.toContain('Loading…');
  });
});
