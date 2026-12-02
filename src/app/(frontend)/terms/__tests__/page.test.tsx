import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import TermsPage, { metadata } from '../page';

afterEach(cleanup);

/**
 * The terms are a first-pass draft for counsel, not terms in effect. What must never regress: the
 * page says so before anything else, says when the draft was written, and every entry in its
 * contents leads to a section that exists.
 */
describe('Terms of service page', () => {
  it('names the page with a single h1', () => {
    render(<TermsPage />);
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Terms of service');
  });

  it('opens with a notice that this is a dated draft that is not in effect', () => {
    render(<TermsPage />);
    const notice = screen.getByRole('note');
    expect(notice).toHaveTextContent(/draft/i);
    expect(notice).toHaveTextContent(/not in effect/i);
    expect(notice).toHaveTextContent('December 2, 2026');
  });

  it('shows when it was last updated', () => {
    render(<TermsPage />);
    expect(screen.getByText(/last updated/i)).toHaveTextContent('December 2, 2026');
  });

  it('links every contents entry to a numbered section on the page', () => {
    const { container } = render(<TermsPage />);
    const nav = screen.getByRole('navigation', { name: 'Contents' });
    const links = within(nav).getAllByRole('link');
    expect(links.length).toBeGreaterThanOrEqual(15);
    links.forEach((link, index) => {
      const id = link.getAttribute('href')!.replace('#', '');
      const target = container.querySelector(`[id="${id}"]`);
      expect(target, `no section for ${id}`).not.toBeNull();
      expect(target!.textContent).toMatch(new RegExp(`^${index + 1}\\.`));
    });
  });

  it.each([
    /who can use nessi/i,
    /buying/i,
    /selling/i,
    /fees/i,
    /shops/i,
    /offers and messages/i,
    /not allowed/i,
    /reviews/i,
    /cancellations, refunds and chargebacks/i,
    /deleting your account/i,
    /limitation of liability/i,
    /disputes and governing law/i,
    /changes to these terms/i,
    /contact/i,
  ])('has a section on %s', (name) => {
    render(<TermsPage />);
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
  });

  it('states the fee the product actually charges', () => {
    render(<TermsPage />);
    expect(screen.getAllByText(/6 percent/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/99¢/).length).toBeGreaterThan(0);
  });

  it('leaves the legal entity and jurisdiction as marked blanks rather than guessing', () => {
    render(<TermsPage />);
    expect(screen.getAllByText(/for counsel/i).length).toBeGreaterThanOrEqual(2);
  });

  it('gives the support address as a mail link', () => {
    render(<TermsPage />);
    const links = screen.getAllByRole('link', { name: 'support@nessifishingsupply.com' });
    expect(links[0]).toHaveAttribute('href', 'mailto:support@nessifishingsupply.com');
  });

  it('describes itself as a draft in its metadata', () => {
    expect(metadata.title).toBe('Terms of service');
    expect(String(metadata.description)).toMatch(/draft/i);
  });
});
