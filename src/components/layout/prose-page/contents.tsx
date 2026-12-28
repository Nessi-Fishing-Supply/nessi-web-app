import styles from './prose-page.module.scss';

export interface ProseSection {
  id: string;
  title: string;
}

interface ProseContentsProps {
  sections: ProseSection[];
}

/**
 * A numbered table of contents for a long prose page.
 *
 * Takes the same array the page renders its sections from, so an entry can never point at a
 * section that has been renamed or removed. Numbers come from the list's position; the page
 * numbers its headings the same way.
 */
export default function ProseContents({ sections }: ProseContentsProps) {
  return (
    <nav className={styles.contents} aria-label="Contents">
      <p className={styles.contentsLabel} aria-hidden="true">
        Contents
      </p>
      <ol className={styles.contentsList}>
        {sections.map((section) => (
          <li key={section.id}>
            <a href={`#${section.id}`}>{section.title}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
