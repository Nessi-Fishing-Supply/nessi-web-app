'use client';

/**
 * /dev/components — the reference surface.
 *
 * ONE RULE GOVERNS THIS FILE: every specimen imports the real component. There are no mocks here.
 *
 * A hand-rolled stand-in on the reference page is worse than an absent entry, because a reviewer
 * cannot tell which one ships. This page used to carry six of them — a toast pill with no dismiss
 * control, three `<div>`s pretending to be an accordion, a condition track that pulled its dots
 * into the rail, a product card with `background: '#6BAD99'` hard-coded, a "Seller Card" heading
 * over a component from a different domain, and an offer/fee fossil — and in every case the mock
 * and the shipped component disagreed. If you need a component on this page and it does not exist
 * yet, leave it off and say so; do not draw a picture of it.
 *
 * Fixtures are allowed and expected: props, rows and photos are made up. Markup is not.
 */

import { useMemo, useState, useSyncExternalStore } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import {
  HiArrowRight,
  HiCheck,
  HiInbox,
  HiOutlineCheckCircle,
  HiOutlineEmojiSad,
  HiOutlineExclamationCircle,
  HiOutlineSearchCircle,
  HiPencil,
  HiPlus,
  HiShieldCheck,
  HiTrash,
  HiX,
} from 'react-icons/hi';
import Image from 'next/image';

// Client-only mount detection without useEffect + setState. Every portalled overlay on this page
// is gated on it — #modal-root only exists in the browser.
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;
function useIsMounted() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// ── Shared controls ──────────────────────────────────────────────
import Button from '@/components/controls/button';
import Input from '@/components/controls/input';
import Select from '@/components/controls/select';
import Textarea from '@/components/controls/text-area';
import RadioButton from '@/components/controls/radio-button';
import Checkbox from '@/components/controls/checkbox';
import AppLink from '@/components/controls/app-link';
import Toggle from '@/components/controls/toggle';
import Tooltip from '@/components/controls/tooltip';
import Avatar from '@/components/controls/avatar';
import Tabs from '@/components/controls/tabs';
import type { TabItem } from '@/components/controls/tabs';
import QuantityStepper from '@/components/controls/quantity-stepper';
import Pagination from '@/components/controls/pagination';
import PillSelector from '@/components/controls/pill-selector';

// ── Shared indicators ────────────────────────────────────────────
import Pill from '@/components/indicators/pill';
import type { PillColor } from '@/components/indicators/pill';
import DateTimeDisplay from '@/components/indicators/date-time-display';
import LocationChip from '@/components/indicators/location-chip';
import MemberBadge from '@/components/indicators/member-badge';
import InlineBanner from '@/components/indicators/inline-banner';
import NotificationRow from '@/components/indicators/notification-row';
import SettingsRow from '@/components/indicators/settings-row';
import ErrorState from '@/components/indicators/error-state';
import RatingDisplay from '@/components/indicators/rating-display';
import SellerLine from '@/components/indicators/seller-line';
import ConditionTrack from '@/components/indicators/condition-track';
import Toast from '@/components/indicators/toast';
import { useToast } from '@/components/indicators/toast/context';
import Skeleton, {
  SkeletonCircle,
  SkeletonGroup,
  SkeletonText,
} from '@/components/indicators/skeleton';

// ── Shared layout ────────────────────────────────────────────────
import PageHeader from '@/components/layout/page-header';
import ProgressBar from '@/components/layout/progress-bar';
import BottomSheet from '@/components/layout/bottom-sheet';
import Modal from '@/components/layout/modal';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import SlidePanel from '@/components/layout/slide-panel';
import PhotoViewer from '@/components/layout/photo-viewer';
import type { PhotoViewerItem } from '@/components/layout/photo-viewer';
import Divider from '@/components/layout/divider';
import EmptyState from '@/components/layout/empty-state';
import Stepper from '@/components/layout/stepper';
import SellerCard from '@/components/layout/seller-card';
import Grid from '@/components/layout/grid';
import CollapsibleCard from '@/components/layout/collapsible-card';

// ── Listings ─────────────────────────────────────────────────────
import ListingCard from '@/features/listings/components/listing-card';
import ListingRow from '@/features/listings/components/listing-row';
import PriceDisplay from '@/features/listings/components/price-display';
import FeeCalculator from '@/features/listings/components/fee-calculator';
import SpecTable from '@/features/listings/components/spec-table';
import ShippingRateCard from '@/features/listings/components/shipping-rate-card';
import CategoryTile from '@/features/listings/components/category-tile';
import ConditionBadge from '@/features/listings/components/condition-badge';
import FilterChip from '@/features/listings/components/filter-chip';
import FilterPanel from '@/features/listings/components/filter-panel';
import PhotoManager from '@/features/listings/components/photo-manager';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { SearchFilters } from '@/features/listings/types/search';
import type { WizardPhoto } from '@/features/listings/stores/wizard-photo-store';

// ── Messaging ────────────────────────────────────────────────────
import MessageThread from '@/features/messaging/components/message-thread';
import OfferBubble from '@/features/messaging/components/offer-bubble';

// ── Orders ───────────────────────────────────────────────────────
import OrderTimeline from '@/features/orders/components/order-timeline';

// ── Members ──────────────────────────────────────────────────────
import VerificationBadge from '@/features/members/components/verification-badge';
import TrustStatRow from '@/features/members/components/trust-stat-row';
import OfferUI from '@/features/members/components/offer-ui';
import FishingIdentity from '@/features/members/components/account/fishing-identity';
import type { Member } from '@/features/members/types/member';

// ── Watchlist ────────────────────────────────────────────────────
import WatchButton from '@/features/watchlist/components/watch-button';

// ── Dashboard ────────────────────────────────────────────────────
import KpiStatTile from '@/features/dashboard/components/kpi-stat-tile';
import QuickActionCard from '@/features/dashboard/components/quick-action-card';
import Sparkline from '@/features/dashboard/components/sparkline';
import ShopUpgradePrompt from '@/features/dashboard/components/shop-upgrade-prompt';

// ── Editorial ────────────────────────────────────────────────────
import ShopHighlight from '@/features/editorial/components/shop-highlight';
import MakerStoryBlock from '@/features/editorial/components/maker-story-block';
import FeaturedListingCard from '@/features/editorial/components/featured-listing-card';
import SpeciesBrowseRow from '@/features/editorial/components/species-browse-row';
import SocialProofStrip from '@/features/editorial/components/social-proof-strip';
import PriceDropAlert from '@/features/editorial/components/price-drop-alert';
import RecentlySoldTicker from '@/features/editorial/components/recently-sold-ticker';

import styles from './components.module.scss';

// ═══════════════════════════════════════════════════════════════════
// Fixture photos
// ═══════════════════════════════════════════════════════════════════

/**
 * There is no `public/` directory in this repo — it was removed deliberately in `bec45ab3`, and the
 * `/images/placeholder-*.jpg` paths this page used to pass to `next/image` never existed at all.
 * Every photo below is therefore an inline SVG data URI, which `next/image` serves unoptimized.
 *
 * They carry no color literals: the default SVG fill is black and `fill-opacity` alone produces the
 * tint, so a fixture photo cannot smuggle an untokenized color onto the page that documents them.
 */
function fixturePhoto(label: string, tint: number, width = 480, height = 480) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill-opacity="${tint}"/>` +
    `<circle cx="${width / 2}" cy="${height / 2 - 20}" r="${Math.min(width, height) / 5}" ` +
    `fill-opacity="${Math.min(tint + 0.06, 1)}"/>` +
    `<text x="50%" y="${height - 32}" text-anchor="middle" font-family="sans-serif" ` +
    `font-size="24" fill-opacity="0.5">${label}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const PHOTO_REEL = fixturePhoto('Reel', 0.1);
const PHOTO_ROD = fixturePhoto('Rod', 0.14);
const PHOTO_LURE = fixturePhoto('Lure', 0.08);
const PHOTO_BOX = fixturePhoto('Tackle box', 0.12);
const PHOTO_LIGHT = fixturePhoto('Light photo', 0.05);
const PHOTO_DARK = fixturePhoto('Dark photo', 0.8);

// ═══════════════════════════════════════════════════════════════════
// Token reference data
// ═══════════════════════════════════════════════════════════════════

const GREEN_COLORS = [
  { name: 'primary-100', hex: '#d6e9e4' },
  { name: 'primary-300', hex: '#6bad99' },
  { name: 'primary-500', hex: '#1e4a40' },
  { name: 'primary-600', hex: '#163831' },
  { name: 'primary-700', hex: '#0e2822' },
];

const ORANGE_COLORS = [
  { name: 'accent-100', hex: '#fbe9d9' },
  { name: 'accent-300', hex: '#eea86b' },
  { name: 'accent-500', hex: '#e27739', desc: 'fills only' },
  { name: 'accent-700', hex: '#b55a28' },
  { name: 'accent-800', hex: '#8a4018', desc: 'orange text' },
];

const SAND_COLORS = [
  { name: 'surface-100', hex: '#faf7f2', desc: 'overlay' },
  { name: 'surface-200', hex: '#f5eddf', desc: 'raised' },
  { name: 'surface-300', hex: '#ede0cb', desc: 'page' },
  { name: 'surface-400', hex: '#e3d1b4', desc: 'sunken' },
  { name: 'surface-800', hex: '#7a6e62', desc: 'sand text' },
];

const SURFACE_TOKENS = [
  { name: '--surface-page', desc: 'surface-300', hex: '#ede0cb' },
  { name: '--surface-raised', desc: 'surface-200 · cards', hex: '#f5eddf' },
  { name: '--surface-overlay', desc: 'surface-100 · modal', hex: '#faf7f2' },
  { name: '--surface-sunken', desc: 'surface-400 · inset', hex: '#e3d1b4' },
  { name: '--surface-nav', desc: 'primary-500 · top nav', hex: '#1e4a40' },
];

const SPACING_ITEMS = [
  { token: '--spacing-100', px: 4 },
  { token: '--spacing-200', px: 8 },
  { token: '--spacing-300', px: 12 },
  { token: '--spacing-400', px: 16 },
  { token: '--spacing-600', px: 24 },
  { token: '--spacing-700', px: 32 },
  { token: '--spacing-1000', px: 64 },
];

const RADIUS_ITEMS = [
  { token: '--radius-100', px: 4 },
  { token: '--radius-300', px: 8 },
  { token: '--radius-500', px: 12 },
  { token: '--radius-600', px: 16 },
  { token: '--radius-800', label: 'pill', px: 999 },
];

const SHADOW_ITEMS = [
  { name: '--shadow-100', value: '0 1px 2px rgb(0 0 0 / 6%)' },
  { name: '--shadow-200', value: '0 2px 8px rgb(0 0 0 / 8%), 0 1px 2px rgb(0 0 0 / 4%)' },
  { name: '--shadow-300', value: '0 4px 16px rgb(0 0 0 / 10%), 0 2px 4px rgb(0 0 0 / 6%)' },
  { name: '--shadow-sell', value: '0 4px 12px rgb(226 119 57 / 45%)' },
];

const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost', 'dark', 'light', 'danger'] as const;

const PILL_COLORS: PillColor[] = [
  'new',
  'verygood',
  'good',
  'fair',
  'shop',
  'tag',
  'active',
  'primary',
  'secondary',
  'error',
  'success',
  'warning',
  'default',
];

const NOTIFICATION_TYPES = [
  { type: 'new_message', title: 'Jane replied about the Stradic' },
  { type: 'offer_received', title: 'Kyle H. offered $120' },
  { type: 'offer_accepted', title: 'Your offer was accepted' },
  { type: 'offer_declined', title: 'Your offer was declined' },
  { type: 'offer_expired', title: 'That offer ran out of time' },
  { type: 'item_sold', title: 'Shimano Stradic FL sold' },
  { type: 'order_shipped', title: 'Your Loomis blank is on its way' },
  { type: 'order_delivered', title: 'Delivered — check it over' },
  { type: 'review_received', title: 'Marcus left you a review' },
  { type: 'price_drop', title: 'A saved rod dropped to $320' },
  { type: 'listing_watched', title: 'Three people are watching your reel' },
] as const;

// Stable demo dates — Date.now() at render time is a hydration mismatch waiting to happen.
const DEMO_NOW = new Date('2026-03-23T12:00:00Z');
const DEMO_20S_AGO = new Date('2026-03-23T11:59:40Z');
const DEMO_1H_AGO = new Date('2026-03-23T11:00:00Z');
const DEMO_2H_AGO = new Date('2026-03-23T10:00:00Z');
const DEMO_30M_AGO = new Date('2026-03-23T11:30:00Z');
const DEMO_3D_AGO = new Date('2026-03-20T12:00:00Z');
const DEMO_40D_AGO = new Date('2026-02-11T12:00:00Z');
const DEMO_TOMORROW = new Date('2026-03-24T12:00:00Z');
const DEMO_4H_OUT = new Date('2026-03-23T16:00:00Z');

const DAY_MS = 1000 * 60 * 60 * 24;

// ═══════════════════════════════════════════════════════════════════
// Fixtures
// ═══════════════════════════════════════════════════════════════════

