/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import KpiStatTile from '../index';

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

  it('applies trendUp class for up direction', () => {
    const { container } = render(
      <KpiStatTile
        label="Revenue"
        value="$500"
        trend={{ direction: 'up', value: '+5%', period: 'vs last month' }}
      />,
    );
    expect(container.querySelector('[class*="trendUp"]')).toBeInTheDocument();
  });

  it('applies trendDown class for down direction', () => {
    const { container } = render(
      <KpiStatTile
        label="Returns"
        value="3"
        trend={{ direction: 'down', value: '-2%', period: 'vs last month' }}
      />,
    );
    expect(container.querySelector('[class*="trendDown"]')).toBeInTheDocument();
  });

  it('applies trendFlat class for flat direction', () => {
    const { container } = render(
      <KpiStatTile
        label="Views"
        value="120"
        trend={{ direction: 'flat', value: '0%', period: 'vs last week' }}
      />,
    );
    expect(container.querySelector('[class*="trendFlat"]')).toBeInTheDocument();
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
});
