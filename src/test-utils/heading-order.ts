/**
 * Heading outline checks for rendered pages and sections (WCAG 1.3.1 / 2.4.6, audit A-M3).
 *
 *   expect(headingOrderProblems(container)).toEqual([]);              // a whole page
 *   expect(headingOrderProblems(container, { page: false })).toEqual([]); // a section
 *
 * A page has exactly one `<h1>`, and it comes first. Going deeper never skips a level (h2 → h4);
 * coming back up may jump (h4 → h2). Hidden headings (`sr-only`) count: they are in the outline a
 * screen reader walks.
 */
export interface HeadingEntry {
  level: number;
  text: string;
}

export function headingOutline(root: ParentNode): HeadingEntry[] {
  const nodes = root.querySelectorAll<HTMLElement>(
    'h1, h2, h3, h4, h5, h6, [role="heading"][aria-level]',
  );
  return Array.from(nodes).map((node) => ({
    level:
      node.getAttribute('role') === 'heading'
        ? Number(node.getAttribute('aria-level'))
        : Number(node.tagName.slice(1)),
    text: (node.textContent ?? '').replace(/\s+/g, ' ').trim(),
  }));
}

export function headingOrderProblems(
  root: ParentNode,
  { page = true }: { page?: boolean } = {},
): string[] {
  const outline = headingOutline(root);
  const problems: string[] = [];
  if (page) {
    const h1s = outline.filter((h) => h.level === 1);
    if (h1s.length !== 1) {
      problems.push(
        `expected one <h1>, found ${h1s.length}: ${h1s.map((h) => h.text).join(' | ')}`,
      );
    }
    if (outline.length > 0 && outline[0].level !== 1) {
      problems.push(
        `the first heading is <h${outline[0].level}> "${outline[0].text}", not the <h1>`,
      );
    }
  }
  outline.forEach((heading, index) => {
    if (index === 0) return;
    const previous = outline[index - 1];
    if (heading.level > previous.level + 1) {
      problems.push(
        `<h${previous.level}> "${previous.text}" is followed by <h${heading.level}> "${heading.text}"`,
      );
    }
  });
  return problems;
}