function makeListing(overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  return {
    id: 'listing-1',
    title: 'St. Croix Mojo Bass 7′2" MH',
    status: 'active',
    condition: 'like_new',
    price_cents: 14000,
    view_count: 128,
    watcher_count: 9,
    cover_photo_url: PHOTO_ROD,
    listing_photos: [{ id: 'p1', thumbnail_url: PHOTO_ROD, image_url: PHOTO_ROD }],
    published_at: new Date(DEMO_NOW.getTime() - 12 * DAY_MS).toISOString(),
    created_at: new Date(DEMO_NOW.getTime() - 14 * DAY_MS).toISOString(),
    seller: { kind: 'member', name: 'Nicholas Dobbs', slug: 'nicholas', avatar_url: null },
    ...overrides,
  } as unknown as ListingWithPhotos;
}

const DEMO_MEMBER = {
  id: 'member-1',
  primary_species: ['bass', 'trout'],
  primary_technique: ['fly'],
  home_state: 'TN',
  years_fishing: 12,
} as unknown as Member;

const DEMO_PHOTOS: WizardPhoto[] = [
  { id: 'wp-1', file: null, position: 0, previewUrl: PHOTO_ROD },
  { id: 'wp-2', file: null, position: 1, previewUrl: PHOTO_REEL },
  { id: 'wp-3', file: null, position: 2, previewUrl: PHOTO_LURE },
];

const DEMO_FILTERS: SearchFilters = {
  category: ['rods'],
  condition: ['like_new'],
  price_min: 5000,
  price_max: 40000,
  free_shipping: true,
};

const VIEWER_ITEMS: PhotoViewerItem[] = [
  { id: 'v1', src: PHOTO_ROD, alt: 'The blank, full length, against a fence' },
  { id: 'v2', src: PHOTO_REEL, alt: 'The reel seat and the cork grip' },
  { id: 'v3', src: PHOTO_LURE, alt: 'Guides, close, showing no tip damage' },
  { id: 'v4', src: PHOTO_BOX, alt: 'The rod tube it ships in' },
];

const CAPTIONED_ITEMS: PhotoViewerItem[] = [
  { id: 'c1', src: PHOTO_REEL, alt: 'The spool', caption: 'Spool lip is clean — no line grooves.' },
  {
    id: 'c2',
    src: PHOTO_ROD,
    alt: 'The grip',
    caption: 'Cork shows normal wear at thumb position.',
  },
  { id: 'c3', src: PHOTO_LURE, alt: 'The hooks', caption: 'Hooks are original and still sharp.' },
];

// ═══════════════════════════════════════════════════════════════════
// Page scaffolding — labels and notes, never component styling
// ═══════════════════════════════════════════════════════════════════

function Specimen({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.specimen}>
      <p className={styles.specimenLabel}>{label}</p>
      {children}
      {note ? <p className={styles.specimenNote}>{note}</p> : null}
    </div>
  );
}

function Card({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={styles.componentCard}>
      <div className={styles.componentCardLabel}>{label}</div>
      {children}
    </div>
  );
}

