'use client';

import type { ReactNode, Ref } from 'react';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';

interface ReadyGateProps {
  children: ReactNode;
  className?: string;
  /** React 19 ref-as-prop, on the wrapper (the listing page measures its buy row). */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Wraps controls that only work once the page is interactive. Between the server's paint and
 * hydration, a tap on them would land on markup with no handler and be lost without a word; the
 * wrapper is `inert` until then, so the tap goes nowhere (and an automated click waits) instead of
 * looking accepted. `inert` draws nothing, so there is no disabled flash when the page wakes.
 */
export default function ReadyGate({ children, className, ref }: ReadyGateProps) {
  const ready = useIsMounted();
  return (
    <div className={className} inert={!ready} ref={ref}>
      {children}
    </div>
  );
}
