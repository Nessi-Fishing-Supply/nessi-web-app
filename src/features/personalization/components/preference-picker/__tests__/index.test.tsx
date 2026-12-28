/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import PreferencePicker, { PREFERENCES_ENDPOINT } from '../index';

const nav = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: nav.refresh, push: vi.fn(), replace: vi.fn() }),
}));

const fetchMock = vi.fn();

function respond(status: number, body: unknown) {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

/** The one request the picker made: its method and its parsed body. */
function sentRequest() {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { url, method: init.method, body: init.body ? JSON.parse(init.body as string) : null };
}

const BRANDS = ['Orvis', 'Penn', 'Simms'];
const STATE_COUNTS = { CO: 9, TX: 1 };

function renderPicker(props: Partial<Parameters<typeof PreferencePicker>[0]> = {}) {
  return render(
    <PreferencePicker
      intro={<h2>Just for You</h2>}
      initial={null}
      brands={BRANDS}
      stateCounts={STATE_COUNTS}
      {...props}
    />,
  );
}

const question = () => screen.getByRole('heading', { level: 3 });
// The forward button reads "Skip" on the first question until a state is chosen.
const next = () => fireEvent.click(screen.getByRole('button', { name: /^(Next|Skip)$/ }));
const stepStatus = () => screen.getByText(/^Step \d of 3$/);
const map = () => screen.getByRole('group', { name: 'Choose Your State on the Map' });
const stateButton = (name: RegExp) => within(map()).getByRole('button', { name });
const locateButton = () => screen.getByRole('button', { name: 'Use My Location' });

/** Stand in for the browser's geolocation: answer with a position, or fail with an error code. */
function stubGeolocation(answer: { lat: number; lng: number } | { code: number }) {
  const getCurrentPosition = vi.fn(
    (
      success: PositionCallback,
      failure?: PositionErrorCallback | null,
      _options?: PositionOptions,
    ) => {
      if ('code' in answer) failure?.({ code: answer.code } as GeolocationPositionError);
      else
        success({ coords: { latitude: answer.lat, longitude: answer.lng } } as GeolocationPosition);
    },
  );
  vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
  return getCurrentPosition;
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PreferencePicker', () => {
  it('walks the three questions and sends exactly what was chosen', async () => {
    respond(200, { preferences: {} });
    const onDone = vi.fn();
    renderPicker({ onDone });

    expect(question()).toHaveTextContent('Where do you fish?');
    expect(stepStatus()).toHaveTextContent('Step 1 of 3');

    const colorado = within(map()).getByRole('button', { name: 'Colorado, 9 listings for sale' });
    expect(stateButton(/^Wyoming/)).toHaveAccessibleName('Wyoming, nothing listed yet');
    expect(colorado).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(colorado);
    expect(colorado).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Colorado: 9 listings for sale right now.')).toBeInTheDocument();

    next();
    expect(question()).toHaveTextContent('How do you fish?');
    expect(stepStatus()).toHaveTextContent('Step 2 of 3');

    // What is common in Colorado is listed first and labeled, and nothing is chosen for them.
    const popular = screen.getByRole('group', { name: 'Popular in Colorado' });
    expect(within(popular).getAllByRole('button')).toHaveLength(3);
    expect(within(popular).getByRole('button', { name: /^Fly Fishing/ })).toBeInTheDocument();
    const more = screen.getByRole('group', { name: 'More Ways to Fish' });
    expect(within(more).getAllByRole('button')).toHaveLength(9);
    for (const group of [popular, more]) {
      expect(within(group).queryAllByRole('button', { pressed: true })).toHaveLength(0);
    }
    fireEvent.click(screen.getByRole('button', { name: /^Fly Fishing/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Trout Streams/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Bass/ }));
    // Changing one's mind: a second press takes the answer back.
    fireEvent.click(screen.getByRole('button', { name: /^Bass/ }));

    next();
    expect(question()).toHaveTextContent('What are you shopping for?');
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Gear' })).getByRole('button', { name: 'Reels' }),
    );
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Brands' })).getByRole('button', { name: 'Orvis' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show My Picks' }));

    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1));
    expect(sentRequest()).toEqual({
      url: PREFERENCES_ENDPOINT,
      method: 'POST',
      body: {
        state: 'CO',
        near: null,
        styles: ['fly', 'trout'],
        categories: ['reels'],
        brands: ['Orvis'],
      },
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('moves focus to the new question on every step, but takes none on load', () => {
    renderPicker();
    expect(document.activeElement).toBe(document.body);

    next();
    expect(document.activeElement).toBe(question());
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(question()).toHaveTextContent('Where do you fish?');
    expect(document.activeElement).toBe(question());
  });

  it('asks for one answer before saving, and sends nothing until there is one', async () => {
    renderPicker();
    next();
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Show My Picks' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Pick at least one thing');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(nav.refresh).not.toHaveBeenCalled();
  });

  it('says so when the save fails and lets the visitor try again', async () => {
    respond(500, { error: 'boom' });
    renderPicker({ initial: { state: 'TX', near: null, styles: [], categories: [], brands: [] } });
    next();
    next();
    const save = screen.getByRole('button', { name: 'Show My Picks' });
    fireEvent.click(save);

    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t save your picks');
    expect(nav.refresh).not.toHaveBeenCalled();
    await waitFor(() => expect(save).not.toHaveAttribute('aria-busy', 'true'));

    respond(200, { preferences: {} });
    fireEvent.click(save);
    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1));
  });

  it('marks the button busy while the save is in flight', async () => {
    let finish: (response: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (finish = resolve)));
    renderPicker({ initial: { state: 'TX', near: null, styles: [], categories: [], brands: [] } });
    next();
    next();
    const save = screen.getByRole('button', { name: 'Show My Picks' });
    fireEvent.click(save);

    await waitFor(() => expect(save).toHaveAttribute('aria-busy', 'true'));
    // A second press while busy does not send a second request.
    fireEvent.click(save);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    finish(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1));
  });

  it('opens prefilled when editing, keeps a chosen brand that left the list, and can cancel', () => {
    const onCancel = vi.fn();
    renderPicker({
      editing: true,
      onCancel,
      initial: {
        state: 'CO',
        near: null,
        styles: ['ice'],
        categories: ['lures'],
        brands: ['Vexilar'],
      },
    });

    // Opened by the visitor, so it takes focus.
    expect(document.activeElement).toBe(question());
    expect(screen.getByRole('button', { name: /^Colorado/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    next();
    expect(screen.getByRole('button', { name: /^Ice Fishing/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    next();
    expect(screen.getByRole('button', { name: 'Lures' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Vexilar' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forgets saved picks with a DELETE', async () => {
    respond(200, { success: true });
    const onDone = vi.fn();
    renderPicker({
      editing: true,
      onDone,
      initial: { state: 'CO', near: null, styles: [], categories: [], brands: [] },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Forget My Picks' }));

    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1));
    expect(sentRequest()).toEqual({ url: PREFERENCES_ENDPOINT, method: 'DELETE', body: null });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('chooses the state from the menu too, and the map shows the choice', () => {
    renderPicker();
    fireEvent.change(screen.getByLabelText('Or Choose Your State'), { target: { value: 'TX' } });
    expect(stateButton(/^Texas/)).toHaveAttribute('aria-pressed', 'true');
    // The chosen state keeps its name and count on the map.
    expect(screen.getByText('Texas · 1 listing')).toBeInTheDocument();
    // Choosing zooms in; one control goes out to the whole map and back.
    fireEvent.click(screen.getByRole('button', { name: 'Whole Map' }));
    expect(screen.getByRole('button', { name: 'Zoom to Texas' })).toBeInTheDocument();
  });

  it('is one tab stop on the map: arrows move by name, Enter chooses, Enter again clears', () => {
    renderPicker();
    const states = within(map()).getAllByRole('button');
    expect(states).toHaveLength(51);
    expect(states.filter((state) => state.getAttribute('tabindex') === '0')).toHaveLength(1);

    const alabama = stateButton(/^Alabama/);
    alabama.focus();
    fireEvent.keyDown(alabama, { key: 'ArrowRight' });
    const alaska = stateButton(/^Alaska/);
    expect(document.activeElement).toBe(alaska);
    expect(states.filter((state) => state.getAttribute('tabindex') === '0')).toEqual([alaska]);

    fireEvent.keyDown(alaska, { key: 'Enter' });
    expect(alaska).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Or Choose Your State')).toHaveValue('AK');
    fireEvent.keyDown(alaska, { key: ' ' });
    expect(alaska).toHaveAttribute('aria-pressed', 'false');

    fireEvent.keyDown(alaska, { key: 'End' });
    expect(document.activeElement).toBe(stateButton(/^Wyoming/));
  });

  it('offers a chip for each small Northeast state', () => {
    renderPicker();
    fireEvent.click(screen.getByText('RI'));
    expect(stateButton(/^Rhode Island/)).toHaveAttribute('aria-pressed', 'true');
  });

  it('lists every style in one group when no state is chosen', () => {
    renderPicker();
    next();
    expect(screen.queryByText(/^Popular in/)).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'How do you fish?' })).getAllByRole('button'),
    ).toHaveLength(12);
  });

  describe('Use My Location', () => {
    it('never asks the browser until the button is pressed', () => {
      const getCurrentPosition = stubGeolocation({ lat: 36.16, lng: -86.78 });
      renderPicker();
      expect(getCurrentPosition).not.toHaveBeenCalled();
    });

    it('finds the state, says so, marks the map and saves only a rounded position', async () => {
      respond(200, { preferences: {} });
      const getCurrentPosition = stubGeolocation({ lat: 36.1627, lng: -86.7816 });
      renderPicker();

      fireEvent.click(locateButton());
      expect(
        await screen.findByText('Near Tennessee. Not right? Pick your state instead.'),
      ).toHaveAttribute('role', 'status');
      expect(getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(getCurrentPosition.mock.calls[0][2]).toMatchObject({ enableHighAccuracy: false });
      expect(stateButton(/^Tennessee/)).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByLabelText('Or Choose Your State')).toHaveValue('TN');
      expect(screen.getByText(/A dot marks your rough location/)).toBeInTheDocument();

      next();
      next();
      fireEvent.click(screen.getByRole('button', { name: 'Show My Picks' }));
      await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1));
      expect(sentRequest().body).toEqual({
        state: 'TN',
        near: { lat: 36.2, lng: -86.8 },
        styles: [],
        categories: [],
        brands: [],
      });
    });

    it('is busy while the browser is deciding', async () => {
      let answer: PositionCallback = () => {};
      vi.stubGlobal('navigator', {
        ...navigator,
        geolocation: { getCurrentPosition: (success: PositionCallback) => (answer = success) },
      });
      renderPicker();
      fireEvent.click(locateButton());
      expect(locateButton()).toHaveAttribute('aria-busy', 'true');

      answer({ coords: { latitude: 44.98, longitude: -93.27 } } as GeolocationPosition);
      await screen.findByText(/^Near Minnesota/);
      expect(locateButton()).not.toHaveAttribute('aria-busy', 'true');
    });

    it.each([
      ['refused', { code: 1 }, 'No problem. Pick your state instead.'],
      [
        'no signal',
        { code: 2 },
        'We could not get a location from this device. Pick your state instead.',
      ],
      ['too slow', { code: 3 }, 'That took too long. Pick your state instead.'],
      [
        'abroad',
        { lat: 51.5, lng: -0.12 },
        'That does not look like the United States. Pick the state you fish in.',
      ],
    ])('falls back to the map with one calm line when %s', async (_case, answer, line) => {
      stubGeolocation(answer);
      renderPicker();
      fireEvent.click(locateButton());

      expect(await screen.findByText(line)).toHaveAttribute('role', 'status');
      expect(within(map()).queryAllByRole('button', { pressed: true })).toHaveLength(0);
      // No dead end: the button is still there, and the map still works.
      expect(locateButton()).toBeEnabled();
      fireEvent.click(stateButton(/^Florida/));
      expect(stateButton(/^Florida/)).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByText(line)).not.toBeInTheDocument();
    });

    it('says so when the browser has no location service at all', async () => {
      vi.stubGlobal('navigator', { ...navigator, geolocation: undefined });
      renderPicker();
      fireEvent.click(locateButton());
      expect(
        await screen.findByText(
          'Location is not available in this browser. Pick your state instead.',
        ),
      ).toBeInTheDocument();
    });

    it('drops the shared position when a state it cannot be in is chosen by hand', async () => {
      respond(200, { preferences: {} });
      stubGeolocation({ lat: 36.16, lng: -86.78 });
      renderPicker();
      fireEvent.click(locateButton());
      await screen.findByText(/^Near Tennessee/);

      fireEvent.click(stateButton(/^Colorado/));
      next();
      next();
      fireEvent.click(screen.getByRole('button', { name: 'Show My Picks' }));
      await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1));
      expect(sentRequest().body).toMatchObject({ state: 'CO', near: null });
    });
  });
});
