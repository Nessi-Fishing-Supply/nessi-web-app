/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Container from '../index';

describe('Container', () => {
  it('defaults to the wide page column', () => {
    const { container } = render(<Container>content</Container>);
    expect(container.firstElementChild).toHaveAttribute('data-size', 'wide');
  });

  it('offers the prose measure for long-form copy', () => {
    const { container } = render(<Container size="prose">content</Container>);
    expect(container.firstElementChild).toHaveAttribute('data-size', 'prose');
  });

  it('can be the landmark itself rather than a wrapper around one', () => {
    render(
      <Container as="section" aria-label="Featured">
        content
      </Container>,
    );
    // A band that IS the section should not need a second nested element to carry the role.
    expect(screen.getByRole('region', { name: 'Featured' })).toBeInTheDocument();
  });
});
