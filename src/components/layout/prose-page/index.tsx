import type { ReactNode } from 'react';
import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import styles from './prose-page.module.scss';

interface ProsePageProps {
  title: string;
  /** The standfirst, set larger than the body — one or two sentences, not a paragraph. */
  intro?: ReactNode;
  /** A boxed status note the reader has to see before acting on the page. Above the body. */
  notice?: ReactNode;
  children: ReactNode;
}

/**
 * A long-form reading page: About, Terms, Privacy.
 *
 * These are the only surfaces in the app that are pure prose, and 1200px of running text is
 * unreadable — hence `Container size="prose"`, the 600px measure the token layer already names.
 * Element selectors rather than a class per tag: the body of one of these pages is written as
 * plain markup, and asking an author to remember six class names to write three paragraphs is how
 * the next page ends up unstyled.
 */
export default function ProsePage({ title, intro, notice, children }: ProsePageProps) {
  return (
    <Band tone="raised" space="lg" as="article">
      <Container size="prose">
        <h1 className={styles.title}>{title}</h1>
        {intro ? <p className={styles.intro}>{intro}</p> : null}
        {notice ? (
          <p className={styles.notice} role="note">
            {notice}
          </p>
        ) : null}
        <div className={styles.body}>{children}</div>
      </Container>
    </Band>
  );
}
