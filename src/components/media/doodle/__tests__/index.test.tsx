/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as doodles from '../index';

afterEach(cleanup);

// The one place every drawing is listed: the shared module keeps no lookup of its own.
const DRAWINGS = Object.entries(doodles);

describe('doodles', () => {
  it('exports each drawing under its own name, and nothing else', () => {
    expect(DRAWINGS.length).toBeGreaterThanOrEqual(20);
    for (const [name, Drawing] of DRAWINGS) {
      expect(name).toMatch(/^[A-Z][A-Za-z]+Doodle$/);
      expect(typeof Drawing).toBe('function');
    }
  });

  it.each(DRAWINGS)('%s is one square plate that draws something', (_name, Drawing) => {
    const { container } = render(<Drawing />);
    const plates = container.querySelectorAll('svg');
    expect(plates).toHaveLength(1);
    expect(plates[0]).toHaveAttribute('viewBox', '0 0 120 120');
    expect(plates[0].querySelectorAll('path, circle, rect, ellipse').length).toBeGreaterThan(1);
  });

  it.each(DRAWINGS)('%s is decoration: hidden, unfocusable, unnamed', (_name, Drawing) => {
    const { container } = render(<Drawing />);
    const plate = container.querySelector('svg');
    expect(plate).toHaveAttribute('aria-hidden', 'true');
    expect(plate).toHaveAttribute('focusable', 'false');
    expect(plate).not.toHaveAttribute('role');
    expect(container.querySelector('title, desc')).toBeNull();
  });

  it.each(DRAWINGS)(
    '%s sets no size or color of its own, so its frame decides',
    (_name, Drawing) => {
      const { container } = render(<Drawing />);
      const plate = container.querySelector('svg');
      expect(plate).not.toHaveAttribute('width');
      expect(plate).not.toHaveAttribute('height');
      expect(container.querySelector('[fill^="#"], [stroke^="#"], [style]')).toBeNull();
    },
  );

  it.each(DRAWINGS)('%s renders on the server, with no client code', (_name, Drawing) => {
    expect(renderToStaticMarkup(<Drawing />)).toMatch(/^<svg[^>]*aria-hidden="true"/);
  });

  it('draws a different picture for every meaning', () => {
    const markup = DRAWINGS.map(([, Drawing]) => renderToStaticMarkup(<Drawing />));
    expect(new Set(markup).size).toBe(DRAWINGS.length);
  });
});
