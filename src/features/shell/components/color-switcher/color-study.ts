/**
 * The color study (test/home-wide-1800): which page ground and which band tint this TAB is
 * looking at. A test tool, not product state.
 *
 * The colors themselves live in `src/styles/tokens.scss` (`--ground-*`, `--band-*` and the blocks
 * at its foot). This file only names the choices and carries one to `<html>` as `data-ground` /
 * `data-band`; no hex is written here, and the readout reads the resolved tokens back.
 *
 * Per tab on purpose: the owner compares options side by side, so the choice is kept in
 * `sessionStorage` and never in `localStorage` or a cookie (a cookie would also make pages
 * dynamic). `?ground=bone&band=sage` on load states the whole choice, wins over what the tab
 * remembered, is remembered in its place and is then taken off the URL.
 */

export const GROUNDS = [
  { id: 'paper', label: 'Paper' },
  { id: 'sand', label: 'Sand (Before)' },
  { id: 'bone', label: 'Bone' },
  { id: 'stone', label: 'Stone' },
  { id: 'mist', label: 'Mist' },
  { id: 'harbor', label: 'Harbor' },
] as const;

export const BANDS = [
  { id: 'paired', label: 'Paired' },
  { id: 'sage', label: 'Sage' },
  { id: 'oat', label: 'Oat' },
  { id: 'clay', label: 'Clay' },
  { id: 'pine', label: 'Pine Wash' },
  { id: 'driftwood', label: 'Driftwood' },
] as const;

export type GroundId = (typeof GROUNDS)[number]['id'];
export type BandId = (typeof BANDS)[number]['id'];

export interface ColorStudy {
  /** `paper` is the chosen ground: no attribute on `<html>`. `sand` is the one before it. */
  ground: GroundId;
  /** `paired` is the band the ground brings with it: no attribute on `<html>`. */
  band: BandId;
  /** The resolved `--surface-page` and `--surface-band`, as `#rrggbb`; empty until read. */
  pageHex: string;
  bandHex: string;
  /** Which tint `paired` resolved to ("Sage" on Bone); empty on today's sand, whose band is its own. */
  pairedLabel: string;
}

export const COLOR_STUDY_STORAGE_KEY = 'nessi-color-study';
export const GROUND_PARAM = 'ground';
export const BAND_PARAM = 'band';

/** The ground the owner chose (Paper, with its Oat band): what the stylesheet gives with no attribute. */
export const DEFAULT_GROUND: GroundId = 'paper';

const DEFAULT_STUDY: ColorStudy = {
  ground: DEFAULT_GROUND,
  band: 'paired',
  pageHex: '',
  bandHex: '',
  pairedLabel: '',
};

/** What a person might type for today's ground, and for the band a ground brings. */
const GROUND_ALIASES: Record<string, GroundId> = {
  current: DEFAULT_GROUND,
  default: DEFAULT_GROUND,
  before: 'sand',
};
const BAND_ALIASES: Record<string, BandId> = { default: 'paired', pinewash: 'pine' };

const key = (value: string) => value.toLowerCase().replace(/[^a-z]/g, '');

export function parseGround(value: string | null | undefined): GroundId | null {
  if (!value) return null;
  const name = key(value);
  return GROUNDS.find((ground) => ground.id === name)?.id ?? GROUND_ALIASES[name] ?? null;
}

export function parseBand(value: string | null | undefined): BandId | null {
  if (!value) return null;
  const name = key(value);
  return BANDS.find((band) => band.id === name)?.id ?? BAND_ALIASES[name] ?? null;
}

/** The query string that reopens a choice in another tab. */
export function studyQuery({ ground, band }: Pick<ColorStudy, 'ground' | 'band'>): string {
  return `?${GROUND_PARAM}=${ground}&${BAND_PARAM}=${band}`;
}

/** A custom property's resolved value as `#rrggbb`, or '' when it is not a hex color. */
function hexOf(value: string): string {
  const match = value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return '';
  const digits = match[1].length === 3 ? [...match[1]].map((c) => c + c).join('') : match[1];
  return `#${digits.toLowerCase()}`;
}

let study: ColorStudy = DEFAULT_STUDY;
const listeners = new Set<() => void>();

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getStudy(): ColorStudy {
  return study;
}

export function getServerStudy(): ColorStudy {
  return DEFAULT_STUDY;
}

function readStored(): Pick<ColorStudy, 'ground' | 'band'> | null {
  try {
    const raw = window.sessionStorage.getItem(COLOR_STUDY_STORAGE_KEY);
    if (!raw) return null;
    const stored: unknown = JSON.parse(raw);
    if (!stored || typeof stored !== 'object') return null;
    const { ground, band } = stored as Record<string, unknown>;
    return {
      ground: parseGround(typeof ground === 'string' ? ground : null) ?? DEFAULT_GROUND,
      band: parseBand(typeof band === 'string' ? band : null) ?? 'paired',
    };
  } catch {
    return null; // storage blocked, or not ours: fall back to today's colors
  }
}

function store(ground: GroundId, band: BandId): void {
  try {
    window.sessionStorage.setItem(COLOR_STUDY_STORAGE_KEY, JSON.stringify({ ground, band }));
  } catch {
    // Storage blocked: the choice still holds until the tab reloads.
  }
}

/** Put a choice on `<html>`, read the colors it resolved to, and tell the switcher. */
function apply(ground: GroundId, band: BandId): void {
  const root = document.documentElement;
  if (ground === DEFAULT_GROUND) root.removeAttribute('data-ground');
  else root.setAttribute('data-ground', ground);
  if (band === 'paired') root.removeAttribute('data-band');
  else root.setAttribute('data-band', band);

  const resolved = window.getComputedStyle(root);
  const paired = hexOf(resolved.getPropertyValue('--band-paired'));
  study = {
    ground,
    band,
    pageHex: hexOf(resolved.getPropertyValue('--surface-page')),
    bandHex: hexOf(resolved.getPropertyValue('--surface-band')),
    // Named by matching the tokens, so the pairing is written once, in tokens.scss.
    pairedLabel:
      (paired &&
        BANDS.find(
          ({ id }) =>
            id !== 'paired' && hexOf(resolved.getPropertyValue(`--band-${id}`)) === paired,
        )?.label) ||
      '',
  };
  listeners.forEach((listener) => listener());
}

export function chooseGround(ground: GroundId): void {
  store(ground, study.band);
  apply(ground, study.band);
}

export function chooseBand(band: BandId): void {
  store(study.ground, band);
  apply(study.ground, band);
}

/**
 * Restore this tab's choice. Called once the shell has mounted, never during render, so the
 * server HTML is the same for every choice and no page becomes dynamic.
 */
export function restoreColorStudy(): void {
  const url = new URL(window.location.href);
  const { searchParams } = url;

  if (searchParams.has(GROUND_PARAM) || searchParams.has(BAND_PARAM)) {
    // The URL states the whole choice: a part it leaves out is the default, not what was stored.
    const ground = parseGround(searchParams.get(GROUND_PARAM)) ?? DEFAULT_GROUND;
    const band = parseBand(searchParams.get(BAND_PARAM)) ?? 'paired';
    searchParams.delete(GROUND_PARAM);
    searchParams.delete(BAND_PARAM);
    // Taken off the URL so a reload does not undo a choice made since with the switcher.
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    store(ground, band);
    apply(ground, band);
    return;
  }

  const stored = readStored();
  apply(stored?.ground ?? DEFAULT_GROUND, stored?.band ?? 'paired');
}
