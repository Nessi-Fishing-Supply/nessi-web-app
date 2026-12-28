import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  COLOR_STUDY_STORAGE_KEY,
  chooseBand,
  chooseGround,
  getServerStudy,
  getStudy,
  parseBand,
  parseGround,
  restoreColorStudy,
  studyQuery,
  subscribe,
} from '../color-study';

const root = document.documentElement;
const stored = () => JSON.parse(window.sessionStorage.getItem(COLOR_STUDY_STORAGE_KEY) ?? 'null');

function reset(search = '') {
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, '', `/${search}`);
  root.removeAttribute('data-ground');
  root.removeAttribute('data-band');
}

beforeEach(() => reset());
afterEach(() => reset());

describe('parsing a choice', () => {
  it('reads a ground by name, in any case, the chosen ground by three names and the old one by two', () => {
    expect(parseGround('bone')).toBe('bone');
    expect(parseGround(' Harbor ')).toBe('harbor');
    expect(parseGround('current')).toBe('paper');
    expect(parseGround('paper')).toBe('paper');
    expect(parseGround('default')).toBe('paper');
    expect(parseGround('sand')).toBe('sand');
    expect(parseGround('before')).toBe('sand');
  });

  it('reads a band by name, and Pine wash however it is typed', () => {
    expect(parseBand('sage')).toBe('sage');
    expect(parseBand('pine')).toBe('pine');
    expect(parseBand('pine-wash')).toBe('pine');
    expect(parseBand('Pine Wash')).toBe('pine');
    expect(parseBand('paired')).toBe('paired');
  });

  it('answers null for a name it does not know', () => {
    expect(parseGround('cream')).toBeNull();
    expect(parseGround('sage')).toBeNull(); // a band is not a ground
    expect(parseBand('bone')).toBeNull();
    expect(parseGround(null)).toBeNull();
    expect(parseBand('')).toBeNull();
  });

  it('writes the query that reopens a choice', () => {
    expect(studyQuery({ ground: 'bone', band: 'sage' })).toBe('?ground=bone&band=sage');
    expect(studyQuery({ ground: 'sand', band: 'paired' })).toBe('?ground=sand&band=paired');
  });
});

describe('restoring the tab’s choice', () => {
  it('leaves the chosen colors (Paper, paired) alone when nothing was chosen', () => {
    restoreColorStudy();

    expect(root.hasAttribute('data-ground')).toBe(false);
    expect(root.hasAttribute('data-band')).toBe(false);
    expect([getStudy().ground, getStudy().band]).toEqual(['paper', 'paired']);
  });

  it('restores what this tab chose before', () => {
    window.sessionStorage.setItem(
      COLOR_STUDY_STORAGE_KEY,
      JSON.stringify({ ground: 'mist', band: 'clay' }),
    );

    restoreColorStudy();

    expect(root.getAttribute('data-ground')).toBe('mist');
    expect(root.getAttribute('data-band')).toBe('clay');
  });

  it('lets the URL win over what the tab remembered, remembers it, and takes it off the URL', () => {
    window.sessionStorage.setItem(
      COLOR_STUDY_STORAGE_KEY,
      JSON.stringify({ ground: 'mist', band: 'clay' }),
    );
    window.history.replaceState(null, '', '/search?q=rods&ground=bone&band=sage#results');

    restoreColorStudy();

    expect(root.getAttribute('data-ground')).toBe('bone');
    expect(root.getAttribute('data-band')).toBe('sage');
    expect(stored()).toEqual({ ground: 'bone', band: 'sage' });
    expect(window.location.pathname).toBe('/search');
    expect(window.location.search).toBe('?q=rods');
    expect(window.location.hash).toBe('#results');
  });

  it('treats the URL as the whole choice: a ground alone brings its paired band', () => {
    window.sessionStorage.setItem(
      COLOR_STUDY_STORAGE_KEY,
      JSON.stringify({ ground: 'mist', band: 'clay' }),
    );
    window.history.replaceState(null, '', '/?ground=stone');

    restoreColorStudy();

    expect(root.getAttribute('data-ground')).toBe('stone');
    expect(root.hasAttribute('data-band')).toBe(false);
    expect(stored()).toEqual({ ground: 'stone', band: 'paired' });
  });

  it('returns to the chosen ground from ?ground=current', () => {
    window.sessionStorage.setItem(
      COLOR_STUDY_STORAGE_KEY,
      JSON.stringify({ ground: 'stone', band: 'paired' }),
    );
    window.history.replaceState(null, '', '/?ground=current');

    restoreColorStudy();

    expect(root.hasAttribute('data-ground')).toBe(false);
    expect(window.location.search).toBe('');
  });

  it('ignores a name it does not know, in the URL and in storage', () => {
    window.history.replaceState(null, '', '/?ground=cream&band=sage');
    restoreColorStudy();
    expect(root.hasAttribute('data-ground')).toBe(false);
    expect(root.getAttribute('data-band')).toBe('sage');

    reset();
    window.sessionStorage.setItem(COLOR_STUDY_STORAGE_KEY, '{"ground":"cream","band":7}');
    restoreColorStudy();
    expect(root.hasAttribute('data-ground')).toBe(false);
    expect(root.hasAttribute('data-band')).toBe(false);

    reset();
    window.sessionStorage.setItem(COLOR_STUDY_STORAGE_KEY, 'not json');
    expect(() => restoreColorStudy()).not.toThrow();
    expect(root.hasAttribute('data-ground')).toBe(false);
  });

  it('leaves other query parameters and a URL without ours untouched', () => {
    window.history.replaceState(null, '', '/search?q=reels&login=true');

    restoreColorStudy();

    expect(window.location.search).toBe('?q=reels&login=true');
  });
});

describe('choosing', () => {
  beforeEach(() => restoreColorStudy());

  it('puts a ground on <html> and remembers it for the tab only', () => {
    chooseGround('harbor');

    expect(root.getAttribute('data-ground')).toBe('harbor');
    expect(stored()).toEqual({ ground: 'harbor', band: 'paired' });
    expect(window.localStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });

  it('keeps the ground when a band is chosen, and the band when the ground changes', () => {
    chooseGround('bone');
    chooseBand('oat');
    expect(root.getAttribute('data-ground')).toBe('bone');
    expect(root.getAttribute('data-band')).toBe('oat');

    chooseGround('stone');
    expect(root.getAttribute('data-band')).toBe('oat');
    expect(stored()).toEqual({ ground: 'stone', band: 'oat' });
  });

  it('removes the attribute for Paper and for Paired, so the page is exactly the chosen pair', () => {
    chooseGround('stone');
    chooseBand('pine');

    chooseGround('paper');
    chooseBand('paired');

    expect(root.hasAttribute('data-ground')).toBe(false);
    expect(root.hasAttribute('data-band')).toBe(false);
  });

  it('names the old sand on the root, where no theme block matches it', () => {
    chooseGround('sand');

    expect(root.getAttribute('data-ground')).toBe('sand');
  });

  it('tells its subscribers, and stops telling one that left', () => {
    let calls = 0;
    const leave = subscribe(() => {
      calls += 1;
    });

    chooseGround('mist');
    expect(calls).toBe(1);
    expect(getStudy().ground).toBe('mist');

    leave();
    chooseGround('bone');
    expect(calls).toBe(1);
  });

  it('gives the server the chosen colors whatever the tab chose', () => {
    chooseGround('harbor');

    expect([getServerStudy().ground, getServerStudy().band]).toEqual(['paper', 'paired']);
  });
});
