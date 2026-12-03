'use client';

import { useMemo, useState } from 'react';
import { HiOutlineX } from 'react-icons/hi';

import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import FilterOptionList from '@/components/controls/filter-option-list';
import Spinner from '@/components/indicators/spinner';
import EmptyState from '@/components/layout/empty-state';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';

import styles from './token-library-showcase.module.scss';

/**
 * The token library and the shared pieces the style refactor added (Wave 0 / Wave 1). Every value
 * shown is read from the live `:root` with getComputedStyle — nothing here is a hand copy of
 * src/styles/tokens.scss, so this page cannot drift from it.
 */

type Group = { title: string; tier: 2 | 3; kind: 'color' | 'length' | 'value'; tokens: string[] };

const GROUPS: Group[] = [
  {
    title: 'Text',
    tier: 2,
    kind: 'color',
    tokens: [
      '--text-primary',
      '--text-strong',
      '--text-secondary',
      '--text-accent',
      '--text-brand',
      '--text-error',
      '--text-success',
      '--text-warning',
      '--text-disabled',
    ],
  },
  {
    title: 'Surfaces',
    tier: 2,
    kind: 'color',
    tokens: [
      '--surface-page',
      '--surface-raised',
      '--surface-overlay',
      '--surface-sunken',
      '--surface-nav',
      '--surface-inverse',
      '--surface-brand-soft',
      '--surface-success',
      '--surface-warning',
      '--surface-error',
    ],
  },
  {
    title: 'Borders',
    tier: 2,
    kind: 'color',
    tokens: [
      '--border-default',
      '--border-strong',
      '--border-control',
      '--border-field',
      '--border-brand',
      '--border-selected',
      '--border-error',
    ],
  },
  {
    title: 'Fills',
    tier: 2,
    kind: 'color',
    tokens: [
      '--fill-primary',
      '--fill-accent',
      '--fill-danger',
      '--fill-dark',
      '--fill-success',
      '--fill-error',
      '--fill-track',
      '--fill-skeleton',
    ],
  },
  {
    title: 'Border widths, radius roles, opacity',
    tier: 2,
    kind: 'value',
    tokens: [
      '--border-width-hairline',
      '--border-width-field',
      '--border-width-strong',
      '--border-width-heavy',
      '--radius-card',
      '--radius-control',
      '--radius-pill',
      '--opacity-disabled',
      '--opacity-faint',
      '--opacity-muted',
      '--opacity-dim',
    ],
  },
  {
    title: 'Layout measures and z tiers',
    tier: 2,
    kind: 'value',
    tokens: [
      '--gutter-page-sm',
      '--gutter-page-md',
      '--gutter-page-lg',
      '--width-measure-narrow',
      '--width-modal',
      '--width-column',
      '--width-page-max',
      '--measure-sm',
      '--measure-md',
      '--measure-lg',
      '--z-sticky',
      '--z-nav-bar',
      '--z-top-bar',
      '--z-modal',
      '--z-viewer',
      '--z-toast',
      '--z-tooltip',
    ],
  },
  {
    title: 'Icons, avatars, thumbnails, controls',
    tier: 3,
    kind: 'length',
    tokens: [
      '--size-icon-100',
      '--size-icon-200',
      '--size-icon-300',
      '--size-icon-400',
      '--size-icon-500',
      '--size-icon-600',
      '--size-icon-700',
      '--size-avatar-xs',
      '--size-avatar-md',
      '--size-avatar-xl',
      '--size-avatar-3xl',
      '--size-thumb-sm',
      '--size-thumb-lg',
      '--size-thumb-2xl',
      '--min-touch-target',
      '--height-input',
      '--size-check',
    ],
  },
];

/** Live :root values, read once the page is mounted (the server has no computed style). */
function useRootValues(names: string[]) {
  const mounted = useIsMounted();
  return useMemo(() => {
    if (!mounted) return {} as Record<string, string>;
    const style = getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((n) => [n, style.getPropertyValue(n).trim()]));
  }, [mounted, names]);
}

const ALL_TOKENS = GROUPS.flatMap((g) => g.tokens);

const FILTER_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
];

export default function TokenLibraryShowcase() {
  const values = useRootValues(ALL_TOKENS);
  const [filters, setFilters] = useState<string[]>(['new']);

  return (
    <div className={styles.root}>
      {GROUPS.map((group) => (
        <div key={group.title} className={styles.group}>
          <h3 className={styles.groupTitle}>
            {group.title} <span className={styles.tier}>tier {group.tier}</span>
          </h3>
          <ul className={styles.list}>
            {group.tokens.map((name) => (
              <li key={name} className={styles.row}>
                {group.kind === 'color' && (
                  <span className={styles.swatch} style={{ background: `var(${name})` }} />
                )}
                {group.kind === 'length' && (
                  <span
                    className={styles.box}
                    style={{ width: `var(${name})`, height: `var(${name})` }}
                  />
                )}
                <code className={styles.name}>{name}</code>
                <span className={styles.value}>{values[name] ?? ''}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className={styles.group}>
        <h3 className={styles.groupTitle}>Shared pieces added by the refactor</h3>
        <div className={styles.specimens}>
          <Button href="#tokens" variant="primary">
            Button as a link
          </Button>
          <Button href="#tokens" variant="secondary" outline>
            Outline link
          </Button>
          <Button href="#tokens" disabled>
            Disabled link
          </Button>
          <Button variant="quiet" iconOnly ariaLabel="Close (quiet icon button)">
            <HiOutlineX aria-hidden="true" />
          </Button>
          <Spinner />
          <Spinner size="lg" label="Loading the specimen" />
          <Avatar name="Rae Lee" size="xl" />
          <Avatar name="Rae Lee" size="2xl" />
          <Avatar name="Rae Lee" size="3xl" />
        </div>
        <div className={styles.split}>
          <FilterOptionList
            legend="Filter by condition"
            options={FILTER_OPTIONS}
            selected={filters}
            onChange={setFilters}
            counts={{ new: 4, excellent: 12, good: 7 }}
          />
          <EmptyState
            compact
            message="Nothing saved yet"
            description="The compact density, for an empty panel inside a dashboard page."
            ctaLabel="Browse gear"
            ctaHref="#tokens"
          />
        </div>
      </div>
    </div>
  );
}
