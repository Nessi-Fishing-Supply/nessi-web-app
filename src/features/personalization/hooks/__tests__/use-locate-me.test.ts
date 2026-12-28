import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { LOCATION_ENDPOINT, useLocateMe } from '../use-locate-me';

const fetchMock = vi.fn();

function stubPosition(lat: number, lng: number) {
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: {
      getCurrentPosition: (success: PositionCallback) =>
        success({ coords: { latitude: lat, longitude: lng } } as GeolocationPosition),
    },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useLocateMe', () => {
  it('does nothing until asked', () => {
    stubPosition(36.16, -86.78);
    const { result } = renderHook(() => useLocateMe({ save: true }));
    expect(result.current.status).toBe('idle');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('finds the state and, when asked to save, sends only the state and a rounded position', async () => {
    stubPosition(36.1627, -86.7816);
    fetchMock.mockResolvedValue(
      new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    const onFound = vi.fn();
    const { result } = renderHook(() => useLocateMe({ save: true, onFound }));

    await act(() => result.current.locate());

    await waitFor(() => expect(result.current.status).toBe('found'));
    expect(result.current.location).toEqual({ state: 'TN', near: { lat: 36.2, lng: -86.8 } });
    expect(result.current.message).toMatch(/^Near Tennessee/);
    expect(onFound).toHaveBeenCalledWith({ state: 'TN', near: { lat: 36.2, lng: -86.8 } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(LOCATION_ENDPOINT);
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({
      state: 'TN',
      near: { lat: 36.2, lng: -86.8 },
    });
  });

  it('keeps the location to itself when not asked to save', async () => {
    stubPosition(44.98, -93.27);
    const { result } = renderHook(() => useLocateMe());
    await act(() => result.current.locate());
    await waitFor(() => expect(result.current.status).toBe('found'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says so when the save fails, and reports nothing as found', async () => {
    stubPosition(36.16, -86.78);
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }));
    const onFound = vi.fn();
    const { result } = renderHook(() => useLocateMe({ save: true, onFound }));

    await act(() => result.current.locate());

    await waitFor(() => expect(result.current.status).toBe('unsaved'));
    expect(result.current.location).toBeNull();
    expect(onFound).not.toHaveBeenCalled();
  });
});
