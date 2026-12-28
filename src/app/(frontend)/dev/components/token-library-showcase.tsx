'use client';

import { useEffect, useMemo } from 'react';

import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { groupTokens, isPaintable, type TokenDraw } from './token-groups';

import styles from './token-library-showcase.module.scss';

/**
 * The token library, generated. Nothing here is a hand copy of `src/styles/tokens.scss`: the
 * names are every custom property the live stylesheet declares on `:root`, and each value is what
 * that property resolves to right now (`getComputedStyle`). A token added, renamed or repointed
 * in `tokens.scss` shows here on the next load without this file changing.
 */

/** Every custom property declared on `:root`, in declaration order. */
function readTokenNames(): string[] {
  const names = new Set<string>();

  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
        const isRoot = rule.selectorText.split(',').some((part) => part.trim() === ':root');
        if (!isRoot) continue;
        for (const property of Array.from(rule.style)) {
          if (property.startsWith('--')) names.add(property);
        }
      } else if ('cssRules' in rule) {
        // A media block: the responsive overrides at the foot of tokens.scss.
        visit((rule as CSSGroupingRule).cssRules);
      }
    }
  };

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      visit(sheet.cssRules);
    } catch {
      // A stylesheet from another origin cannot be read; it holds none of our tokens.
    }
  }
  return [...names];
}

function Sample({ draw, name, value }: { draw: TokenDraw; name: string; value: string }) {
  if (draw === 'color') {
    const paintable = isPaintable(value, (v) => CSS.supports('color', v));
    return paintable ? (
      <span className={styles.swatch} style={{ background: `var(${name})` }} />
    ) : (
      <span className={styles.swatchEmpty} />
    );
  }
  if (draw === 'shadow') {
    return <span className={styles.shadowBox} style={{ boxShadow: `var(${name})` }} />;
  }
  if (draw === 'radius') {
    return <span className={styles.radiusBox} style={{ borderRadius: `var(${name})` }} />;
  }
  if (draw === 'bar') {
    return (
      <span className={styles.barTrack}>
        <span className={styles.bar} style={{ width: `var(${name})` }} />
      </span>
    );
  }
  return null;
}

export default function TokenLibraryShowcase() {
  const mounted = useIsMounted();

  const { groups, values, total } = useMemo(() => {
    if (!mounted) return { groups: [], values: {} as Record<string, string>, total: 0 };
    const names = readTokenNames();
    const style = getComputedStyle(document.documentElement);
    return {
      groups: groupTokens(names),
      values: Object.fromEntries(names.map((n) => [n, style.getPropertyValue(n).trim()])),
      total: names.length,
    };
  }, [mounted]);

  // The list arrives after hydration and pushes the sections below it down. A visitor who opened
  // the page on an in-page link (#commerce) is put back on it once the list is in.
  useEffect(() => {
    if (total === 0 || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [total]);

  if (total === 0) {
    return (
      <p className={styles.status} role="status">
        {mounted ? 'No tokens were found on :root.' : 'Reading the tokens from the stylesheet…'}
      </p>
    );
  }

  return (
    <div className={styles.root}>
      <p className={styles.status}>
        <strong>{total} tokens</strong>, read from the stylesheet this page is wearing. Press a
        group to open it.
      </p>

      {groups.map((group) => (
        <details key={group.id} className={styles.group} open={group.open}>
          <summary className={styles.summary}>
            <span className={styles.groupTitle}>{group.title}</span>
            <span className={styles.tier}>Tier {group.tier}</span>
            <span className={styles.count}>{group.names.length}</span>
          </summary>
          {group.note ? <p className={styles.note}>{group.note}</p> : null}
          <ul className={styles.list}>
            {group.names.map((name) => (
              <li key={name} className={styles.row}>
                <Sample draw={group.draw} name={name} value={values[name] ?? ''} />
                <code className={styles.name}>{name}</code>
                <span className={styles.value} title={values[name]}>
                  {values[name]}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
