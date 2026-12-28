import { describe, it, expect } from 'vitest';
import { statesByDistance } from '../state-distance-order';
import { STATE_CENTROIDS } from '@/features/personalization/config/state-geo';

const NASHVILLE = { lat: 36.2, lng: -86.8 };
const EL_PASO = { lat: 31.8, lng: -106.4 };

describe('statesByDistance', () => {
  it('lists every state once', () => {
    const order = statesByDistance({ state: 'TN', ...NASHVILLE });
    expect(order).toHaveLength(Object.keys(STATE_CENTROIDS).length);
    expect(new Set(order).size).toBe(order.length);
  });

  it('puts the viewer’s state first, then its neighbors, then the far ones', () => {
    const order = statesByDistance({ state: 'TN', ...NASHVILLE });
    const rank = (code: string) => order.indexOf(code);

    expect(order[0]).toBe('TN');
    expect(order.slice(1, 4).sort()).toEqual(['AL', 'IN', 'KY']);
    // Nearer states before farther ones, all the way out.
    expect(rank('KY')).toBeLessThan(rank('AR'));
    expect(rank('AR')).toBeLessThan(rank('TX'));
    expect(rank('TX')).toBeLessThan(rank('CO'));
    expect(rank('CO')).toBeLessThan(rank('WA'));
    expect(rank('WA')).toBeLessThan(rank('AK'));
    expect(order.at(-1)).toBe('HI');
  });

  it('keeps the viewer’s own state first even where a neighbor’s middle is closer', () => {
    // El Paso is nearer the middle of New Mexico than the middle of Texas.
    const order = statesByDistance({ state: 'TX', ...EL_PASO });
    expect(order.slice(0, 2)).toEqual(['TX', 'NM']);
    expect(order.filter((code) => code === 'TX')).toHaveLength(1);
  });

  it('measures from the position given, not from the state’s middle', () => {
    // Memphis, in Tennessee's south-west corner, against Bristol in its north-east one.
    const fromMemphis = statesByDistance({ state: 'TN', lat: 35.1, lng: -90.0 });
    const fromBristol = statesByDistance({ state: 'TN', lat: 36.6, lng: -82.2 });
    expect(fromMemphis.indexOf('AR')).toBeLessThan(fromMemphis.indexOf('VA'));
    expect(fromBristol.indexOf('VA')).toBeLessThan(fromBristol.indexOf('AR'));
  });

  it('orders by distance alone when the state is unknown, and is the same every time', () => {
    const order = statesByDistance({ state: null, ...NASHVILLE });
    expect(order[0]).toBe('TN');
    expect(statesByDistance({ state: 'zz', ...NASHVILLE })).toEqual(order);
    expect(statesByDistance({ state: null, ...NASHVILLE })).toEqual(order);
  });

  it('reads a lower-case state code', () => {
    expect(statesByDistance({ state: 'tx', ...EL_PASO })[0]).toBe('TX');
  });
});
