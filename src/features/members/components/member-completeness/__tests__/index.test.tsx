/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import MemberCompleteness from '../index';
import type { Member } from '@/features/members/types/member';

const member = (fields: Record<string, unknown>) => fields as unknown as Member;

const complete = {
  avatar_url: 'https://example.test/a.webp',
  bio: 'Tailwater regular.',
  primary_species: ['trout'],
  primary_technique: ['fly'],
  home_state: 'TN',
};

describe('Profile Completeness', () => {
  afterEach(cleanup);

  it('says exactly what is still missing', () => {
    render(
      <MemberCompleteness
        member={member({ ...complete, avatar_url: null, primary_technique: [] })}
      />,
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60');
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('Still to add: a profile photo and how you fish.')).toBeInTheDocument();
  });

  it('joins three or more missing parts as a sentence', () => {
    render(
      <MemberCompleteness
        member={member({ ...complete, bio: null, home_state: null, primary_species: null })}
      />,
    );
    expect(
      screen.getByText('Still to add: a bio, what you fish for and your home state.'),
    ).toBeInTheDocument();
  });

  it('names a single missing part without a list', () => {
    render(<MemberCompleteness member={member({ ...complete, home_state: null })} />);
    expect(screen.getByText('Still to add: your home state.')).toBeInTheDocument();
  });

  it('renders nothing once the profile is complete', () => {
    const { container } = render(<MemberCompleteness member={member(complete)} />);
    expect(container).toBeEmptyDOMElement();
  });
});
