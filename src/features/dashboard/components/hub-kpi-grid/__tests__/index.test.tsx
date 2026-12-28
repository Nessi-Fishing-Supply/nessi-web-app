/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubKpiGrid from '../index';

beforeEach(() => {
  cleanup();
});

describe('HubKpiGrid', () => {
  it('renders one tile per entry with label and value', () => {
    render(
      <HubKpiGrid
        tiles={[
          { id: 'a', label: 'Active Listings', value: '3' },
          { id: 'b', label: 'To Ship', value: '1' },
        ]}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Active Listings')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('renders the em-dash placeholder while a tile is loading', () => {
    render(
      <HubKpiGrid tiles={[{ id: 'a', label: 'Sales This Month', value: '9', isLoading: true }]} />,
    );
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('9')).not.toBeInTheDocument();
  });
});
