/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import type { SVGProps } from 'react';
import KpiStatTile from '../index';

// react-icons renders bare, aria-hidden <svg> elements with no accessible name,
// so the direction-to-icon map is unobservable without stable ids on the icons.
vi.mock('react-icons/hi', () => ({
  HiArrowUp: (props: SVGProps<SVGSVGElement>) => <svg data-testid="icon-arrow-up" {...props} />,
  HiArrowDown: (props: SVGProps<SVGSVGElement>) => <svg data-testid="icon-arrow-down" {...props} />,
  HiMinus: (props: SVGProps<SVGSVGElement>) => <svg data-testid="icon-minus" {...props} />,
}));

beforeEach(() => {
  cleanup();
});

describe('KpiStatTile', () => {
  it('renders the label and value', () => {
    render(
      <KpiStatTile
        label="Total Sales"
        value="$1,240"
        trend={{ direction: 'up', value: '+12%', period: 'vs last week' }}
      />,
    );
    expect(screen.getByText('Total Sales')).toBeInTheDocument();
    expect(screen.getByText('$1,240')).toBeInTheDocument();
  });

  it('renders trend value and period text', () => {
    render(
      <KpiStatTile
        label="Orders"
        value="34"
        trend={{ direction: 'up', value: '+12%', period: 'vs last week' }}
      />,
    );
    expect(screen.getByText('+12%')).toBeInTheDocument();
    expect(screen.getByText('vs last week')).toBeInTheDocument();
  });

  it('renders without a trend row when trend is omitted', () => {
    const { container } = render(<KpiStatTile label="Active listings" value="12" />);
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(container.querySelector('[class*="trend"]')).toBeNull();
  });

  it('shows an em dash placeholder and aria-busy while loading', () => {
    const { container } = render(<KpiStatTile label="To ship" value="4" isLoading />);
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('4')).not.toBeInTheDocument();
  });

  it('is not busy once loaded', () => {
    const { container } = render(<KpiStatTile label="To ship" value="4" />);
    expect(container.firstElementChild).not.toHaveAttribute('aria-busy');
  });

  it('renders the arrow matching the trend direction', () => {
    render(
      <KpiStatTile
        label="Sales"
        value="1"
        trend={{ direction: 'up', value: '+1%', period: 'wk' }}
      />,
    );
    expect(screen.getByTestId('icon-arrow-up')).toBeInTheDocument();

    cleanup();
    render(
      <KpiStatTile
        label="Sales"
        value="1"
        trend={{ direction: 'down', value: '-1%', period: 'wk' }}
      />,
    );
    expect(screen.getByTestId('icon-arrow-down')).toBeInTheDocument();

    cleanup();
    render(
      <KpiStatTile
        label="Sales"
        value="1"
        trend={{ direction: 'flat', value: '0%', period: 'wk' }}
      />,
    );
    expect(screen.getByTestId('icon-minus')).toBeInTheDocument();
  });
});
