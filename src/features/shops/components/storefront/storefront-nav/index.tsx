'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './storefront-nav.module.scss';

export interface StorefrontNavSection {
  /** The id of the section's element on this page. */
  id: string;
  label: string;
}

interface StorefrontNavProps {
  /** Only the sections this shop's page actually renders, in page order. */
  sections: StorefrontNavSection[];
  /** Names the landmark: "Osprey Tackle" gives "Osprey Tackle: sections of this page". */
  shopName: string;
}

/**
 * How far below the bar a section's top may sit and still count as reached. An anchor jump stops
 * the section short of the bar by its own `scroll-margin-top` (up to 88px for Reviews, less the
 * bar's height), so the line is drawn under that, not at the bar's edge.
 */
const REACHED_SLACK_PX = 64;

/**
 * The storefront's in-page menu: Shop, About, Reviews, Buying. Plain anchor links
 * (they work without JavaScript and keep the address shareable), sticking under the app's top bar
 * (`--shell-top-inset`, the offset every other sticky element uses), with the section being read
 * marked `aria-current="location"`.
 *
 * The current section is the last one whose top has passed the line under the bar, read on
 * scroll. At the very end of the page the last section is current even if it is too short to
 * reach the line. On a phone the row scrolls sideways and keeps the current link in view.
 */
export default function StorefrontNav({ sections, shopName }: StorefrontNavProps) {
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const ids = sections.map((section) => section.id).join(' ');

  useEffect(() => {
    const sectionIds = ids ? ids.split(' ') : [];
    let frame = 0;

    const measure = () => {
      frame = 0;
      const nav = navRef.current;
      if (!nav) return;
      const line = nav.getBoundingClientRect().bottom + REACHED_SLACK_PX;

      let reached: string | null = null;
      for (const id of sectionIds) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= line) reached = id;
      }

      const page = document.documentElement;
      const atEnd =
        window.scrollY > 0 && window.innerHeight + window.scrollY >= page.scrollHeight - 2;
      setCurrent(atEnd && sectionIds.length > 0 ? sectionIds[sectionIds.length - 1] : reached);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [ids]);

  // Keep the current link in view in the phone's sideways-scrolling row. Only the row moves: the
  // page is never scrolled from here.
  useEffect(() => {
    const list = listRef.current;
    if (!current || !list || list.scrollWidth <= list.clientWidth) return;
    const link = list.querySelector<HTMLElement>('[aria-current]');
    if (!link || typeof list.scrollTo !== 'function') return;
    list.scrollTo({ left: link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2 });
  }, [current]);

  if (sections.length < 2) return null;

  return (
    <nav ref={navRef} className={styles.nav} aria-label={`${shopName}: sections of this page`}>
      <ul ref={listRef} className={styles.list}>
        {sections.map((section) => (
          <li key={section.id} className={styles.item}>
            <a
              href={`#${section.id}`}
              className={styles.link}
              aria-current={current === section.id ? 'location' : undefined}
            >
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
