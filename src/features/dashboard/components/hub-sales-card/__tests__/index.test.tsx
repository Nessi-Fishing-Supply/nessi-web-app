/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubSalesCard from '../index';

beforeEach(() => {
  cleanup();
});

describe('HubSalesCard', () => {
  it('renders the sparkline and an sr-only summary', () => {
    const { container } = render(
      <HubSalesCard
        weeklyOrders={[0, 1, 0, 2, 1, 0, 3, 1]}
        ordersLast8Weeks={8}
        ordersThisWeek={1}
      />,
    );
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(screen.getByText('8 orders in the last 8 weeks, 1 this week')).toHaveClass('sr-only');
  });
});
