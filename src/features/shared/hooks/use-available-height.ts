import { useLayoutEffect, useRef, useState } from 'react';
import { SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';

/**
 * Measures the viewport height available from a ref element's top edge down to the shell's bottom inset.
 * Returns a ref to attach to the container and a CSS height string ('100dvh' until measured).
 *
 * The bottom inset is read from `#shell-bottom-probe.offsetHeight` — a fixed, out-of-flow 1px element whose
 * height is `var(--shell-bottom-inset)` (rendered by AppShell from step 4; 0 until a probe exists). Reading the
 * resolved pixel height avoids parsing `calc()` token streams from computed custom properties.
 * Re-measures on window resize and whenever `body.class` changes (AppShell toggles `hasBottomBar` there).
 *
 * Usage:
 *   const { ref, height } = useAvailableHeight();
 *   <div ref={ref} style={{ height }}>...</div>
 */
export function useAvailableHeight<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState<string>('100dvh');

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const top = el.getBoundingClientRect().top;
      const probe = document.getElementById(SHELL_BOTTOM_PROBE_ID)?.offsetHeight ?? 0;
      setHeight(`${window.innerHeight - top - probe}px`);
    };

    update();
    window.addEventListener('resize', update);

    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    return () => {
      window.removeEventListener('resize', update);
      observer.disconnect();
    };
  }, []);

  return { ref, height };
}