function ColorRow({ colors }: { colors: { name: string; hex: string; desc?: string }[] }) {
  return (
    <div className={styles.colorRow}>
      {colors.map((c) => (
        <div key={c.name} className={styles.colorSwatch}>
          <div className={styles.swatchFill} style={{ background: c.hex }} />
          <div className={styles.swatchInfo}>
            <div className={styles.swatchName}>{c.name}</div>
            <div className={styles.swatchHex}>
              {c.hex}
              {c.desc ? ` · ${c.desc}` : ''}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** The two `<Input>`s that prove the controls still bind to react-hook-form inside a provider. */
function FormDemo() {
  const methods = useForm({ defaultValues: { title: '', price: '' } });

  return (
    <FormProvider {...methods}>
      <form onSubmit={(e) => e.preventDefault()}>
        <div className={styles.formGrid}>
          <div className={styles.formItem}>
            <Input name="title" label="Item title" placeholder="e.g. Shimano Stradic FL 2500…" />
          </div>
          <div className={styles.formItem}>
            <Input name="price" label="Asking price" placeholder="$0.00" />
          </div>
        </div>
      </form>
    </FormProvider>
  );
}

/** The toast stack can only be seen live — a static pill cannot show three clocks running. */
function ToastTrigger() {
  const { showToast } = useToast();

  return (
    <Button
      variant="secondary"
      outline
      onClick={() =>
        showToast({
          type: 'success',
          message: 'Listed successfully',
          description: 'Your Shimano Stradic is live on Nessi.',
          duration: 6000,
        })
      }
    >
      Fire a toast
    </Button>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Showcase
// ═══════════════════════════════════════════════════════════════════

export default function ComponentShowcase() {
  const [activeTab, setActiveTab] = useState(0);
  const [toggleOffers, setToggleOffers] = useState(true);
  const [togglePickup, setTogglePickup] = useState(false);
  const [qtyValue, setQtyValue] = useState(1);
  const [settingsToggle, setSettingsToggle] = useState(true);
  const [checkboxOn, setCheckboxOn] = useState(true);
  const [radioValue, setRadioValue] = useState('ship');
  const [species, setSpecies] = useState<string[]>(['bass']);
  const [managedPhotos, setManagedPhotos] = useState<WizardPhoto[]>(DEMO_PHOTOS);

  // One key for every portalled overlay on the page — modals, sheets, panels and viewers are all
  // mutually exclusive, and a single key makes "only one thing is open" true by construction.
  const [overlay, setOverlay] = useState<string | null>(null);
  const close = () => setOverlay(null);
  const open = (key: string) => () => setOverlay(key);

  const mounted = useIsMounted();

  const tabItems: TabItem[] = useMemo(
    () => [{ label: 'Details' }, { label: 'Specs' }, { label: 'Shipping' }, { label: 'Seller' }],
    [],
  );

  if (process.env.NODE_ENV === 'production') {
    return (
      <div className={styles.guard}>
        <h1>Not available</h1>
        <p>The component showcase only runs in development.</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {/* ════════════════════════════════════════════════════════════
          Sticky page nav
          ════════════════════════════════════════════════════════════ */}
      <nav className={styles.topNav}>
        <div className={styles.navBrand}>
          <span className={styles.navLogo}>Nessi</span>
          <span className={styles.navTitle}>Design System</span>
        </div>
        <div className={styles.navLinks}>
          <a href="#foundation">Foundation</a>
          <a href="#navigation">Navigation</a>
          <a href="#controls">Controls</a>
          <a href="#forms">Forms</a>
          <a href="#feedback">Feedback</a>
          <a href="#overlays">Overlays</a>
          <a href="#commerce">Commerce</a>
          <a href="#principles">Principles</a>
        </div>
      </nav>

      {/* ════════════════════════════════════════════════════════════
          Hero
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.heroLabel}>Nessi · Design System</div>
          <h1 className={styles.heroTitle}>
            Built for the <em>water&apos;s edge.</em>
          </h1>
          <p className={styles.heroDesc}>
            A field-journal design language for the C2C fishing gear marketplace. Every specimen
            below imports the component that actually ships — no stand-ins, no redrawn markup.
          </p>
        </div>
        <div className={styles.heroMeta}>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Type</div>
            <div className={styles.heroMetaValue}>Mobile-first</div>
          </div>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Palette</div>
            <div className={styles.heroMetaValue}>Parchment / Forest / Burnt Orange</div>
          </div>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Fonts</div>
            <div className={styles.heroMetaValue}>DM Sans + DM Serif Display</div>
          </div>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Contrast floor</div>
            <div className={styles.heroMetaValue}>4.5:1 on every surface</div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════
          01 — Foundation: color
          ════════════════════════════════════════════════════════════ */}
      <section id="foundation" className={styles.section}>
        <div className={styles.sectionNumber}>01 — Foundation</div>
        <h2 className={styles.sectionTitle}>Color System</h2>
        <p className={styles.sectionDesc}>
          Three families — Forest Green, Burnt Orange, Sand — plus Maroon, all layered on a warm
          parchment base. Two rules travel with the palette:{' '}
          <strong>accent-500 fills, accent-800 writes</strong> (the brand orange measures 2.33:1 as
          text on the page ground and fails everywhere), and secondary text never sits below
          neutral-700 on a sand surface.
        </p>

        <div className={styles.colorSection}>
          <div className={styles.colorGroupLabel}>Forest Green · brand primary</div>
          <ColorRow colors={GREEN_COLORS} />
        </div>

        <div className={styles.colorSection}>
          <div className={styles.colorGroupLabel}>Burnt Orange · accent</div>
          <ColorRow colors={ORANGE_COLORS} />
        </div>

        <div className={styles.colorSection}>
          <div className={styles.colorGroupLabel}>Sand · parchment backgrounds</div>
          <ColorRow colors={SAND_COLORS} />
        </div>

        <div className={styles.quoteBlock}>
          &quot;The page is parchment. Surfaces float above it — never white, never chrome. Every
          panel, card, and sheet is a different layer of the same warm earth.&quot;
        </div>

        <div className={styles.colorSection}>
          <div className={styles.colorGroupLabel}>Surface tokens</div>
          <div className={styles.surfaceRow}>
            {SURFACE_TOKENS.map((s) => (
              <div key={s.name} className={styles.surfaceSwatch}>
                <div className={styles.surfaceFill} style={{ background: s.hex }} />
                <div className={styles.surfaceInfo}>
                  <div className={styles.surfaceName}>{s.name}</div>
                  <div className={styles.surfaceDesc}>{s.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════
          01 — Foundation: typography
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.typographySection}>
        <div className={`${styles.section} ${styles.sectionHead}`}>
          <div className={`${styles.sectionNumber} ${styles.sectionNumberDark}`}>
            01 — Foundation
          </div>
          <h2 className={`${styles.sectionTitle} ${styles.sectionTitleDark}`}>Typography</h2>
          <p className={`${styles.sectionDesc} ${styles.sectionDescDark}`}>
            Two fonts, one rule: DM Sans handles everything functional. DM Serif Display is reserved
            for editorial moments — section headers, the wordmark, empty-state headlines. Never on
            product cards, forms, or prices.
          </p>
        </div>

        <div className={styles.typeRow}>
          <div className={styles.typeMeta}>
            <div className={styles.typeFont}>DM Serif Display</div>
            <div className={styles.typeUse}>Editorial only</div>
          </div>
          <div className={`${styles.typePreview} ${styles.typeSerif}`}>Maker Spotlight</div>
        </div>

        <div className={styles.typeRow}>
          <div className={styles.typeMeta}>
            <div className={styles.typeFont}>DM Serif Display</div>
            <div className={styles.typeUse}>Italic · wordmark</div>
          </div>
          <div className={`${styles.typePreview} ${styles.typeSerifItalic}`}>Nessi</div>
        </div>

        <div className={styles.typeRow}>
          <div className={styles.typeMeta}>
            <div className={styles.typeFont}>DM Sans 700</div>
            <div className={styles.typeUse}>--font-size-1100 · price</div>
          </div>
          <div className={`${styles.typePreview} ${styles.typePrice}`}>$140</div>
        </div>

        <div className={styles.typeRow}>
          <div className={styles.typeMeta}>
            <div className={styles.typeFont}>DM Sans 500</div>
            <div className={styles.typeUse}>--font-size-700 · product title</div>
          </div>
          <div className={`${styles.typePreview} ${styles.typeProductTitle}`}>
            Shimano Stradic FL 2500
          </div>
        </div>

        <div className={styles.typeRow}>
          <div className={styles.typeMeta}>
            <div className={styles.typeFont}>DM Sans 400</div>
            <div className={styles.typeUse}>--font-size-600 · body</div>
          </div>
          <div className={`${styles.typePreview} ${styles.typeBody}`}>
            Ships from Nashville, TN · usually goes out in one business day.
          </div>
        </div>

        <div className={styles.typeRow}>
          <div className={styles.typeMeta}>
            <div className={styles.typeFont}>DM Sans 500 · caps</div>
            <div className={styles.typeUse}>--font-size-100 · nav label</div>
          </div>
          <div className={`${styles.typePreview} ${styles.typeNavLabel}`}>Browse</div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════
          01 — Foundation: spacing, radius, shadow
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.section}>
        <div className={styles.sectionNumber}>01 — Foundation</div>
        <h2 className={styles.sectionTitle}>Spacing, Radius &amp; Shadow</h2>
        <p className={styles.sectionDesc}>
          Base-4 spacing scale (50–1200). Radius ranges from 4px utility corners to the 999px pill.
          Shadows are layered depth, not decoration.
        </p>

        <div className={styles.spacingRadiusGrid}>
          <div className={styles.spacingColumn}>
            <h4>Spacing scale</h4>
            {SPACING_ITEMS.map((s) => (
              <div key={s.token} className={styles.spacingItem}>
                <div
                  className={styles.spacingDot}
                  style={{ width: Math.max(s.px, 6), height: Math.max(s.px, 6) }}
                />
                <span className={styles.spacingLabel}>
                  {s.token} · {s.px}px
                </span>
              </div>
            ))}
          </div>

          <div className={styles.radiusColumn}>
            <h4>Radius scale</h4>
            {RADIUS_ITEMS.map((r) => (
              <div key={r.token} className={styles.radiusItem}>
                <div
                  className={styles.radiusBox}
                  style={{ borderRadius: r.px >= 999 ? '999px' : r.px }}
                />
                <span className={styles.radiusLabel}>
                  {r.token} · {r.label || `${r.px}px`}
                </span>
              </div>
            ))}

            <h4 className={styles.shadowHeading}>Shadows</h4>
            <div className={styles.shadowRow}>
              {SHADOW_ITEMS.map((s) => (
                <div key={s.name} className={styles.shadowItem}>
                  <div className={styles.shadowBox} style={{ boxShadow: s.value }} />
                  <div className={styles.shadowLabel}>{s.name}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════
          02 — Navigation. OWNED BY SP1 STEP 8 — do not rebuild here.
          The illustrations below are the last hand-drawn markup on this
          page; step 8 replaces them with the shipped TopBar and
          BottomTabBar and deletes .navDemo / .navCard / .topNavDemo /
          .bottomNavDemo. The DS's always-visible parchment search row
          has been removed from the top-bar illustration: the owner
          ruled on 2026-09-03 that search is an icon that opens into the
          bar, on mobile and desktop, and this page must not contradict
          a shipped decision.
          ════════════════════════════════════════════════════════════ */}
      <section id="navigation" className={styles.section}>
        <div className={styles.sectionNumber}>02 — Navigation</div>
        <h2 className={styles.sectionTitle}>Navigation System</h2>
        <p className={styles.sectionDesc}>
          Two nav bars. The top bar is forest green — brand anchor, search icon, and account. The
          bottom bar is a floating parchment glass pill: Home · Browse · Sell (FAB) · Inbox · Saved.
          Account lives top-right, not in the bottom row.{' '}
          <strong>These two are illustrations</strong> — the only ones left on this page. SP1 step 8
          replaces them with the shipped components.
        </p>

        <div className={styles.navDemo}>
          <div className={styles.navCard}>
            <h4>Top navigation</h4>
            <div className={styles.navCardInner}>
              <div className={styles.topNavDemo}>
                <div className={styles.topNavGreen}>
                  <span className={styles.topNavBrand}>Nessi</span>
                  <div className={styles.topNavIcons}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
                      <path
                        d="M21 21l-4.35-4.35"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className={styles.topNavNotifDot}>
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="2" />
                      </svg>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.navCard}>
            <h4>Bottom tab bar</h4>
            <div className={styles.navCardInner}>
              <div className={styles.bottomNavDemo}>
                <div className={styles.bottomNavContent}>
                  <div className={styles.bottomNavContentInner}>…content…</div>
                </div>
                <div className={styles.bottomNavBar}>
                  <div className={`${styles.bottomNavItem} ${styles.bottomNavItemActive}`}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Home</span>
                  </div>
                  <div className={styles.bottomNavItem}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <rect
                        x="3"
                        y="3"
                        width="7"
                        height="7"
                        stroke="currentColor"
                        strokeWidth="2"
                        rx="1"
                      />
                      <rect
                        x="14"
                        y="3"
                        width="7"
                        height="7"
                        stroke="currentColor"
                        strokeWidth="2"
                        rx="1"
                      />
                      <rect
                        x="3"
                        y="14"
                        width="7"
                        height="7"
                        stroke="currentColor"
                        strokeWidth="2"
                        rx="1"
                      />
                      <rect
                        x="14"
                        y="14"
                        width="7"
                        height="7"
                        stroke="currentColor"
                        strokeWidth="2"
                        rx="1"
                      />
                    </svg>
                    <span>Browse</span>
                  </div>
                  <div className={styles.bottomNavSell}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M12 5v14M5 12h14"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <div className={styles.bottomNavItem}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Inbox</span>
                  </div>
                  <div className={styles.bottomNavItem}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Saved</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════
          03 — Controls
          ════════════════════════════════════════════════════════════ */}
      <section id="controls" className={styles.section}>
        <div className={styles.sectionNumber}>03 — Controls</div>
        <h2 className={styles.sectionTitle}>Controls</h2>
        <p className={styles.sectionDesc}>
          The DS&apos;s button shape with our heights. We take the 999px pill, the border rules, the
          weight and the transition; we keep 44px as the floor, because the DS&apos;s 40/32/48 are
          all below the tap-target minimum and accessibility outranks the design system.
        </p>

        <Card label="Button">
          <Specimen
            label="Six variants, at md"
            note="Every variant renders at the same 44px height. `round` is a documented no-op — every button is a pill now — so it is deliberately not shown."
          >
            <div className={styles.buttonRow}>
              {BUTTON_VARIANTS.map((variant) => (
                <Button key={variant} variant={variant}>
                  {variant}
                </Button>
              ))}
            </div>
          </Specimen>

          <Specimen
            label="Three sizes"
            note="sm holds a 44px tap target below the md breakpoint, then drops to 36px for a fine pointer. Resize to see it."
          >
            <div className={styles.buttonRow}>
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>
          </Specimen>

          <Specimen label="Outline modifier">
            <div className={styles.buttonRow}>
              {BUTTON_VARIANTS.map((variant) => (
                <Button key={variant} variant={variant} outline>
                  {variant}
                </Button>
              ))}
            </div>
          </Specimen>

          <Specimen
            label="With an icon"
            note="iconPosition defaults to right; the icon sits inside the pill, not beside it."
          >
            <div className={styles.buttonRow}>
              <Button icon={<HiArrowRight />}>Continue</Button>
              <Button variant="secondary" icon={<HiPlus />} iconPosition="left">
                Add a photo
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="Icon-only — sizes"
            note="The disc never drops below 44x44 at any size, even at sm where the labeled button is allowed to shrink. ariaLabel is required: without it the button announces as 'button' and nothing else."
          >
            <div className={styles.buttonRow}>
              <Button iconOnly size="sm" ariaLabel="Close">
                <HiX />
              </Button>
              <Button iconOnly size="md" ariaLabel="Close">
                <HiX />
              </Button>
              <Button iconOnly size="lg" ariaLabel="Close">
                <HiX />
              </Button>
            </div>
          </Specimen>

          <Specimen label="Icon-only — variants">
            <div className={styles.buttonRow}>
              <Button iconOnly variant="primary" ariaLabel="Add a listing">
                <HiPlus />
              </Button>
              <Button iconOnly variant="secondary" ariaLabel="Edit this listing">
                <HiPencil />
              </Button>
              <Button iconOnly variant="ghost" ariaLabel="Mark as read">
                <HiCheck />
              </Button>
              <Button iconOnly variant="dark" ariaLabel="Dismiss">
                <HiX />
              </Button>
              <Button iconOnly variant="light" ariaLabel="Save for later">
                <HiCheck />
              </Button>
              <Button iconOnly variant="danger" ariaLabel="Delete this listing">
                <HiTrash />
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="Icon-only, outlined"
            note="This is the instance carrying the accent-800 fix: the outlined secondary writes in accent-800 (5.70:1 on the page ground), not accent-500 (2.33:1)."
          >
            <div className={styles.buttonRow}>
              <Button iconOnly outline variant="secondary" ariaLabel="Edit">
                <HiPencil />
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="Disabled and loading"
            note="Tab onto the loading button and confirm the ring stays circular rather than squaring off — the global focus rule squares corners, so the pill radius is re-asserted."
          >
            <div className={styles.buttonRow}>
              <Button disabled>Disabled</Button>
              <Button loading>Saving</Button>
              <Button iconOnly disabled ariaLabel="Delete this listing">
                <HiTrash />
              </Button>
              <Button iconOnly loading ariaLabel="Deleting this listing">
                <HiTrash />
              </Button>
            </div>
          </Specimen>

          <Specimen label="Full width">
            <div className={styles.narrow}>
              <Button fullWidth>List this item</Button>
            </div>
          </Specimen>
        </Card>

        <Card label="AppLink">
          <Specimen
            label="Five variants — default, underlined, disabled"
            note="The focus ring is per-variant, so tab through the row rather than only looking at it."
          >
            <div className={styles.stack}>
              <div className={styles.componentRow}>
                <AppLink href="/">Browse all gear</AppLink>
                <AppLink href="/" underline>
                  Browse all gear
                </AppLink>
                <AppLink href="/" disabled>
                  Browse all gear
                </AppLink>
              </div>
              <div className={styles.componentRow}>
                <AppLink href="/" variant="secondary">
                  Open your shop
                </AppLink>
                <AppLink href="/" variant="secondary" underline>
                  Open your shop
                </AppLink>
                <AppLink href="/" variant="secondary" disabled>
                  Open your shop
                </AppLink>
              </div>
              <div className={styles.componentRow}>
                <AppLink href="/" variant="muted">
                  Skip for now
                </AppLink>
                <AppLink href="/" variant="muted" underline>
                  Skip for now
                </AppLink>
                <AppLink href="/" variant="muted" disabled>
                  Skip for now
                </AppLink>
              </div>
              <div className={styles.componentRow}>
                <AppLink href="/" variant="destructive">
                  Remove this listing
                </AppLink>
                <AppLink href="/" variant="destructive" underline>
                  Remove this listing
                </AppLink>
                <AppLink href="/" variant="destructive" disabled>
                  Remove this listing
                </AppLink>
              </div>
            </div>
          </Specimen>

          <Specimen
            label="Inline, in prose"
            note="`inline` is the only variant whose underline cannot be turned off, and the only one that has to be read inside a sentence — rendered bare on a blank row it is invisible as a variant, because its whole point is inheriting the prose color."
          >
            <p className={styles.specimenNote}>
              By listing an item you agree to our{' '}
              <AppLink href="/" variant="inline">
                seller terms
              </AppLink>
              , including the fee schedule.
            </p>
          </Specimen>

          <Specimen label="Size, icon and full width">
            <div className={styles.stack}>
              <div className={styles.componentRow}>
                <AppLink href="/" size="sm">
                  Small link
                </AppLink>
                <AppLink href="/" icon={<HiArrowRight />} iconPosition="right">
                  See the whole shop
                </AppLink>
              </div>
              <div className={styles.narrow}>
                <AppLink href="/" fullWidth center>
                  Start selling
                </AppLink>
              </div>
            </div>
          </Specimen>
        </Card>

        <Card label="Toggle, tooltip, avatar, quantity stepper">
          <div className={styles.componentRow}>
            <Tooltip content="This is a tooltip">
              <Button variant="secondary" outline>
                Hover me
              </Button>
            </Tooltip>
            <Avatar name="Kyle H" size="lg" />
            <Avatar name="Dan M" size="md" />
            <Avatar name="Caleb" size="sm" isShop />
            <Avatar name="R" size="xs" />
            <QuantityStepper value={qtyValue} onChange={setQtyValue} min={1} max={10} />
          </div>
          <div className={styles.toggleRow}>
            <div className={styles.toggleItem}>
              <Toggle
                id="toggle-offers"
                checked={toggleOffers}
                onChange={setToggleOffers}
                ariaLabel="Accept offers"
              />
              <span>Accept offers</span>
            </div>
            <div className={styles.toggleItem}>
              <Toggle
                id="toggle-pickup"
                checked={togglePickup}
                onChange={setTogglePickup}
                ariaLabel="Local pickup only"
              />
              <span>Local pickup only</span>
            </div>
            <div className={styles.toggleItem}>
              <Toggle
                id="toggle-off"
                checked={false}
                onChange={() => {}}
                disabled
                ariaLabel="Disabled toggle"
              />
              <span>Disabled</span>
            </div>
          </div>
        </Card>

        <Card label="Tabs">
          <div className={styles.tabsDemo}>
            <Tabs
              items={tabItems}
              activeIndex={activeTab}
              onChange={setActiveTab}
              ariaLabel="Listing sections"
            />
          </div>
        </Card>

        <Card label="PillSelector">
          <Specimen label="Multi-select chips" note="Selection is a real toggle — click two.">
            <PillSelector
              label="Species"
              options={[
                { value: 'bass', label: 'Bass' },
                { value: 'trout', label: 'Trout' },
                { value: 'walleye', label: 'Walleye' },
                { value: 'pike', label: 'Pike' },
                { value: 'catfish', label: 'Catfish' },
              ]}
              selected={species}
              onChange={setSpecies}
            />
          </Specimen>
        </Card>

        <Card label="Pagination">
          <Specimen
            label="Full anatomy — counter, bar, Load more"
            note="autoLoad is off on every instance here; left on, the observer fires the moment the section scrolls into view and every demo calls its handler."
          >
            <Pagination
              total={284}
              loaded={24}
              hasMore
              isLoading={false}
              autoLoad={false}
              onLoadMore={() => {}}
            />
          </Specimen>
          <Specimen
            label="Loading"
            note="The button goes aria-busy and keeps its label rather than swapping to a spinner."
          >
            <Pagination
              total={284}
              loaded={24}
              hasMore
              isLoading
              autoLoad={false}
              onLoadMore={() => {}}
              renderLoading={() => <SkeletonText width="60%" />}
            />
          </Specimen>
          <Specimen label="Button only, no counter — the notifications case">
            <Pagination hasMore isLoading={false} autoLoad={false} onLoadMore={() => {}} />
          </Specimen>
          <Specimen label="End of results">
            <Pagination
              hasMore={false}
              isLoading={false}
              autoLoad={false}
              onLoadMore={() => {}}
              endMessage="You've seen everything"
            />
          </Specimen>
          <Specimen label="Upward — controls above the content">
            <Pagination
              direction="up"
              loadMoreLabel="Load older messages"
              hasMore
              isLoading={false}
              autoLoad={false}
              onLoadMore={() => {}}
            />
          </Specimen>
        </Card>
      </section>

      {/* ════════════════════════════════════════════════════════════
          04 — Form controls
          ════════════════════════════════════════════════════════════ */}
      <section id="forms" className={styles.section}>
        <div className={styles.sectionNumber}>04 — Forms</div>
        <h2 className={styles.sectionTitle}>Form Controls</h2>
        <p className={styles.sectionDesc}>
          All five render standalone, outside any <code>FormProvider</code> — the state this page
          could not show at all before, because Input used to throw and the other four returned null
          on a bare page. Focus is <code>:focus-visible</code> only, so tab through a row rather
          than expecting a focus column.
        </p>

        <Card label="Input">
          <div className={styles.controlMatrix}>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Resting</div>
              <Input name="demo-title" label="Item title" placeholder="Shimano Stradic FL 2500" />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Filled</div>
              <Input
                name="demo-title-filled"
                label="Item title"
                defaultValue="Shimano Stradic FL 2500"
                helperText="Brand, model, and size read best in that order."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Error</div>
              <Input
                name="demo-title-error"
                label="Item title"
                isRequired
                error="Give this a title buyers can search for."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Disabled</div>
              <Input name="demo-title-disabled" label="Item title" defaultValue="Locked" disabled />
            </div>
          </div>
          <Specimen
            label="Password, with strength"
            note="Exercises the eye toggle's 44x44 invisible hit area, its aria-label swap, and the labeled progressbar."
          >
            <div className={styles.narrow}>
              <Input
                name="demo-password"
                label="Password"
                type="password"
                autoComplete="new-password"
                showPasswordStrength
                defaultValue="Muskie-1975"
              />
            </div>
          </Specimen>
        </Card>

        <Card label="Select">
          <div className={styles.controlMatrix}>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Resting</div>
              <Select
                name="demo-cat"
                label="Category"
                placeholder="Pick a category"
                options={[
                  { value: 'rods', label: 'Rods' },
                  { value: 'reels', label: 'Reels' },
                  { value: 'lures', label: 'Lures' },
                ]}
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Filled</div>
              <Select
                name="demo-cat-filled"
                label="Category"
                defaultValue="reels"
                options={[
                  { value: 'rods', label: 'Rods' },
                  { value: 'reels', label: 'Reels' },
                  { value: 'lures', label: 'Lures' },
                ]}
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Error</div>
              <Select
                name="demo-cat-error"
                label="Category"
                isRequired
                error="Pick the category buyers would look in."
                options={[
                  { value: 'rods', label: 'Rods' },
                  { value: 'reels', label: 'Reels' },
                ]}
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Disabled</div>
              <Select
                name="demo-cat-disabled"
                label="Category"
                defaultValue="rods"
                disabled
                options={[{ value: 'rods', label: 'Rods' }]}
              />
            </div>
          </div>
        </Card>

        <Card label="Textarea">
          <div className={styles.controlMatrix}>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Resting</div>
              <Textarea
                name="demo-desc"
                label="Description"
                rows={4}
                placeholder="How long have you had it, and how hard have you fished it?"
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Filled</div>
              <Textarea
                name="demo-desc-filled"
                label="Description"
                rows={4}
                maxLength={400}
                defaultValue="Fished two full seasons — bass and some pike. No tip damage, guides are clean, cork shows normal use at thumb position."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Error</div>
              <Textarea
                name="demo-desc-error"
                label="Description"
                rows={4}
                isRequired
                error="Buyers need at least a sentence about condition."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Disabled</div>
              <Textarea
                name="demo-desc-disabled"
                label="Description"
                rows={4}
                defaultValue="Locked"
                disabled
              />
            </div>
          </div>
        </Card>

        <Card label="RadioButton">
          <div className={styles.controlMatrix}>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Resting</div>
              <RadioButton
                name="demo-delivery"
                label="Delivery"
                options={[
                  { value: 'ship', label: 'Ship it' },
                  { value: 'pickup', label: 'Local pickup' },
                ]}
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Selected</div>
              <RadioButton
                name="demo-delivery-selected"
                label="Delivery"
                value={radioValue}
                onChange={setRadioValue}
                helperText="You can offer both."
                options={[
                  { value: 'ship', label: 'Ship it' },
                  { value: 'pickup', label: 'Local pickup' },
                ]}
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Error</div>
              <RadioButton
                name="demo-delivery-error"
                label="Delivery"
                isRequired
                error="Say how the buyer gets it."
                options={[
                  { value: 'ship', label: 'Ship it' },
                  { value: 'pickup', label: 'Local pickup' },
                ]}
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Disabled</div>
              <RadioButton
                name="demo-delivery-disabled"
                label="Delivery"
                defaultValue="ship"
                disabled
                options={[
                  { value: 'ship', label: 'Ship it' },
                  { value: 'pickup', label: 'Local pickup' },
                ]}
              />
            </div>
          </div>
        </Card>

        <Card label="Checkbox">
          <div className={styles.controlMatrix}>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Resting</div>
              <Checkbox name="demo-offers" label="Accept offers on this listing" />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Checked</div>
              <Checkbox
                name="demo-offers-checked"
                label="Accept offers on this listing"
                checked={checkboxOn}
                onChange={setCheckboxOn}
                helperText="Buyers can send you a price; you can counter."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Error</div>
              <Checkbox
                name="demo-terms"
                label="I agree to the seller terms"
                isRequired
                error="You have to agree before you can list."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Disabled</div>
              <Checkbox name="demo-offers-disabled" label="Accept offers" defaultChecked disabled />
            </div>
          </div>
          <Specimen
            label="At phone width"
            note="The 22px box inside a 44px row only reads as deliberate at 390px — the tap-target floor is a mobile fix, not a desktop one."
          >
            <div className={styles.narrow}>
              <Checkbox name="demo-offers-narrow" label="Accept offers on this listing" />
            </div>
          </Specimen>
        </Card>

        <Card label="Inside a FormProvider">
          <Specimen
            label="react-hook-form binding"
            note="The same Input, registered against a form context instead of holding its own state. Both paths are supported; standalone is the one the showcase could not render before."
          >
            <FormDemo />
          </Specimen>
        </Card>

        <Card label="PhotoManager">
          <Specimen
            label="Three photos, reorderable"
            note="Drag to reorder; the picker opens as a BottomSheet. Adding a photo needs a file, so the add flow is live but the upload is not. Rendered client-only on purpose: dnd-kit numbers its aria-describedby targets from a module-level counter that does not survive SSR, so a server-rendered PhotoManager hydration-mismatches on every thumbnail. In the app it never SSRs, because the create wizard is reached by navigation."
          >
            {mounted && (
              <PhotoManager
                photos={managedPhotos}
                onPhotosChange={setManagedPhotos}
                onPhotosAdd={() => {}}
                onPhotoRemove={(id) => setManagedPhotos((p) => p.filter((x) => x.id !== id))}
              />
            )}
          </Specimen>
        </Card>

        <Card label="FishingIdentity">
          <Specimen
            label="Account section"
            note="A live component: every control writes straight through to the member row, so on this page the save will fail. It is here for its composition — CollapsibleCard wrapping two PillSelectors, a select and an InlineEdit."
          >
            <FishingIdentity member={DEMO_MEMBER} userId="member-1" />
          </Specimen>
        </Card>
      </section>

      {/* ════════════════════════════════════════════════════════════
          05 — Feedback and indicators
          ════════════════════════════════════════════════════════════ */}
      <section id="feedback" className={styles.section}>
        <div className={styles.sectionNumber}>05 — Feedback</div>
        <h2 className={styles.sectionTitle}>Feedback &amp; Indicators</h2>
        <p className={styles.sectionDesc}>
          Everything that tells a member what just happened, or what is about to. This is the
          section the showcase used to mock most heavily; every specimen below is the shipped
          component.
        </p>

        <Card label="Toast">
          <Specimen
            label="The three variants, static"
            note="Rendered outside ToastProvider these are plain in-flow pills, not fixed to the viewport — the fixed stack container belongs to the provider now, which is what makes them safe to place inline here."
          >
            <div className={styles.toastStack}>
              <Toast
                visible
                type="success"
                message="Listed successfully"
                description="Your Shimano Stradic is live on Nessi."
                onDismiss={() => {}}
              />
              <Toast
                visible
                type="info"
                message="Offer sent"
                description="The seller has 48 hours to reply."
              />
              <Toast
                visible
                type="error"
                message="Payment failed"
                description="Your card was declined. Try another."
                onDismiss={() => {}}
              />
            </div>
          </Specimen>

          <Specimen
            label="With and without a dismiss control, and with a subtitle"
            note="onDismiss is the only prop that toggles the close button. The error variant is the one that carries role=alert."
          >
            <div className={styles.toastStack}>
              <Toast
                visible
                type="success"
                message="Saved"
                description="Your changes have been saved."
              />
              <Toast
                visible
                type="success"
                message="Photos uploaded"
                description="Four photos are attached to this listing."
                subtitle="The first one is the cover."
                onDismiss={() => {}}
              />
            </div>
          </Specimen>

          <Specimen
            label="The live stack"
            note="Press it three times: three pills stack bottom-right, each on its own clock. A fourth press retires the oldest. This is the only way to see the stack — a static pill cannot show it."
          >
            <ToastTrigger />
          </Specimen>
        </Card>

        <Card label="InlineBanner">
          <Specimen
            label="Four variants, with a description"
            note='Every instance here passes announce="none". Without it, eight banners mounting at once fire eight simultaneous announcements on page load, and two of them are assertive. The info variant renders in brand forest green because --color-info-* duplicates --color-primary-* exactly; that is the token layer, not this component.'
          >
            <div className={styles.bannerStack}>
              <InlineBanner
                variant="success"
                title="Identity verified"
                description="You can list gear and take payments on Nessi now."
                announce="none"
              />
              <InlineBanner
                variant="info"
                title="Price drop"
                description="Was $160, now $140 — the seller lowered it this morning."
                announce="none"
              />
              <InlineBanner
                variant="warning"
                title="Finish setting up your profile"
                description="Add your fishing identity so buyers know who they're dealing with."
                announce="none"
              />
              <InlineBanner
                variant="error"
                title="Payment could not be processed"
                description="Your card was declined. Nothing was charged."
                announce="none"
              />
            </div>
          </Specimen>

          <Specimen
            label="With an action"
            note="Hovering the action fills it with the variant's -200 tint; :focus-visible draws a 2px currentcolor outline at --focus-ring-offset."
          >
            <div className={styles.bannerStack}>
              <InlineBanner
                variant="warning"
                title="Finish setting up your profile"
                description="Add your fishing identity so buyers know who they're dealing with."
                action={{ label: 'Continue setup', onClick: () => {} }}
                announce="none"
              />
              <InlineBanner
                variant="error"
                title="Payment could not be processed"
                description="Your card was declined. Nothing was charged."
                action={{ label: 'Retry', onClick: () => {} }}
                announce="none"
              />
            </div>
          </Specimen>

          <Specimen label="Title only — the compact form">
            <div className={styles.bannerStack}>
              <InlineBanner variant="info" title="This conversation is archived" announce="none" />
              <InlineBanner variant="success" title="Saved" announce="none" />
            </div>
          </Specimen>

          <Specimen
            label="At 360px"
            note="The action wraps onto its own right-aligned line. That wrap is the mobile-first accommodation and is the part most likely to be 'corrected' by a later pass."
          >
            <div className={styles.narrow}>
              <InlineBanner
                variant="warning"
                title="Finish setting up your profile"
                description="Add your fishing identity so buyers know who they're dealing with."
                action={{ label: 'Continue setup', onClick: () => {} }}
                announce="none"
              />
            </div>
          </Specimen>

          <Specimen
            label="Global onboarding strip"
            note="OnboardingBanner takes no props and renders null unless four conditions hold at once — authenticated, member loaded, onboarding incomplete, not dismissed this session — so it cannot render here. This is the InlineBanner it composes; the shell adds the full-bleed strip and a dismiss X."
          >
            <InlineBanner
              variant="warning"
              title="Finish setting up your profile"
              action={{ label: 'Continue setup', onClick: () => {} }}
              announce="none"
            />
          </Specimen>
        </Card>

        <Card label="ErrorState">
          <Specimen
            label="Inline"
            note="For non-field errors. A validation message under a text field is Input's own error prop, which wires aria-describedby and aria-invalid for you."
          >
            <ErrorState variant="inline" message="Couldn't load this listing" />
          </Specimen>

          <Specimen
            label="Banner"
            note="This renders an InlineBanner. It is deliberately identical to the error banner above — that is the fix, not a duplication to clean up."
          >
            <div className={styles.narrow}>
              <ErrorState
                variant="banner"
                message="Couldn't load your activity"
                description="Check your connection and try again."
                action={{ label: 'Retry', onClick: () => {} }}
              />
            </div>
          </Specimen>

          <Specimen
            label="404, default headline"
            note="The 404 variant renders its own h1, so two of them on this page is a document-outline artifact of the showcase, not of the component. It declares no main landmark on purpose — the app shell owns that."
          >
            <ErrorState
              variant="404"
              message="There's no shop at this address. It may have been renamed, or the owner has closed it."
              description="Have a look at what else is for sale in the meantime."
              action={{ label: 'Browse listings', href: '/' }}
            />
          </Specimen>

          <Specimen
            label="404, overridden headline and glyph"
            note="What both error boundaries render. Beside the one above it shows the two CTA forms: a Link you can open in a new tab, and a Button that acts. They look identical and are not."
          >
            <ErrorState
              variant="404"
              icon={<HiOutlineExclamationCircle />}
              headline="Something snapped."
              message="This page didn't load, and that's on our end rather than yours."
              description="Try it again — if it keeps happening, give it a few minutes."
              action={{ label: 'Try again', onClick: () => {} }}
            />
          </Specimen>
        </Card>

        <Card label="EmptyState">
          <Specimen label="Full anatomy — icon, message, description, link CTA">
            <EmptyState
              icon={<HiOutlineSearchCircle />}
              message='Nothing turned up for "okuma"'
              description={'Try a broader term — "reel" finds more than a model number.'}
              ctaLabel="Browse all listings"
              ctaHref="/"
            />
          </Specimen>
          <Specimen
            label="Acting CTA"
            note="Visually identical to the one above and semantically different: this is a Button, that was a Link. Pass the glyph bare — the component sizes and dims it."
          >
            <EmptyState
              icon={<HiOutlineEmojiSad />}
              message="No listings match these filters"
              description="Widening the price range usually turns something up."
              ctaLabel="Clear all filters"
              onCtaClick={() => {}}
            />
          </Specimen>
          <Specimen label="Bare — no CTA">
            <EmptyState
              icon={<HiOutlineCheckCircle />}
              message="All caught up"
              description="New activity on your listings, offers and orders will show up here."
            />
          </Specimen>
        </Card>

        <Card label="Skeleton">
          <Specimen
            label="Skeleton, SkeletonText, SkeletonCircle"
            note="A group takes a label and announces it once, so a screen reader hears 'Loading your activity' rather than eleven silent boxes. The shimmer stops entirely under prefers-reduced-motion — turn Reduce Motion on and the surfaces hold still rather than animating faster."
          >
            <SkeletonGroup label="Loading your activity">
              <div className={styles.stackTight}>
                <div className={styles.componentRow}>
                  <SkeletonCircle size={44} />
                  <div className={styles.panelWidth}>
                    <SkeletonText width="70%" size="lg" />
                    <SkeletonText width="45%" size="sm" />
                  </div>
                </div>
                <Skeleton height={120} radius="md" />
                <div className={styles.componentRow}>
                  <Skeleton height={32} width={96} radius="pill" />
                  <Skeleton height={32} width={72} radius="pill" />
                </div>
              </div>
            </SkeletonGroup>
          </Specimen>
        </Card>

        <Card label="Pill, condition badge, verification badge, member badge">
          <Specimen label="Pill — all fourteen">
            <div className={styles.pillRow}>
              {PILL_COLORS.map((color) => (
                <Pill key={color} color={color}>
                  {color}
                </Pill>
              ))}
            </div>
          </Specimen>

          <Specimen
            label="ConditionBadge — all six tiers"
            note="Six hues, each a pale tint with dark ink of the same hue. The DS ships four; six were kept because condition is the most-scanned attribute on a used-gear listing, and every tier's ink clears 4.5:1 against its own tint. Click one for the tier description."
          >
            <div className={styles.pillRow}>
              {CONDITION_TIERS.map((tier) => (
                <ConditionBadge key={tier.value} condition={tier.value} size="sm" />
              ))}
            </div>
            <div className={styles.pillRow}>
              {CONDITION_TIERS.map((tier) => (
                <ConditionBadge key={tier.value} condition={tier.value} size="md" />
              ))}
            </div>
          </Specimen>

          <Specimen
            label="VerificationBadge — all five"
            note="Three saturated fills carrying white text, and two tinted chips — a pale ground with dark ink of the same hue, the treatment approved for condition badges. The orange badge was white on an accent-500 fill at 3.03:1; it is now accent-800 on accent-100 at 6.28:1. Shown on --surface-overlay, the ground the two pale chips' edges are tuned against."
          >
            <div className={`${styles.groundOverlay} ${styles.pillRow}`}>
              <VerificationBadge
                type="trusted"
                label="Trusted Seller"
                variant="success"
                icon={<HiShieldCheck />}
              />
              <VerificationBadge
                type="tournament"
                label="Tournament Angler"
                variant="green"
                icon={<HiShieldCheck />}
              />
              <VerificationBadge
                type="maker"
                label="Verified Maker"
                variant="orange"
                icon={<HiShieldCheck />}
              />
              <VerificationBadge
                type="top"
                label="Top Seller"
                variant="maroon"
                icon={<HiShieldCheck />}
              />
              <VerificationBadge
                type="fly"
                label="Fly Tier"
                variant="neutral"
                icon={<HiShieldCheck />}
              />
            </div>
          </Specimen>

          <Specimen label="MemberBadge — earned and unearned">
            <div className={styles.pillRow}>
              <MemberBadge name="Early Adopter" icon="🎣" earned />
              <MemberBadge name="Top Seller" icon="⭐" earned={false} />
            </div>
          </Specimen>
        </Card>

        <Card label="RatingDisplay">
          <Specimen
            label="Averages, counts and the empty state"
            note="There is no reviews feature yet — no table, no rows — so this component is here for its geometry, not because anything feeds it. Do not wire it onto a listing card until the data exists."
          >
            <div className={styles.stackTight}>
              <RatingDisplay average={4.9} count={327} />
              <RatingDisplay average={4.5} count={18} />
              <RatingDisplay average={3} count={4} size="sm" />
              <RatingDisplay average={0} count={0} showEmptyState />
            </div>
          </Specimen>
        </Card>

        <Card label="SellerLine">
          <Specimen
            label="Member, shop, truncation, and nothing"
            note="The line is neutral-700, not the DS's neutral-500, which fails 4.5:1 at this size. The fourth row is a SellerLine with no seller: it renders nothing at all, and that is the designed behavior rather than a bug."
          >
            <div className={styles.stackTight}>
              <div className={styles.cardWidth}>
                <SellerLine seller={{ kind: 'member', name: 'Nicholas Dobbs' }} />
              </div>
              <div className={styles.cardWidth}>
                <SellerLine seller={{ kind: 'shop', name: 'Tight Lines Tackle Co.' }} />
              </div>
              <div className={styles.cardWidth}>
                <SellerLine
                  seller={{ kind: 'shop', name: 'Holloway Custom Rods of Middle Tennessee' }}
                />
              </div>
              <div className={styles.cardWidth}>
                <SellerLine />
              </div>
              <div className={styles.cardWidth}>
                <SellerLine seller={{ kind: 'member', name: 'Nicholas Dobbs' }} size="md" />
              </div>
              <div className={styles.cardWidth}>
                <SellerLine seller={{ kind: 'shop', name: 'Tight Lines Tackle Co.' }} size="md" />
              </div>
            </div>
          </Specimen>
        </Card>

        <Card label="DateTimeDisplay">
          <Specimen
            label="Six formats"
            note="The verb is not baked in — it comes from the prefix. The elapsed countdown renders 'Expired' and drops the prefix on purpose."
          >
            <div className={`${styles.groundRaised} ${styles.stackTight}`}>
              <DateTimeDisplay date={DEMO_2H_AGO} format="relative" prefix="Listed " />
              <DateTimeDisplay date={DEMO_3D_AGO} format="relative" prefix="Blocked " />
              <DateTimeDisplay date={DEMO_20S_AGO} format="relative" />
              <DateTimeDisplay date="2026-03-14T12:00:00Z" format="absolute" prefix="Sold " />
              <DateTimeDisplay
                date="2023-06-15T12:00:00Z"
                format="absolute"
                precision="year"
                prefix="Member since "
              />
              <DateTimeDisplay format="response-time" hours={2} prefix="Responds in " />
              <DateTimeDisplay
                date={DEMO_4H_OUT}
                format="countdown"
                prefix="Offer expires in "
                urgent
              />
              <DateTimeDisplay
                date={DEMO_2H_AGO}
                format="countdown"
                prefix="Offer expires in "
                urgent
              />
            </div>
          </Specimen>
        </Card>

        <Card label="LocationChip">
          <Specimen
            label="Three variants, plus the prefix escape hatch"
            note="The pill variant is the one case where the chip's text sits on its own fill rather than the page ground. The pickup variant supplies its own 'Local pickup — ' prefix, so a caller never types it; pass prefix='' to suppress a default."
          >
            <div className={styles.componentRow}>
              <LocationChip location="Ships from Tennessee" />
              <LocationChip location="Tennessee, USA" variant="pill" />
              <LocationChip location="Nashville, TN" variant="pickup" />
              <LocationChip location="Tennessee" prefix="Ships from " />
            </div>
          </Specimen>
        </Card>

        <Card label="NotificationRow">
          <Specimen
            label="Unread and read"
            note="Unread carries a 4px accent left edge, a semibold title and a dot; read carries none of the three. The whole row is one native button — tab to it for the focus ring."
          >
            <div className={styles.groundRaised}>
              <NotificationRow
                type="item_sold"
                title="Shimano Stradic FL sold for $140"
                description="Ship it within three days to keep your on-time rate."
                timestamp={DEMO_1H_AGO}
                isRead={false}
                onClick={() => {}}
              />
              <NotificationRow
                type="item_sold"
                title="Shimano Stradic FL sold for $140"
                description="Ship it within three days to keep your on-time rate."
                timestamp={DEMO_1H_AGO}
                isRead
                onClick={() => {}}
              />
            </div>
          </Specimen>

          <Specimen
            label="All eleven types"
            note="Each circle is a distinct token pairing, and this is the only place all eleven render at once."
          >
            <div className={styles.groundRaised}>
              {NOTIFICATION_TYPES.map((n) => (
                <NotificationRow
                  key={n.type}
                  type={n.type}
                  title={n.title}
                  description="Tap to open it."
                  timestamp={DEMO_2H_AGO}
                  isRead={false}
                  onClick={() => {}}
                />
              ))}
            </div>
          </Specimen>

          <Specimen
            label="Long content, no body, and the clock's ladder"
            note="Titles and descriptions ellipsize on one line each in a narrow column; a null description drops the second line entirely."
          >
            <div className={`${styles.groundRaised} ${styles.narrow}`}>
              <NotificationRow
                type="new_message"
                title="Jane Smith replied about the St. Croix Mojo Bass 7'2&quot; MH you listed last week"
                description="Would you take $120 for it if I collect from Nashville this weekend rather than have it shipped?"
                timestamp={DEMO_20S_AGO}
                isRead={false}
                onClick={() => {}}
              />
              <NotificationRow
                type="price_drop"
                title="A saved rod dropped to $320"
                description={null}
                timestamp={DEMO_2H_AGO}
                isRead
                onClick={() => {}}
              />
              <NotificationRow
                type="review_received"
                title="Marcus left you a review"
                description="Five stars, and a note about the packing."
                timestamp={DEMO_40D_AGO}
                isRead
                onClick={() => {}}
              />
            </div>
          </Specimen>
        </Card>

        <Card label="SettingsRow, PageHeader, ProgressBar, Stepper, Divider">
          <Specimen label="SettingsRow — three types">
            <SettingsRow
              label="Push notifications"
              type="toggle"
              checked={settingsToggle}
              onChange={setSettingsToggle}
            />
            <SettingsRow label="Account settings" type="nav" onClick={() => {}} />
            <SettingsRow label="Member since" type="display" value="March 2024" />
          </Specimen>

          <Specimen label="PageHeader">
            <PageHeader title="Listing details" onBack={() => {}} titleAs="p" as="div" />
          </Specimen>

          <Specimen label="ProgressBar">
            <ProgressBar value={3} max={5} label="Listing progress" showPercentage />
          </Specimen>

          <Specimen
            label="Stepper — labeled, mid-flow"
            note="Labels are absent below md and appear at md by design. The visual circle is 28px (32px at md) and its hit area is 44px, so the buttons measure larger than they look."
          >
            <Stepper
              ariaLabel="Listing progress"
              current={3}
              steps={[
                { label: 'Photos' },
                { label: 'Category' },
                { label: 'Details' },
                { label: 'Pricing' },
                { label: 'Shipping' },
                { label: 'Review' },
              ]}
            />
          </Specimen>

          <Specimen
            label="Stepper — with a skipped step"
            note="Step 5 sits behind the current step and still reads as skipped: a dashed ring, not a filled circle."
          >
            <Stepper
              ariaLabel="Listing progress"
              current={6}
              steps={[
                { label: 'Photos' },
                { label: 'Category' },
                { label: 'Details' },
                { label: 'Pricing' },
                { label: 'Shipping', skipped: true },
                { label: 'Review' },
              ]}
            />
          </Specimen>

          <Specimen
            label="Stepper — clickable (edit wizard)"
            note="Every non-current circle becomes a 44x44 button; tab through it for the focus ring."
          >
            <div className={styles.groundOverlay}>
              <Stepper
                ariaLabel="Listing progress"
                current={4}
                onStepClick={() => {}}
                steps={[
                  { label: 'Photos' },
                  { label: 'Category' },
                  { label: 'Details' },
                  { label: 'Pricing' },
                  { label: 'Shipping' },
                  { label: 'Review' },
                ]}
              />
            </div>
          </Specimen>

          <Specimen label="Stepper — unlabeled (onboarding)">
            <Stepper ariaLabel="Onboarding progress" current={2} steps={[{}, {}, {}, {}]} />
          </Specimen>

          <Specimen label="Divider — plain, labeled, vertical">
            <div className={styles.panelWidth}>
              <p className={styles.specimenNote}>Everything above the rule.</p>
              <Divider />
              <p className={styles.specimenNote}>Everything below it.</p>
              <Divider label="Or continue with" />
              <Divider label="Shipping and returns" />
              <div className={styles.statRow}>
                <div className={styles.statBlock}>
                  <div className={styles.statValue}>327</div>
                  <div className={styles.statLabel}>Sales</div>
                </div>
                <Divider orientation="vertical" />
                <div className={styles.statBlock}>
                  <div className={styles.statValue}>4.9</div>
                  <div className={styles.statLabel}>Rating</div>
                </div>
                <Divider orientation="vertical" />
                <div className={styles.statBlock}>
                  <div className={styles.statValue}>24h</div>
                  <div className={styles.statLabel}>Replies</div>
                </div>
              </div>
            </div>
          </Specimen>
        </Card>

        <Card label="CollapsibleCard">
          <Specimen
            label="card variant"
            note="Collapsed panels are visibility: hidden, so their controls leave the tab order rather than merely being clipped — tab past a closed section to see it. The whole thing goes still under prefers-reduced-motion."
          >
            <CollapsibleCard title="Fishing Identity" defaultExpanded>
              <p className={styles.specimenNote}>
                Bass and trout, mostly. Twelve years at it, and the last four of them chasing
                smallmouth on the Caney Fork.
              </p>
            </CollapsibleCard>
          </Specimen>

          <Specimen
            label="flat variant, stacked"
            note="A lone flat card hides the point: stacked, their border-bottoms read as one hairline-separated list. That is the DS accordion."
          >
            <div className={styles.groundOverlay}>
              <CollapsibleCard variant="flat" title="What does this mean for Rods?">
                <p className={styles.specimenNote}>
                  Tip damage and guide wear are what buyers ask about. Photograph both, up close.
                </p>
              </CollapsibleCard>
              <CollapsibleCard variant="flat" title="Condition Details" defaultExpanded>
                <p className={styles.specimenNote}>
                  Light use. No missing parts. Small cosmetic marks visible up close.
                </p>
              </CollapsibleCard>
              <CollapsibleCard variant="flat" title="Shipping &amp; Returns">
                <p className={styles.specimenNote}>
                  Ships in a rod tube, tracked, within one business day of payment.
                </p>
              </CollapsibleCard>
            </div>
          </Specimen>
        </Card>

        <Card label="Grid">
          <Specimen
            label='preset="listings" — the DS browse grid'
            note="Three up at 375px, four from 768px, an 8px gutter at every width, uncapped tracks. This is what browse, search, category and watchlist render. ListingGrid is this preset."
          >
            <Grid preset="listings">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className={styles.gridTile}>
                  {n}
                </div>
              ))}
            </Grid>
          </Specimen>
          <Specimen
            label="Legacy column API"
            note="One up below 768px, then N. The registration form and the home page use this; showing it beside the preset makes the remaining home-vs-browse disagreement visible rather than hidden."
          >
            <Grid columns={4}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className={styles.gridTile}>
                  {n}
                </div>
              ))}
            </Grid>
          </Specimen>
          <Specimen label="Gaps — xs 4px, sm 8px, md 16px, lg 24px">
            <div className={styles.stackTight}>
              {(['xs', 'sm', 'md', 'lg'] as const).map((gap) => (
                <Grid key={gap} columns={2} gap={gap}>
                  <div className={styles.gridTile}>{gap}</div>
                  <div className={styles.gridTile}>{gap}</div>
                </Grid>
              ))}
            </div>
          </Specimen>
        </Card>
      </section>

      {/* ════════════════════════════════════════════════════════════
          06 — Overlays
          ════════════════════════════════════════════════════════════ */}
      <section id="overlays" className={styles.section}>
        <div className={styles.sectionNumber}>06 — Overlays</div>
        <h2 className={styles.sectionTitle}>Overlays</h2>
        <p className={styles.sectionDesc}>
          Every overlay portals into <code>#modal-root</code> and renders nothing until it opens, so
          each one has a trigger rather than an always-on specimen — and the trigger doubles as the
          focus-restoration target worth checking. The choice between a centered modal and a bottom
          sheet is a product decision, not a skin: on a phone they are different interactions.
        </p>

        <Card label="Modal">
          <div className={styles.buttonRow}>
            <Button variant="secondary" outline onClick={open('modal-titled')}>
              Titled (default)
            </Button>
            <Button variant="secondary" outline onClick={open('modal-untitled')}>
              Untitled — existing call sites
            </Button>
            <Button variant="secondary" outline onClick={open('modal-alert')}>
              Destructive confirm
            </Button>
            <Button variant="secondary" outline onClick={open('modal-long')}>
              Long content
            </Button>
          </div>
          <p className={styles.specimenNote}>
            The DS default is the titled form: a 17px/600 header, 28px padding, a 12px radius and a
            480px cap. The destructive one sets <code>role=&quot;alertdialog&quot;</code> and{' '}
            <code>dismissOnScrim=&#123;false&#125;</code> — clicking the scrim does nothing, Escape
            still closes. The entrance fade and scale are suppressed under{' '}
            <code>prefers-reduced-motion</code> by the global reset.
          </p>
        </Card>

        <Card label="ConfirmationDialog">
          <div className={styles.buttonRow}>
            <Button variant="secondary" outline onClick={open('confirm-default')}>
              Default confirm
            </Button>
            <Button variant="danger" outline onClick={open('confirm-destructive')}>
              Destructive confirm
            </Button>
          </div>
          <p className={styles.specimenNote}>
            The DS&apos;s first documented modal type: a green primary or a red danger confirm, each
            with the neutral outlined cancel. A background click does nothing and Escape closes —
            the no-scrim-dismiss rule is the whole point of the type and is invisible in a
            screenshot.
          </p>
        </Card>

        <Card label="BottomSheet">
          <div className={styles.buttonRow}>
            <Button variant="secondary" outline onClick={open('sheet-plain')}>
              Content only
            </Button>
            <Button variant="secondary" outline onClick={open('sheet-cta')}>
              With a CTA
            </Button>
            <Button variant="secondary" outline onClick={open('sheet-long')}>
              Long content
            </Button>
          </div>
          <p className={styles.specimenNote}>
            36x4px sand handle, 17px semibold title, 24px top corners, and a Close button at its
            44px tap target. The CTA sheet is the one that proves the fix: its footer button must
            render as the shared Button&apos;s 999px primary pill at the lg height. If it ever comes
            back as a 10px rectangle, the hand-roll has returned. Closed, the sheet stays in the
            DOM, inert and hidden — children keep their form state and Tab never reaches inside. At
            md it centers at --width-sheet instead of going edge to edge, and the slide-up is
            cancelled outright, not run fast, under prefers-reduced-motion.
          </p>
        </Card>

        <Card label="SlidePanel">
          <div className={styles.buttonRow}>
            <Button variant="secondary" outline onClick={open('panel')}>
              Open the side panel
            </Button>
          </div>
          <p className={styles.specimenNote}>
            Below lg it is a portalled drawer that slides in from the right edge over a scrim; at lg
            and up the same component renders as a static inline column with no scrim and no dialog
            role. Resize to see both modes. Closed, it is still mounted and marked inert — tab past
            the trigger and you will not reach the button inside it.
          </p>
        </Card>

        <Card label="PhotoViewer">
          <div className={styles.buttonRow}>
            <Button variant="secondary" outline onClick={open('viewer-multi')}>
              Four photos
            </Button>
            <Button variant="secondary" outline onClick={open('viewer-single')}>
              One photo
            </Button>
            <Button variant="secondary" outline onClick={open('viewer-mid')}>
              Open on photo 3
            </Button>
            <Button variant="secondary" outline onClick={open('viewer-captions')}>
              With captions
            </Button>
          </div>
          <p className={styles.specimenNote}>
            Single versus many is the axis the two old lightboxes disagreed on, so both are here:
            the one-photo viewer suppresses the counter and the arrows, so nothing ever reads
            &quot;1 / 1&quot;. The four-photo one loops, pages on the arrow keys, and announces its
            counter politely. Tab order inside is Close → Previous → Next, trapped. It paints a
            near-black full-bleed scrim at --z-1050 and covers this page while open — that is
            correct, it is a full-screen takeover, and its white glyphs sit on that scrim rather
            than on the sand ground.
          </p>
        </Card>

        {mounted && (
          <>
            <Modal isOpen={overlay === 'modal-titled'} onClose={close} title="Report this listing">
              <p className={styles.dialogBody}>
                Tell us what&apos;s wrong with it. Reports are private — the seller is not told who
                sent one.
              </p>
              <div className={styles.dialogActions}>
                <Button variant="secondary" outline onClick={close}>
                  Cancel
                </Button>
                <Button onClick={close}>Send report</Button>
              </div>
            </Modal>

            <Modal
              isOpen={overlay === 'modal-untitled'}
              onClose={close}
              ariaLabelledBy="demo-untitled-heading"
            >
              <h2 id="demo-untitled-heading" className={styles.dialogHeading}>
                A caller-supplied heading
              </h2>
              <p className={styles.dialogBody}>
                The untitled fallback still reserves the close button&apos;s footprint, so a
                caller&apos;s own heading does not slide under it. New work should pass{' '}
                <code>title</code> instead.
              </p>
              <Button onClick={close}>Close</Button>
            </Modal>

            <Modal
              isOpen={overlay === 'modal-alert'}
              onClose={close}
              title="Delete this listing?"
              role="alertdialog"
              dismissOnScrim={false}
            >
              <p className={styles.dialogBody}>
                Deleting it removes the photos too. Anyone with the link will see a 404 instead.
              </p>
              <div className={styles.dialogActions}>
                <Button variant="secondary" outline onClick={close}>
                  Keep it
                </Button>
                <Button variant="danger" onClick={close}>
                  Delete it
                </Button>
              </div>
            </Modal>

            <Modal isOpen={overlay === 'modal-long'} onClose={close} title="Shipping and returns">
              {[
                'Ship within three business days of payment. The clock starts when the order lands, not when you see it.',
                'Rods travel in a tube. A rod in a box arrives as two rods, and the claim is yours to file.',
                'Reels ship in their original box where you still have it, and in a padded mailer where you do not.',
                'Print the label from the order page — it is prepaid, and tracking is what releases your payout.',
                'Buyers have three days from delivery to flag a problem. After that the escrow releases automatically.',
                'A return only happens when the item is materially not what the listing said. Buyer remorse is not a return.',
                'Photograph the packed parcel before it goes. It has settled more disputes than anything else on this list.',
                'Local pickup skips all of it, but the payment still runs through Nessi — never take cash at the door.',
              ].map((line, i) => (
                <p key={i} className={styles.dialogBody}>
                  {line}
                </p>
              ))}
              <Button onClick={close}>Got it</Button>
            </Modal>

            <ConfirmationDialog
              isOpen={overlay === 'confirm-default'}
              onClose={close}
              onConfirm={close}
              title="Publish this listing?"
              message="It goes live straight away and shows up in browse within a minute or two."
              confirmLabel="Publish it"
            />

            <ConfirmationDialog
              isOpen={overlay === 'confirm-destructive'}
              onClose={close}
              onConfirm={close}
              title="Delete this draft?"
              message="The photos go with it. There is no undo."
              confirmLabel="Delete it"
              cancelLabel="Keep it"
              variant="destructive"
            />

            <BottomSheet title="Sort by" isOpen={overlay === 'sheet-plain'} onClose={close}>
              <ul className={styles.sheetList}>
                <li className={styles.sheetListItem}>Newest first</li>
                <li className={styles.sheetListItem}>Price, low to high</li>
                <li className={styles.sheetListItem}>Price, high to low</li>
                <li className={styles.sheetListItem}>Most watched</li>
              </ul>
            </BottomSheet>

            <BottomSheet
              title="Filters"
              isOpen={overlay === 'sheet-cta'}
              onClose={close}
              cta={{ label: 'Apply filters', onClick: close }}
            >
              <div className={styles.stackTight}>
                <Checkbox name="sheet-free-shipping" label="Free shipping" defaultChecked />
                <Checkbox name="sheet-pickup" label="Local pickup available" />
                <Checkbox name="sheet-shops" label="Shops only" />
              </div>
            </BottomSheet>

            <BottomSheet title="Pick a state" isOpen={overlay === 'sheet-long'} onClose={close}>
              <ul className={styles.sheetList}>
                {Array.from({ length: 32 }, (_, i) => (
                  <li key={i} className={styles.sheetListItem}>
                    Option {i + 1}
                  </li>
                ))}
              </ul>
            </BottomSheet>

            <SlidePanel isOpen={overlay === 'panel'} onClose={close} ariaLabel="Order details">
              <div className={styles.stack}>
                <h2 className={styles.dialogHeading}>Order #4821</h2>
                <p className={styles.dialogBody}>
                  Paid on 20 March. The escrow holds the money until the buyer confirms delivery, or
                  for three days after it lands, whichever comes first.
                </p>
                <Button variant="secondary" outline onClick={close}>
                  A focusable control inside the panel
                </Button>
              </div>
            </SlidePanel>

            <PhotoViewer
              items={VIEWER_ITEMS}
              isOpen={overlay === 'viewer-multi'}
              onClose={close}
              label="Photo viewer: St. Croix Mojo Bass"
            />
            <PhotoViewer
              items={[VIEWER_ITEMS[0]]}
              isOpen={overlay === 'viewer-single'}
              onClose={close}
              label="Photo viewer: one photo"
            />
            <PhotoViewer
              items={VIEWER_ITEMS}
              isOpen={overlay === 'viewer-mid'}
              onClose={close}
              initialIndex={2}
              label="Photo viewer: opened on photo 3"
            />
            <PhotoViewer
              items={CAPTIONED_ITEMS}
              isOpen={overlay === 'viewer-captions'}
              onClose={close}
              label="Photo viewer: with captions"
            />
          </>
        )}
      </section>

      {/* ════════════════════════════════════════════════════════════
          07 — Commerce
          ════════════════════════════════════════════════════════════ */}
      <section id="commerce" className={styles.section}>
        <div className={styles.sectionNumber}>07 — Commerce</div>
        <h2 className={styles.sectionTitle}>Commerce Components</h2>
        <p className={styles.sectionDesc}>
          The components that drive the transaction. The listing card here is the real{' '}
          <code>ListingCard</code> — the mock that used to sit in this slot hard-coded its condition
          badge colors, faked the watch button as a glyph, and put the price above the title.
        </p>

        <Card label="ListingCard">
          <Specimen
            label="Three cards in the browse grid"
            note="Its composition — the 1:1 photo, where the price sits, whether the location line comes back — belongs to SP2. What Phase 0 settled is the seller line: the DS card carries a seller, ours used to carry a location, and the owner chose the seller."
          >
            <Grid preset="listings">
              <ListingCard listing={makeListing()} priority />
              <ListingCard
                listing={makeListing({
                  id: 'listing-2',
                  title: 'Shimano Stradic FL 2500',
                  condition: 'good',
                  price_cents: 12500,
                  cover_photo_url: PHOTO_REEL,
                  listing_photos: [
                    { id: 'p2', thumbnail_url: PHOTO_REEL, image_url: PHOTO_REEL },
                  ] as unknown as ListingWithPhotos['listing_photos'],
                  seller: {
                    kind: 'shop',
                    name: 'Tight Lines Tackle Co.',
                    slug: 'tight-lines',
                    avatar_url: null,
                    is_verified: true,
                  },
                })}
              />
              <ListingCard
                listing={makeListing({
                  id: 'listing-3',
                  title: 'Rapala X-Rap, six-pack',
                  condition: 'new_with_tags',
                  price_cents: 4200,
                  cover_photo_url: PHOTO_LURE,
                  listing_photos: [
                    { id: 'p3', thumbnail_url: PHOTO_LURE, image_url: PHOTO_LURE },
                  ] as unknown as ListingWithPhotos['listing_photos'],
                  seller: null,
                })}
              />
            </Grid>
          </Specimen>
        </Card>

        <Card label="ListingRow">
          <Specimen
            label="Four states"
            note="The mobile swipe panel (Edit / Delete) is touch-only and inert until dragged, so it will not appear on a desktop showcase; the overflow menu is its keyboard equivalent. Render this group at 390px — none of its numbers scale with the viewport."
          >
            <div className={`${styles.groundPage} ${styles.stack}`}>
              <ListingRow
                listing={makeListing()}
                onActionsClick={() => {}}
                onPriceClick={() => {}}
                onDeleteClick={() => {}}
              />
              <ListingRow
                listing={makeListing({
                  id: 'listing-zero',
                  view_count: 0,
                  watcher_count: 0,
                  cover_photo_url: null,
                  listing_photos: [],
                  published_at: DEMO_NOW.toISOString(),
                })}
                onActionsClick={() => {}}
                onPriceClick={() => {}}
              />
              <ListingRow
                listing={makeListing({ id: 'listing-sold', status: 'sold' })}
                onActionsClick={() => {}}
              />
              <ListingRow
                listing={makeListing({ id: 'listing-draft', status: 'draft', published_at: null })}
                onActionsClick={() => {}}
              />
            </div>
          </Specimen>
        </Card>

        <Card label="PriceDisplay">
          <Specimen
            label="Detail context vs card context"
            note="Two DS rules, side by side: the main listing price is always near-black at 20px bold; a card price is always orange at 14px semibold. The below-average variant also renders 'or offer' — the DS treats below-average as a signal added to the price, so a below-average listing still takes offers."
          >
            <div className={styles.specimenGrid}>
              <div className={styles.stackTight}>
                <div className={styles.controlCellLabel}>Detail</div>
                <PriceDisplay price={14000} />
                <PriceDisplay price={14000} originalPrice={16000} variant="price-drop" />
                <PriceDisplay price={14000} variant="below-avg" belowAvgLabel="Below market avg" />
                <PriceDisplay price={14000} watcherCount={12} />
              </div>
              <div className={styles.stackTight}>
                <div className={styles.controlCellLabel}>Card</div>
                <PriceDisplay price={14000} context="card" />
                <PriceDisplay
                  price={14000}
                  originalPrice={16000}
                  variant="price-drop"
                  context="card"
                />
                <PriceDisplay
                  price={14000}
                  variant="below-avg"
                  belowAvgLabel="Below market avg"
                  context="card"
                />
                <PriceDisplay price={14000} watcherCount={12} context="card" />
              </div>
            </div>
          </Specimen>
          <Specimen
            label="Cents and separators"
            note="Real cents survive; a whole-dollar price drops the .00; thousands get a separator."
          >
            <div className={styles.componentRow}>
              <PriceDisplay price={2999} />
              <PriceDisplay price={14000} />
              <PriceDisplay price={140000} />
            </div>
          </Specimen>
        </Card>

        <Card label="ConditionTrack">
          <Specimen
            label="All six tiers"
            note="The dots sit ON the rail, centered on it — the DS's own diagram reads as if they hang below it, which is the misreading this component was written to avoid. The fill ends at the center of the active dot, not at a rounded percentage."
          >
            <div className={styles.stack}>
              {CONDITION_TIERS.map((tier) => (
                <ConditionTrack key={tier.value} condition={tier.value} />
              ))}
            </div>
          </Specimen>
        </Card>

        <Card label="FeeCalculator">
          <Specimen label="Static breakdown — what a seller sees mid-wizard">
            <FeeCalculator price={14000} feeRate={0.045} />
          </Specimen>
          <Specimen
            label="Tiered fee, the real one"
            note="No feeRate, so it uses calculateFee: $0.99 on a $10 listing, hinted at 9.9%. This is the variant that proves the /sell math survived the merge."
          >
            <FeeCalculator price={1000} />
          </Specimen>
          <Specimen label="Shop rate — adds the info note">
            <FeeCalculator price={14000} feeRate={0.045} isShop />
          </Specimen>
          <Specimen
            label="Editable, with a heading"
            note="Type into it to exercise the aria-live payout region; leave it empty to see the placeholder line."
          >
            <FeeCalculator
              editable
              title="See what you keep"
              description="Enter your listing price to see the exact fee and your payout."
            />
          </Specimen>
          <Specimen
            label="The full /sell composition"
            note="Before a price is entered the competitors fall back to ~13.25% / ~10%, and Nessi to 'as low as 6%'."
          >
            <FeeCalculator
              editable
              comparison
              title="See what you keep"
              description="Enter your listing price to see the exact fee and your payout."
            />
          </Specimen>
        </Card>

        <Card label="WatchButton">
          <Specimen
            label="Over a light photo and a dark one"
            note="This is an on-photo control, not a chrome one: a frosted disc with a white heart, and one of the three sanctioned white fills. It is live — it calls useAuth, useWatchStatus and useWatchToggle — so signed out it will refuse the toggle and say so. Hover darkens the ground and scales it 1.06; focus draws a white ring with a green glow."
          >
            <div className={styles.componentRow}>
              <div className={styles.photoStage}>
                <Image
                  src={PHOTO_LIGHT}
                  alt=""
                  fill
                  sizes="160px"
                  className={styles.photoStageImage}
                />
                <WatchButton listingId="showcase-listing" className={styles.photoStageControl} />
              </div>
              <div className={styles.photoStage}>
                <Image
                  src={PHOTO_DARK}
                  alt=""
                  fill
                  sizes="160px"
                  className={styles.photoStageImage}
                />
                <WatchButton listingId="showcase-listing-2" className={styles.photoStageControl} />
              </div>
            </div>
          </Specimen>
        </Card>

        <Card label="SellerCard">
          <Specimen
            label="Member and shop"
            note="Zero consumers today — it is here so the next surface that needs a seller block finds one instead of building a seventh."
          >
            <div className={styles.specimenGrid}>
              <SellerCard
                name="Nicholas Dobbs"
                href="/"
                meta={['Nashville, TN', 'Member since 2023']}
                trust={['327 sales', 'Usually replies in 2 hrs']}
                actionLabel="Message"
                onAction={() => {}}
              />
              <SellerCard
                name="Tight Lines Tackle Co."
                href="/"
                isShop
                meta={['Nashville, TN']}
                trust={['1,204 sales', 'Ships same day']}
                actionLabel="Follow"
                onAction={() => {}}
              />
            </div>
          </Specimen>
        </Card>

        <Card label="TrustStatRow">
          <Specimen
            label="A half star, and a whole one"
            note="Stats are separated by the shared Divider's vertical variant — the DS's 1px x 32px sand rule — not by a local gray one. A half star is now half a star: the silhouette carries the fraction, so the fill can be a properly contrasting accent rather than a 1.88:1 tint."
          >
            <div className={styles.stack}>
              <TrustStatRow
                sellerName="Kyle Holloway"
                rating={4.5}
                salesCount={327}
                responseTime="Ships in 24h"
                joinedDate="2023-06-15"
                onMessage={() => {}}
              />
              <TrustStatRow
                sellerName="Marcus Tran"
                rating={3}
                salesCount={41}
                responseTime="Replies in 2 days"
                joinedDate="2025-01-04"
              />
            </div>
          </Specimen>
        </Card>

        <Card label="SpecTable, ShippingRateCard, CategoryTile, FilterChip">
          <div className={styles.commerceGrid}>
            <Specimen label="SpecTable">
              <SpecTable
                specs={[
                  { key: 'Gear ratio', value: '6.0:1' },
                  { key: 'Weight', value: '7.9 oz' },
                  { key: 'Max drag', value: '24 lb' },
                  { key: 'Bearings', value: '7+1 BB' },
                  { key: 'Line capacity', value: '10lb / 120yd' },
                ]}
              />
            </Specimen>
            <Specimen label="ShippingRateCard — selected, unselected, free">
              <div className={styles.stackTight}>
                <ShippingRateCard
                  carrier="USPS"
                  service="Priority Mail"
                  price={895}
                  eta="2-3 days"
                  isSelected
                  onSelect={() => {}}
                />
                <ShippingRateCard
                  carrier="UPS"
                  service="Ground"
                  price={1250}
                  eta="5-7 days"
                  isSelected={false}
                  onSelect={() => {}}
                />
                <ShippingRateCard
                  carrier="FedEx"
                  service="Ground"
                  price={0}
                  eta="5-7 days"
                  isSelected={false}
                  isFree
                  onSelect={() => {}}
                />
              </div>
            </Specimen>
          </div>
          <div className={styles.commerceGrid}>
            <Specimen label="CategoryTile">
              <Grid columns={3} gap="sm">
                <CategoryTile name="Reels" image={PHOTO_REEL} href="/" />
                <CategoryTile name="Rods" image={PHOTO_ROD} href="/" />
                <CategoryTile name="Lures" image={PHOTO_LURE} href="/" />
              </Grid>
            </Specimen>
            <Specimen label="FilterChip — a removable applied filter">
              <div className={styles.pillRow}>
                <FilterChip label="Rods" onRemove={() => {}} />
                <FilterChip label="Like new" onRemove={() => {}} />
                <FilterChip label="$50 – $400" onRemove={() => {}} />
                <FilterChip label="Free shipping" onRemove={() => {}} />
              </div>
            </Specimen>
          </div>
        </Card>

        <Card label="FilterPanel">
          <Specimen
            label="Desktop column"
            note="At lg it is this static column; below lg the same component becomes a full-screen overlay with its own focus trap, opened by the browse page's Filters button."
          >
            <div className={styles.panelWidth}>
              <FilterPanel
                filters={DEMO_FILTERS}
                onFilterChange={() => {}}
                onClearAll={() => {}}
                activeFilterCount={4}
                resultCount={284}
                isOpen
                isMobileOpen={false}
                onMobileClose={() => {}}
              />
            </div>
          </Specimen>
        </Card>

        <Card label="Offers and messaging">
          <div className={styles.commerceGrid}>
            <Specimen label="OfferUI">
              <OfferUI
                amount={12000}
                originalPrice={14000}
                expiresAt={DEMO_TOMORROW}
                status="pending"
                onAccept={() => {}}
                onDecline={() => {}}
                onCounter={() => {}}
              />
            </Specimen>
            <Specimen label="OfferBubble">
              <OfferBubble
                amount={12000}
                originalPrice={14000}
                expiresAt={DEMO_TOMORROW}
                status="pending"
                onAccept={() => {}}
                onCounter={() => {}}
                onDecline={() => {}}
              />
            </Specimen>
          </div>
          <Specimen label="MessageThread">
            <MessageThread
              messages={[
                {
                  id: '1',
                  thread_id: 'thread-1',
                  sender_id: 'other',
                  content: 'Hey, is this still available?',
                  created_at: DEMO_2H_AGO.toISOString(),
                  type: 'text',
                  metadata: null,
                  is_filtered: false,
                  original_content: null,
                  edited_at: null,
                  sender: { id: 'other', first_name: 'Jane', last_name: 'Smith', avatar_url: null },
                },
                {
                  id: '2',
                  thread_id: 'thread-1',
                  sender_id: 'me',
                  content: 'It is. Fished two seasons, no tip damage.',
                  created_at: DEMO_1H_AGO.toISOString(),
                  type: 'text',
                  metadata: null,
                  is_filtered: false,
                  original_content: null,
                  edited_at: null,
                  sender: { id: 'me', first_name: 'Kyle', last_name: 'H', avatar_url: null },
                },
                {
                  id: '3',
                  thread_id: 'thread-1',
                  sender_id: 'other',
                  content: 'Would you take $120?',
                  created_at: DEMO_30M_AGO.toISOString(),
                  type: 'text',
                  metadata: null,
                  is_filtered: false,
                  original_content: null,
                  edited_at: null,
                  sender: { id: 'other', first_name: 'Jane', last_name: 'Smith', avatar_url: null },
                },
              ]}
              currentUserId="me"
            />
          </Specimen>
          <Specimen label="OrderTimeline">
            <OrderTimeline
              steps={[
                { label: 'Order placed', timestamp: new Date('2026-03-20T10:00:00Z') },
                { label: 'Payment confirmed', timestamp: new Date('2026-03-20T10:05:00Z') },
                {
                  label: 'Shipped',
                  description: 'USPS Priority Mail',
                  timestamp: new Date('2026-03-21T14:00:00Z'),
                },
                { label: 'Delivered' },
              ]}
              currentStep={2}
            />
          </Specimen>
        </Card>
      </section>

      {/* ════════════════════════════════════════════════════════════
          08 — Editorial
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.editorialSection}>
        <div className={styles.editorialInner}>
          <div className={`${styles.sectionNumber} ${styles.sectionNumberDark}`}>
            08 — Editorial
          </div>
          <h2
            className={`${styles.sectionTitle} ${styles.sectionTitleDark} ${styles.sectionTitleSerif}`}
          >
            The Maker Layer
          </h2>
          <p className={`${styles.sectionDesc} ${styles.sectionDescDark}`}>
            Beyond commerce, Nessi has an editorial dimension. These components use the serif voice
            and full-bleed imagery to surface the craft behind the gear.
          </p>

          <div className={styles.editorialQuote}>
            &quot;Serif lives here — in the editorial moments, the maker stories, the species browse
            headers. Everywhere else: DM Sans, clean, functional, out of the way.&quot;
          </div>

          <ol className={styles.editorialList}>
            <li className={styles.editorialListItem}>
              <span className={styles.editorialListNum}>01</span>
              <span className={styles.editorialListText}>
                <strong>Maker Story Block</strong> — serif headline, pull quote, narrative
                paragraph. A sanctioned serif moment.
              </span>
            </li>
            <li className={styles.editorialListItem}>
              <span className={styles.editorialListNum}>02</span>
              <span className={styles.editorialListText}>
                <strong>Shop Highlight</strong> — full-bleed hero with an overlay gradient, identity
                tags, and a three-item preview grid.
              </span>
            </li>
            <li className={styles.editorialListItem}>
              <span className={styles.editorialListNum}>03</span>
              <span className={styles.editorialListText}>
                <strong>Species Browse Row</strong> — horizontal scroll, circular species pills,
                deep links into filtered browse.
              </span>
            </li>
            <li className={styles.editorialListItem}>
              <span className={styles.editorialListNum}>04</span>
              <span className={styles.editorialListText}>
                <strong>Social Proof Strip</strong> — a green stats band, or a parchment activity
                line. Trust without clutter.
              </span>
            </li>
            <li className={styles.editorialListItem}>
              <span className={styles.editorialListNum}>05</span>
              <span className={styles.editorialListText}>
                <strong>Recently Sold Ticker</strong> — proof of market activity on a sand surface,
                with a live green dot.
              </span>
            </li>
          </ol>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionNumber}>08 — Editorial (live)</div>
        <h2 className={styles.sectionTitle}>Editorial Components</h2>
        <p className={styles.sectionDesc}>
          All seven, on the shared price formatter and the semantic surface layer. Two changed
          behavior rather than only color: the featured card&apos;s title now carries the link
          through a stretched pseudo-element, so the watch button is no longer nested inside an
          anchor; and only the price-drop banner is a live region — the saved row deliberately is
          not.
        </p>

        <Specimen label="SocialProofStrip — stats">
          <SocialProofStrip
            variant="stats"
            stats={[
              { label: 'Total listings', value: '12,480' },
              { label: 'Total sales', value: '8,320' },
              { label: 'Active sellers', value: '1,840' },
            ]}
          />
        </Specimen>

        <Specimen label="SocialProofStrip — activity">
          <SocialProofStrip
            variant="activity"
            activity={{
              userName: 'Marcus',
              location: 'Tennessee',
              itemName: 'Shimano Stradic FL',
              price: 14000,
              timeAgo: '2 min ago',
            }}
          />
        </Specimen>

        <Specimen label="PriceDropAlert — banner">
          <PriceDropAlert
            variant="banner"
            itemName="Shimano Stradic FL 2500"
            oldPrice={16000}
            newPrice={14000}
          />
        </Specimen>

        <Specimen
          label="PriceDropAlert — saved row"
          note="With an href, so the 44px link target is visible."
        >
          <PriceDropAlert
            variant="saved-row"
            itemName={'G. Loomis NRX+ 7′3"'}
            oldPrice={38000}
            newPrice={32000}
            thumbnail={PHOTO_ROD}
            href="/"
          />
        </Specimen>

        <Specimen label="SpeciesBrowseRow">
          <SpeciesBrowseRow
            species={[
              { id: '1', name: 'Bass', emoji: '🐟', isActive: true },
              { id: '2', name: 'Trout', emoji: '🐠', isActive: false },
              { id: '3', name: 'Walleye', emoji: '🐡', isActive: false },
              { id: '4', name: 'Catfish', emoji: '🐈', isActive: false },
              { id: '5', name: 'Pike', emoji: '🦈', isActive: false },
              { id: '6', name: 'Crappie', emoji: '🎣', isActive: false },
            ]}
            onSelect={() => {}}
          />
        </Specimen>

        <Specimen label="RecentlySoldTicker">
          <RecentlySoldTicker
            sales={[
              {
                title: 'Shimano Stradic FL 2500',
                price: 14000,
                thumbnail: PHOTO_REEL,
                timeAgo: '2 min ago',
              },
              {
                title: 'G. Loomis NRX+ 7′3"',
                price: 32000,
                thumbnail: PHOTO_ROD,
                timeAgo: '8 min ago',
              },
              {
                title: 'Rapala X-Rap (6-pack)',
                price: 4200,
                thumbnail: PHOTO_LURE,
                timeAgo: '15 min ago',
              },
            ]}
          />
        </Specimen>

        <Specimen
          label="FeaturedListingCard"
          note="With isFeatured and onWatch set, so the tinted Featured chip and the frosted watch button both render."
        >
          <FeaturedListingCard
            title="Shimano Stradic FL 2500"
            price={14000}
            sellerName="Kyle H."
            image={PHOTO_REEL}
            conditionLabel="Very Good"
            conditionVariant="success"
            watcherCount={12}
            isFeatured
            onWatch={() => {}}
            href="/"
          />
        </Specimen>

        <Specimen label="MakerStoryBlock">
          <MakerStoryBlock
            quote="Every rod I build starts with a conversation about the water."
            author="Kyle Holloway"
            shopName="Holloway Custom Rods"
            image={PHOTO_ROD}
            narrative="What started as a hobby in a Tennessee garage became a full-time craft. Kyle hand-wraps every guide, selects every blank, and tests each rod on his home waters before it ships."
            ctaLabel="Visit the shop"
            ctaHref="/"
          />
        </Specimen>

        <Specimen label="ShopHighlight">
          <ShopHighlight
            shopName="Holloway Custom Rods"
            location="Nashville, TN"
            heroImage={PHOTO_ROD}
            quote="Built for the people who know their gear. Every rod hand-wrapped in Tennessee."
            identityTags={['Bass', 'Custom Rods', 'Handmade']}
            previewItems={[
              { price: 28000, image: PHOTO_ROD },
              { price: 22000, image: PHOTO_REEL },
              { price: 34000, image: PHOTO_LURE },
            ]}
            rating={4.9}
            salesCount={327}
            shopUrl="/"
          />
        </Specimen>
      </section>

      {/* ════════════════════════════════════════════════════════════
          09 — Dashboard
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.section}>
        <div className={styles.sectionNumber}>09 — Dashboard</div>
        <h2 className={styles.sectionTitle}>Dashboard Components</h2>

        <div className={styles.liveComponentsGrid}>
          <KpiStatTile
            label="Total sales"
            value="$4,280"
            trend={{ direction: 'up', value: '+12%', period: 'vs last month' }}
          />
          <KpiStatTile
            label="Active listings"
            value="23"
            trend={{ direction: 'flat', value: '0%', period: 'vs last month' }}
          />
          <KpiStatTile
            label="Return rate"
            value="1.2%"
            trend={{ direction: 'down', value: '-0.3%', period: 'vs last month' }}
          />
        </div>

        <div className={styles.liveComponentsGrid}>
          <QuickActionCard
            icon={<HiPlus />}
            label="New listing"
            subtitle="List something for sale"
            href="/dashboard/listings/new"
          />
          <QuickActionCard
            icon={<HiInbox />}
            label="Messages"
            subtitle="3 unread"
            badge={3}
            href="/dashboard/messages"
          />
          <div className={styles.liveCard}>
            <div className={styles.liveCardLabel}>Sparkline</div>
            <Sparkline data={[12, 18, 14, 22, 28, 24, 30, 26, 32, 36, 28, 34]} />
          </div>
        </div>

        <Specimen label="ShopUpgradePrompt">
          <ShopUpgradePrompt
            listingCount={15}
            totalSales={42}
            onUpgrade={() => {}}
            onDismiss={() => {}}
          />
        </Specimen>
      </section>

      {/* ════════════════════════════════════════════════════════════
          10 — Principles
          ════════════════════════════════════════════════════════════ */}
      <section id="principles" className={styles.section}>
        <div className={styles.sectionNumber}>10 — Principles</div>
        <h2 className={styles.sectionTitle}>Design Principles</h2>
        <p className={styles.sectionDesc}>
          Non-negotiables built into the token layer itself. They cannot be overridden without
          intentional effort — and that&apos;s the point.
        </p>

        <div className={styles.principlesGrid}>
          <div className={styles.principleItem}>
            <h4>Photo is the card</h4>
            <p>
              Product cards have no white box. The image is the card. Metadata floats on parchment
              beneath, and the condition badge overlays the photo corner.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h4>Serif is rare</h4>
            <p>
              DM Serif Display appears only in editorial sections, the wordmark, and select
              empty-state headlines. Never on product titles, nav, forms, or prices.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h4>No raw white surfaces</h4>
            <p>
              Every surface uses a token: <code>--surface-page</code>, <code>--surface-raised</code>
              , <code>--surface-overlay</code>, <code>--surface-sunken</code>. White survives as a
              text and icon color, on the toggle knob, on the carousel controls, and on controls
              floating over an arbitrary photo.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h4>accent-500 fills, accent-800 writes</h4>
            <p>
              The brand orange measures 2.33:1 on the page ground. It is unambiguous as a fill and
              fails as text on every surface in this palette; accent-800 is the first step that
              still reads as the same orange and passes.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h4>Accessibility outranks the DS</h4>
            <p>
              We take the DS&apos;s button shape and reject its heights: 40/32/48 are all below the
              44px tap-target floor. Where the two disagree, the floor wins.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h4>Account isn&apos;t a tab</h4>
            <p>
              The bottom nav serves repeat journeys. Account is a destination, not a loop — it lives
              top-right as an avatar with an orange notification dot.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h4>Sell is the throne</h4>
            <p>
              The Sell FAB is 48px burnt orange, floats above the nav baseline, and carries no
              label. Visual weight signals the primary action without competing with navigation.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h4>The reference page never lies</h4>
            <p>
              Every specimen on this page imports the component that ships. A stand-in that
              disagrees with the real thing is worse than an absent entry, because a reviewer cannot
              tell which one is real.
            </p>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════
          Footer
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.footerCta}>
        <h2 className={styles.footerTitle}>
          Built for the people
          <br />
          who know their gear.
        </h2>
        <p className={styles.footerDesc}>
          One parchment background, a fixed token scale, and a component layer that this page can be
          trusted to describe.
        </p>
      </section>

      <footer className={styles.footerVersion}>Nessi Design System · /dev/components</footer>
    </div>
  );
}
