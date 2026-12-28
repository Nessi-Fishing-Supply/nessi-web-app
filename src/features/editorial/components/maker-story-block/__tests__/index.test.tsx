/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import MakerStoryBlock from '../index';

const baseProps = {
  quote: 'Every cast tells a story.',
  author: 'Jane Doe',
  shopName: 'Handcrafted Rods',
  image: '/maker.webp',
  narrative: 'Jane has been crafting rods for over 20 years.',
  ctaLabel: 'Shop Now',
  ctaHref: '/shops/handcrafted-rods',
};

beforeEach(() => {
  cleanup();
});

describe('MakerStoryBlock', () => {
  it('renders the author cite with shop name', () => {
    render(<MakerStoryBlock {...baseProps} />);
    // Author text is inside a cite element alongside the shop name span
    const cite = document.querySelector('cite');
    expect(cite?.textContent).toContain('Jane Doe');
    expect(screen.getByText('Handcrafted Rods')).toBeInTheDocument();
  });

  it('renders the quote and the narrative', () => {
    render(<MakerStoryBlock {...baseProps} />);
    expect(screen.getByText('Every cast tells a story.')).toBeInTheDocument();
    expect(screen.getByText('Jane has been crafting rods for over 20 years.')).toBeInTheDocument();
  });

  it('renders a CTA link that points to ctaHref', () => {
    render(<MakerStoryBlock {...baseProps} />);
    const cta = screen.getByRole('link', { name: 'Shop Now' });
    expect(cta).toHaveAttribute('href', '/shops/handcrafted-rods');
  });

  it('renders the image caption when provided', () => {
    render(<MakerStoryBlock {...baseProps} imageCaption="Jane in her workshop" />);
    expect(screen.getByText('Jane in her workshop')).toBeInTheDocument();
  });

  it('names the photograph for the maker and the shop', () => {
    render(<MakerStoryBlock {...baseProps} />);
    expect(screen.getByRole('img', { name: 'Jane Doe from Handcrafted Rods' })).toBeInTheDocument();
  });

  it('renders the section heading under the id it is given', () => {
    render(
      <MakerStoryBlock
        {...baseProps}
        headingId="maker"
        eyebrow="Maker Story"
        title="From the Bench"
      />,
    );
    const heading = screen.getByRole('heading', { level: 2, name: 'From the Bench' });
    expect(heading).toHaveAttribute('id', 'maker');
    expect(screen.getByText('Maker Story')).toBeInTheDocument();
  });

  it('renders no heading of its own when it is given none', () => {
    render(<MakerStoryBlock {...baseProps} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
