import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import ProfileHeader from '../index';

const base = {
  name: 'Priya Nair',
  handle: 'priya-nair',
  avatarUrl: null,
  avatarAlt: "Priya Nair's avatar",
  meta: [],
  facts: [],
};

afterEach(cleanup);

describe('ProfileHeader', () => {
  it('names the page with the member and shows their handle', () => {
    render(<ProfileHeader {...base} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Priya Nair' })).toBeInTheDocument();
    expect(screen.getByText('@priya-nair')).toBeInTheDocument();
  });

  it('shows the bio, the meta line and the actions it is given', () => {
    render(
      <ProfileHeader
        {...base}
        lead="Front Range tailwaters."
        meta={[
          { id: 'place', text: 'Based in Colorado' },
          { id: 'years', text: '8 years fishing' },
        ]}
        actions={<button type="button">Follow</button>}
      />,
    );
    expect(screen.getByText('Front Range tailwaters.')).toBeInTheDocument();
    expect(screen.getByText('Based in Colorado')).toBeInTheDocument();
    expect(screen.getByText('8 years fishing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Follow' })).toBeInTheDocument();
  });

  it('lists what they fish for under its label, and leaves an empty group out', () => {
    render(
      <ProfileHeader
        {...base}
        interests={[
          { label: 'Fishes For', tone: 'primary', items: ['Trout', 'Walleye'] },
          { label: 'Fishing Style', tone: 'secondary', items: [] },
        ]}
      />,
    );
    const group = screen.getByText('Fishes For').closest('div') as HTMLElement;
    expect(within(group).getByText('Trout')).toBeInTheDocument();
    expect(within(group).getByText('Walleye')).toBeInTheDocument();
    expect(screen.queryByText('Fishing Style')).not.toBeInTheDocument();
  });

  it('pairs each figure with its label and links the rating to the reviews', () => {
    render(
      <ProfileHeader
        {...base}
        reviewsHref="#reviews"
        followers={<span>23</span>}
        facts={[
          { id: 'rating', value: '4.7', label: '3 Reviews' },
          { id: 'followers', value: '22', label: 'Followers' },
          { id: 'joined', value: '2026', label: 'Joined' },
        ]}
      />,
    );
    const rating = screen.getByRole('link', { name: '4.7 out of 5' });
    expect(rating).toHaveAttribute('href', '#reviews');
    expect(screen.getByText('3 Reviews').tagName).toBe('DT');
    // The live follower figure replaces the server's count.
    expect(screen.getByText('23')).toBeInTheDocument();
    expect(screen.queryByText('22')).not.toBeInTheDocument();
    expect(screen.getByText('2026').tagName).toBe('DD');
  });

  it('shows the rating as plain text when the page has no reviews section to link to', () => {
    render(<ProfileHeader {...base} facts={[{ id: 'rating', value: '5.0', label: '1 Review' }]} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('5.0')).toBeInTheDocument();
  });

  it('renders no facts row and no about block when there is nothing to say', () => {
    const { container } = render(<ProfileHeader {...base} />);
    expect(container.querySelector('dl')).toBeNull();
    expect(container.querySelector('ul')).toBeNull();
  });
});
