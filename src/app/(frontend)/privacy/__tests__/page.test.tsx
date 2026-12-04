import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import PrivacyPage, { metadata } from '../page';

afterEach(cleanup);

/**
 * The privacy policy is a first-pass draft for counsel. It must say so up front, with its date,
 * and every service it names as receiving data must be one the code actually uses.
 */
describe('Privacy policy page', () => {
  it('names the page with a single h1', () => {
    render(<PrivacyPage />);
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Privacy policy');
  });

  it('opens with a notice that this is a dated draft that is not in effect', () => {
    render(<PrivacyPage />);
    const notice = screen.getByRole('note');
    expect(notice).toHaveTextContent(/draft/i);
    expect(notice).toHaveTextContent(/not in effect/i);
    expect(notice).toHaveTextContent('December 2, 2026');
  });

  it('shows when it was last updated', () => {
    render(<PrivacyPage />);
    expect(screen.getByText(/last updated/i)).toHaveTextContent('December 2, 2026');
  });

  it('links every contents entry to a numbered section on the page', () => {
    const { container } = render(<PrivacyPage />);
    const nav = screen.getByRole('navigation', { name: 'Contents' });
    const links = within(nav).getAllByRole('link');
    expect(links.length).toBeGreaterThanOrEqual(10);
    links.forEach((link, index) => {
      const id = link.getAttribute('href')!.replace('#', '');
      const target = container.querySelector(`[id="${id}"]`);
      expect(target, `no section for ${id}`).not.toBeNull();
      expect(target!.textContent).toMatch(new RegExp(`^${index + 1}\\.`));
    });
  });

  it.each([
    /what we collect/i,
    /why we use it/i,
    /who we share it with/i,
    /what is public/i,
    /cookies and local storage/i,
    /how long we keep it/i,
    /your choices/i,
    /security/i,
    /children/i,
    /state privacy rights/i,
    /changes to this policy/i,
    /contact/i,
  ])('has a section on %s', (name) => {
    render(<PrivacyPage />);
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
  });

  it('names each service the code sends data to', () => {
    render(<PrivacyPage />);
    const sharing = screen.getByRole('heading', { level: 2, name: /who we share it with/i });
    const section = sharing.closest('section')!;
    for (const processor of ['Stripe', 'Supabase', 'Vercel', 'Resend']) {
      expect(section).toHaveTextContent(processor);
    }
  });

  it('names the two preference cookies the app sets', () => {
    render(<PrivacyPage />);
    const heading = screen.getByRole('heading', { level: 2, name: /cookies and local storage/i });
    const section = heading.closest('section')!;
    expect(section).toHaveTextContent('nessi-tz');
    expect(section).toHaveTextContent('nessi-ctx');
  });

  it('gives the support address as a mail link', () => {
    render(<PrivacyPage />);
    const links = screen.getAllByRole('link', { name: 'support@nessifishingsupply.com' });
    expect(links[0]).toHaveAttribute('href', 'mailto:support@nessifishingsupply.com');
  });

  it('describes itself as a draft in its metadata', () => {
    expect(metadata.title).toBe('Privacy policy');
    expect(String(metadata.description)).toMatch(/draft/i);
  });
});
