'use client';

import type { ReactNode, Ref } from 'react';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import styles from './ready-gate.module.scss';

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
 * looking accepted.
 *
 * `data-ready="false"` marks that window. On a fast connection hydration removes it before
 * anything is drawn differently; on a slow one, past a short delay, the stylesheet dims the
 * controls (the Button's disabled look) so they stop looking ready while they are not.
 */
export default function ReadyGate({ children, className, ref }: ReadyGateProps) {
  const ready = useIsMounted();
  return (
    <div
      className={[styles.gate, className].filter(Boolean).join(' ')}
      inert={!ready}
      data-ready={ready ? undefined : 'false'}
      ref={ref}
    >
      {children}
    </div>
  );
}
