/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import RatingDisplay from '../index';

beforeEach(() => {
  cleanup();
});

/** The clipped overlay row — the element whose inline width encodes the fraction. */
function fillRow(container: HTMLElement): HTMLElement {
  const rows = container.querySelectorAll('[aria-hidden="true"]');
  return rows[1] as HTMLElement;
}

describe('RatingDisplay', () => {
  describe('the zero case renders nothing', () => {
    it('renders nothing when there are no reviews', () => {
      const { container } = render(<RatingDisplay average={0} count={0} />);
      expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing even when an average is supplied without any reviews', () => {
      const { container } = render(<RatingDisplay average={4.6} count={0} />);
      expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing for a negative count', () => {
      const { container } = render(<RatingDisplay average={4.6} count={-3} />);
      expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing when count is not a number', () => {
      const { container } = render(<RatingDisplay average={4.6} count={NaN} />);
      expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing when average is not a number', () => {
      const { container } = render(<RatingDisplay average={NaN} count={12} />);
      expect(container).toBeEmptyDOMElement();
    });
  });

  describe('the opt-in empty state', () => {
    it('still renders nothing by default when there are no reviews', () => {
      const { container } = render(<RatingDisplay average={0} count={0} />);
      expect(container).toBeEmptyDOMElement();
    });

    it('renders the design system no-data line when asked', () => {
      render(<RatingDisplay average={0} count={0} showEmptyState />);
      expect(screen.getByText('New seller — no reviews yet')).toBeInTheDocument();
    });

    it('renders no stars in the empty state', () => {
      const { container } = render(<RatingDisplay average={0} count={0} showEmptyState />);
      expect(container.querySelectorAll('svg')).toHaveLength(0);
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('falls back to the empty state for unusable numbers rather than rendering a rating', () => {
      render(<RatingDisplay average={NaN} count={12} showEmptyState />);
      expect(screen.getByText('New seller — no reviews yet')).toBeInTheDocument();
    });

    it('shows the rating, not the empty state, as soon as there is one review', () => {
      render(<RatingDisplay average={4.6} count={1} showEmptyState />);
      expect(screen.queryByText('New seller — no reviews yet')).not.toBeInTheDocument();
      expect(screen.getByRole('img')).toHaveAccessibleName('Rated 4.6 out of 5, across 1 review');
    });
  });

  describe('fills to the fraction rather than rounding', () => {
    it('clips the filled row to average / 5 as a percentage', () => {
      const { container } = render(<RatingDisplay average={4.6} count={45} />);
      expect(fillRow(container).style.width).toBe('92%');
    });

    it('does not round a fraction up to a whole star', () => {
      const { container } = render(<RatingDisplay average={4.9} count={124} />);
      expect(fillRow(container).style.width).not.toBe('100%');
      expect(fillRow(container).style.width).toBe('98%');
    });

    it('fills exactly one star for a one star average', () => {
      const { container } = render(<RatingDisplay average={1} count={3} />);
      expect(fillRow(container).style.width).toBe('20%');
    });

    it('clamps an average above the scale to a full row', () => {
      const { container } = render(<RatingDisplay average={7.2} count={9} />);
      expect(fillRow(container).style.width).toBe('100%');
      expect(screen.getByRole('img')).toHaveAccessibleName('Rated 5.0 out of 5, across 9 reviews');
    });

    it('clamps a negative average to an empty row', () => {
      const { container } = render(<RatingDisplay average={-2} count={9} />);
      expect(fillRow(container).style.width).toBe('0%');
    });
  });

  describe('accessibility', () => {
    it('exposes one labeled image carrying the real value and count', () => {
      render(<RatingDisplay average={4.6} count={45} />);
      expect(screen.getByRole('img')).toHaveAccessibleName('Rated 4.6 out of 5, across 45 reviews');
    });

    it('uses the singular noun for a single review', () => {
      render(<RatingDisplay average={5} count={1} />);
      expect(screen.getByRole('img')).toHaveAccessibleName('Rated 5.0 out of 5, across 1 review');
    });

    it('hides both glyph rows from assistive technology', () => {
      const { container } = render(<RatingDisplay average={3.2} count={8} />);
      const hidden = container.querySelectorAll('[aria-hidden="true"]');
      expect(hidden).toHaveLength(2);
      expect(hidden[0].querySelectorAll('svg')).toHaveLength(5);
      expect(hidden[1].querySelectorAll('svg')).toHaveLength(5);
    });

    it('reports the same accessible name in the compact size', () => {
      render(<RatingDisplay average={4.9} count={124} size="sm" />);
      expect(screen.getByRole('img')).toHaveAccessibleName(
        'Rated 4.9 out of 5, across 124 reviews',
      );
    });
  });

  describe('visible text', () => {
    it('renders the average to one decimal', () => {
      render(<RatingDisplay average={4} count={17} />);
      expect(screen.getByText('4.0')).toBeInTheDocument();
    });

    it('spells the count out at the default size', () => {
      render(<RatingDisplay average={4.6} count={45} />);
      expect(screen.getByText('across 45 reviews')).toBeInTheDocument();
    });

    it('abbreviates the count in the compact size', () => {
      render(<RatingDisplay average={4.9} count={124} size="sm" />);
      expect(screen.getByText('(124)')).toBeInTheDocument();
    });
  });

  describe('props', () => {
    it('defaults to the md size', () => {
      const { container } = render(<RatingDisplay average={4.6} count={45} />);
      expect((container.firstChild as HTMLElement).className).toMatch(/md/);
    });

    it('applies the sm size class when asked', () => {
      const { container } = render(<RatingDisplay average={4.6} count={45} size="sm" />);
      expect((container.firstChild as HTMLElement).className).toMatch(/sm/);
    });

    it('forwards className to the root element', () => {
      const { container } = render(<RatingDisplay average={4.6} count={45} className="extra" />);
      expect((container.firstChild as HTMLElement).className).toContain('extra');
    });
  });
});
