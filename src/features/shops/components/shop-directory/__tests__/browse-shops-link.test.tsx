/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import BrowseShopsLink from '../browse-shops-link';

afterEach(cleanup);

describe('BrowseShopsLink', () => {
  it('is one link to the shops directory, named for where it goes', () => {
    render(<BrowseShopsLink />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/shops');
    expect(links[0]).toHaveAccessibleName(/Shops on Nessi/);
    expect(links[0]).toHaveAccessibleName(/Browse Shops/);
  });

  it('adds no heading to the section it sits in', () => {
    render(<BrowseShopsLink />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
