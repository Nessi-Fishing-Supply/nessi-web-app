/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import SearchCorrectionNotice from '..';

describe('SearchCorrectionNotice', () => {
  afterEach(cleanup);

  it('names the words the results are for and what was typed', () => {
    render(
      <SearchCorrectionNotice
        correction={{ query: 'shimano stradic', original: 'shimnao stardic' }}
        insteadHref="/search?q=shimnao+stardic&exact=true"
      />,
    );

    expect(screen.getByText(/Showing results for/).closest('p')).toHaveTextContent(
      'Showing results for “shimano stradic”.',
    );
    expect(
      screen.getByRole('link', { name: 'Search Instead for “shimnao stardic”' }),
    ).toHaveAttribute('href', '/search?q=shimnao+stardic&exact=true');
  });

  it('offers no category link for an ordinary correction', () => {
    render(
      <SearchCorrectionNotice
        correction={{ query: 'shimano', original: 'shimanno' }}
        insteadHref="/search?q=shimanno&exact=true"
      />,
    );
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('links to the category, by its label, when the correction is a category', () => {
    render(
      <SearchCorrectionNotice
        correction={{ query: 'fly', original: 'flys', category: 'flies' }}
        insteadHref="/search?q=flys&exact=true"
      />,
    );
    expect(screen.getByRole('link', { name: 'Browse All Flies' })).toHaveAttribute(
      'href',
      '/category/flies',
    );
  });
});
