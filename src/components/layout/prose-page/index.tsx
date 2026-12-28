import type { ReactNode } from 'react';
import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import styles from './prose-page.module.scss';

export { default as ProseContents } from './contents';

interface ProsePageProps {
  title: string;
  /** A one-line fact under the title, such as "Last updated December 2, 2026". */
  meta?: ReactNode;
  /** The standfirst, set larger than the body — one or two sentences, not a paragraph. */
  intro?: ReactNode;
  /** A boxed status note the reader has to see before acting on the page. Above the body. */
  notice?: ReactNode;
  /** A short label set above the notice, such as "Draft for review". */
  noticeLabel?: string;
  children: ReactNode;
}

/**
 * A long-form reading page: About, Help, Terms, Privacy.
 *
 * These are the only surfaces in the app that are pure prose, and 1200px of running text is
 * unreadable — hence `Container size="prose"`, the 600px measure the token layer already names.
 * The article sits on the page ground: the band tint (`Band tone="raised"`) is for a short
 * explanatory panel, and across a whole article it tinted the entire page. The status notice is
 * that short panel, so it is the one block here that takes the band.
 * Element selectors rather than a class per tag: the body of one of these pages is written as
 * plain markup, and asking an author to remember six class names to write three paragraphs is how
 * the next page ends up unstyled.
 */
export default function ProsePage({
  title,
  meta,
  intro,
  notice,
  noticeLabel,
  children,
}: ProsePageProps) {
  return (
    <Band tone="page" space="lg" as="article">
      <Container size="prose">
        <h1 className={styles.title}>{title}</h1>
        {meta ? <p className={styles.meta}>{meta}</p> : null}
        {intro ? <p className={styles.intro}>{intro}</p> : null}
        {notice ? (
          // Near the top of the page: the phone toast stack starts below it (ToastProvider).
          <div className={styles.notice} role="note" data-page-top-banner="">
            {noticeLabel ? <p className={styles.noticeLabel}>{noticeLabel}</p> : null}
            <p className={styles.noticeText}>{notice}</p>
          </div>
        ) : null}
        <div className={styles.body}>{children}</div>
      </Container>
    </Band>
  );
}
