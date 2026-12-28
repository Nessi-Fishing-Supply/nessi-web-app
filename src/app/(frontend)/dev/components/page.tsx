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

import { useMemo, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { HiArrowRight, HiCheck, HiInbox, HiPencil, HiPlus, HiTrash, HiX } from 'react-icons/hi';
import Image from 'next/image';
import { isComponentLibraryEnabled } from './library-enabled';

// ── Shared controls ──────────────────────────────────────────────
import Button from '@/components/controls/button';
import Input from '@/components/controls/input';
import Select from '@/components/controls/select';
import Textarea from '@/components/controls/text-area';
import RadioButton from '@/components/controls/radio-button';
import Checkbox from '@/components/controls/checkbox';
import AppLink from '@/components/controls/app-link';
import Toggle from '@/components/controls/toggle';
import ToggleField from '@/components/controls/toggle/toggle-field';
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
import InlineBanner from '@/components/indicators/inline-banner';
import NotificationRow from '@/components/indicators/notification-row';
import SettingsRow from '@/components/indicators/settings-row';
import ErrorState from '@/components/indicators/error-state';
import RatingDisplay from '@/components/indicators/rating-display';
import SellerLine from '@/components/indicators/seller-line';
import Toast from '@/components/indicators/toast';
import { useToast } from '@/components/indicators/toast/context';
import Spinner from '@/components/indicators/spinner';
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
// eslint-disable-next-line no-restricted-imports -- the library shows every drawing
import {
  DoneDoodle,
  FiltersDoodle,
  SavedDoodle,
  SearchDoodle,
  SnappedDoodle,
} from '@/components/media/doodle';
import Stepper from '@/components/layout/stepper';
import Grid from '@/components/layout/grid';
import CollapsibleCard from '@/components/layout/collapsible-card';

// ── Listings ─────────────────────────────────────────────────────
import ListingRow from '@/features/listings/components/listing-row';
import PriceDisplay from '@/features/listings/components/price-display';
import FeeCalculator from '@/features/listings/components/fee-calculator';
import ProductSpecs from '@/features/listings/components/product-specs';
import ConditionBadge from '@/features/listings/components/condition-badge';
import PhotoManager from '@/features/listings/components/photo-manager';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { WizardPhoto } from '@/features/listings/stores/wizard-photo-store';

// ── Messaging ────────────────────────────────────────────────────
import MessageThread from '@/features/messaging/components/message-thread';
import OfferBubble from '@/features/messaging/components/offer-bubble';

// ── Orders ───────────────────────────────────────────────────────
import OrderTimeline from '@/features/orders/components/order-timeline';

// ── Members ──────────────────────────────────────────────────────
import FishingIdentity from '@/features/members/components/account/fishing-identity';
import type { Member } from '@/features/members/types/member';

// ── Watchlist ────────────────────────────────────────────────────
import WatchButton from '@/features/watchlist/components/watch-button';

// ── Dashboard ────────────────────────────────────────────────────
import KpiStatTile from '@/features/dashboard/components/kpi-stat-tile';
import QuickActionCard from '@/features/dashboard/components/quick-action-card';
import Sparkline from '@/features/dashboard/components/sparkline';
import ShopUpgradePrompt from '@/features/dashboard/components/shop-upgrade-prompt';

import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import BrowseShowcase from './browse-showcase';
import FoundationShowcase from './foundation-showcase';
import DoodleShowcase from './doodle-showcase';
import HubShowcase from './hub-showcase';
import ListingCardShowcase from './listing-card-showcase';
import NavigationShowcase from './navigation-showcase';
import SectionsShowcase from './sections-showcase';
import ShopsShowcase from './shops-showcase';
import {
  Card,
  DAY_MS,
  HOUR_MS,
  PHOTO_BOX,
  PHOTO_DARK,
  PHOTO_LIGHT,
  PHOTO_LURE,
  PHOTO_REEL,
  PHOTO_ROD,
  SectionHead,
  Specimen,
  makeListing as makeListingAt,
  useDemoNow,
} from './specimen';
import TokenLibraryShowcase from './token-library-showcase';

import styles from './components.module.scss';

/** The sticky row of in-page links, in page order. */
const NAV_LINKS = [
  { href: '#foundation', label: 'Foundation' },
  { href: '#tokens', label: 'Tokens' },
  { href: '#navigation', label: 'Navigation' },
  { href: '#controls', label: 'Controls' },
  { href: '#forms', label: 'Forms' },
  { href: '#feedback', label: 'Feedback' },
  { href: '#overlays', label: 'Overlays' },
  { href: '#commerce', label: 'Commerce' },
  { href: '#browse', label: 'Browse' },
  { href: '#sections', label: 'Page Sections' },
  { href: '#dashboard', label: 'Dashboard' },
  { href: '#shops', label: 'Shops' },
  { href: '#principles', label: 'Principles' },
];

const LIGHT_GROUND_VARIANTS = ['primary', 'secondary', 'ghost', 'quiet', 'dark', 'danger'] as const;
const OUTLINE_VARIANTS = ['primary', 'secondary', 'ghost', 'dark', 'danger', 'light'] as const;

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
  { type: 'offer_received', title: 'Kyle H. Offered $120' },
  { type: 'offer_accepted', title: 'Your offer was accepted' },
  { type: 'offer_declined', title: 'Your offer was declined' },
  { type: 'offer_expired', title: 'That offer ran out of time' },
  { type: 'item_sold', title: 'Shimano Stradic FL sold' },
  { type: 'order_shipped', title: 'Your Loomis blank is on its way' },
  { type: 'order_delivered', title: 'Delivered — check it over' },
  { type: 'review_received', title: 'Marcus left you a review' },
  { type: 'price_drop', title: 'A saved rod dropped to $320' },
  { type: 'offer_countered', title: 'Tom Countered at $140' },
] as const;

// ═══════════════════════════════════════════════════════════════════
// Fixtures
// ═══════════════════════════════════════════════════════════════════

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

/** The two `<Input>`s that prove the controls still bind to react-hook-form inside a provider. */
function FormDemo() {
  const methods = useForm({ defaultValues: { title: '', price: '' } });

  return (
    <FormProvider {...methods}>
      <form onSubmit={(e) => e.preventDefault()}>
        <div className={styles.formGrid}>
          <div className={styles.formItem}>
            <Input name="title" label="Item Title" placeholder="e.g. Shimano Stradic FL 2500…" />
          </div>
          <div className={styles.formItem}>
            <Input name="price" label="Asking Price" placeholder="$0.00" />
          </div>
        </div>
      </form>
    </FormProvider>
  );
}

/** The toast stack can only be seen live — a static toast cannot show its clock running. */
function ToastTrigger() {
  const { showToast } = useToast();

  return (
    <div className={styles.buttonRow}>
      <Button
        variant="secondary"
        outline
        onClick={() =>
          showToast({
            type: 'success',
            message: 'Listing Published',
            description: 'Your Shimano Stradic is live on Nessi.',
            duration: 6000,
          })
        }
      >
        Fire a Toast
      </Button>
      <Button
        variant="secondary"
        outline
        onClick={() =>
          showToast({
            type: 'success',
            message: 'Added to Cart',
            description: 'Shimano Stradic FL 2500',
            action: { label: 'View Cart', href: '#feedback' },
          })
        }
      >
        Fire One with an Action
      </Button>
      <Button
        variant="secondary"
        outline
        onClick={() =>
          showToast({
            type: 'error',
            message: 'Payment Failed',
            description: 'Your card was declined. Nothing was charged.',
          })
        }
      >
        Fire an Error
      </Button>
    </div>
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

  // Dates the fixtures are told about, measured from now so "2h ago" and "Expires in 4h" are true
  // on the day the page is opened. (A fixed date until the page has mounted: see `useDemoNow`.)
  const now = useDemoNow();
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs);
  const DEMO_NOW = now;
  const DEMO_20S_AGO = at(-20_000);
  const DEMO_30M_AGO = at(-HOUR_MS / 2);
  const DEMO_1H_AGO = at(-HOUR_MS);
  const DEMO_2H_AGO = at(-2 * HOUR_MS);
  const DEMO_3D_AGO = at(-3 * DAY_MS);
  const DEMO_40D_AGO = at(-40 * DAY_MS);
  const DEMO_TOMORROW = at(DAY_MS);
  const DEMO_4H_OUT = at(4 * HOUR_MS);
  const makeListing = (overrides: Partial<ListingWithPhotos> = {}) => makeListingAt(overrides, now);

  const tabItems: TabItem[] = useMemo(
    () => [{ label: 'Details' }, { label: 'Specs' }, { label: 'Shipping' }, { label: 'Seller' }],
    [],
  );

  // Both values are inlined at build time, so the reads have to be spelled out here.
  if (!isComponentLibraryEnabled(process.env.NODE_ENV, process.env.NEXT_PUBLIC_COMPONENT_LIBRARY)) {
    return (
      <div className={styles.guard}>
        <h1>Not Available</h1>
        <p>The component showcase only runs in development.</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {/* ════════════════════════════════════════════════════════════
          Sticky page nav
          ════════════════════════════════════════════════════════════ */}
      <nav className={styles.topNav} aria-label="Design System Sections">
        <div className={styles.navBrand}>
          <span className={styles.navLogo}>Nessi</span>
          <span className={styles.navTitle}>Design System</span>
        </div>
        <div className={styles.navLinks}>
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </div>
      </nav>

      {/* ════════════════════════════════════════════════════════════
          Hero
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.hero} aria-label="About This Page">
        <div className={styles.heroContent}>
          <div className={styles.heroLabel}>Nessi · Design System</div>
          <h1 className={styles.heroTitle}>
            Built for the <em>water&apos;s edge.</em>
          </h1>
          <p className={styles.heroDesc}>
            The library Nessi is built from: one set of tokens and the real components. Every
            specimen below imports the component that ships, fed with made-up data. The few that
            cannot be shown here say so, and why.
          </p>
        </div>
        <div className={styles.heroMeta}>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Type</div>
            <div className={styles.heroMetaValue}>Mobile-first</div>
          </div>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Palette</div>
            <div className={styles.heroMetaValue}>Paper and Oat / Forest / Burnt Orange</div>
          </div>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Fonts</div>
            <div className={styles.heroMetaValue}>DM Sans + DM Serif Display</div>
          </div>
          <div className={styles.heroMetaItem}>
            <div className={styles.heroMetaLabel}>Contrast Floor</div>
            <div className={styles.heroMetaValue}>4.5:1 on every surface</div>
          </div>
        </div>
      </section>

      {/* 01 — Foundation: color, type, spacing, shape, depth, page widths. */}
      <FoundationShowcase />

      {/* ════════════════════════════════════════════════════════════
          02 — Tokens: every custom property on :root, read live
          ════════════════════════════════════════════════════════════ */}
      <section id="tokens" className={styles.section} aria-labelledby="tokens-title">
        <SectionHead number="02" group="Tokens" title="Token Library" id="tokens-title">
          One master file, <code>src/styles/tokens.scss</code>, in three tiers: the ramps (tier 1),
          the roles a component reads (tier 2), and the sizes several components share (tier 3).
          This list is not typed out: it is every token the stylesheet declares, with the value it
          has right now, so a token added or repointed today is already here. Components read tiers
          2 and 3 through <code>@use &apos;@/styles/ds&apos;</code> and never write a literal.
        </SectionHead>
        <TokenLibraryShowcase />
      </section>

      {/* ════════════════════════════════════════════════════════════
          03 — Navigation. Rendered from the shipped shell components,
          not illustrated: TopBar, PrimaryNav, BottomTabBar and SellFab
          are the same modules AppShell mounts. See navigation-showcase.tsx.
          ════════════════════════════════════════════════════════════ */}
      <section id="navigation" className={styles.section} aria-labelledby="navigation-title">
        <SectionHead number="03" group="Navigation" title="Navigation" id="navigation-title">
          Two bars, both the real ones. The top bar is forest green: logo, search, cart and account,
          with the page links and the Sell button joining it from 1024px. The bottom bar is the
          floating pill a phone and a tablet get instead of those links: Home, Browse, Sell,
          Messages, Saved. Account is always top right, never in the bottom row. This page sits
          inside the live shell too, so each preview is held in a frame.
        </SectionHead>

        <NavigationShowcase />
        <HubShowcase />
      </section>

      {/* ════════════════════════════════════════════════════════════
          04 — Controls
          ════════════════════════════════════════════════════════════ */}
      <section id="controls" className={styles.section} aria-labelledby="controls-title">
        <SectionHead number="04" group="Controls" title="Controls" id="controls-title">
          The DS&apos;s button shape with our heights. We take the 999px pill, the border rules, the
          weight and the transition; we keep 44px as the floor, because the DS&apos;s 40/32/48 are
          all below the tap-target minimum and accessibility outranks the design system.
        </SectionHead>

        <Card label="Button">
          <Specimen
            label="The Variants for a Light Ground, at md"
            note="Every variant is a pill at the same 44px height. Primary is the one action a screen is asking for; secondary is the orange accent; ghost and quiet are the low-key ones; danger deletes."
          >
            <div className={styles.buttonRow}>
              {LIGHT_GROUND_VARIANTS.map((variant) => (
                <Button key={variant} variant={variant}>
                  {variant}
                </Button>
              ))}
            </div>
          </Specimen>

          <Specimen
            label="The Variants for a Green or Dark Ground"
            note="`light` and `inverse` are made for the forest band, a photo or a dark panel, where the others would disappear. Shown on that ground: on a white card they are white on white."
          >
            <div className={`${styles.groundForest} ${styles.buttonRow}`}>
              <Button variant="light">light</Button>
              <Button variant="inverse">inverse</Button>
              <Button iconOnly variant="light" ariaLabel="Save for Later">
                <HiCheck />
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="Three Sizes"
            note="sm holds a 44px tap target below the md breakpoint, then drops to 36px for a fine pointer. Resize to see it."
          >
            <div className={styles.buttonRow}>
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>
          </Specimen>

          <Specimen
            label="Outline Modifier"
            note="The same variants as an outline, for the second action beside a filled one. The outlined `light` is the plain neutral one the app uses for Cancel in a dialog; it belongs on a light ground, not the green."
          >
            <div className={styles.buttonRow}>
              {OUTLINE_VARIANTS.map((variant) => (
                <Button key={variant} variant={variant} outline>
                  {variant}
                </Button>
              ))}
            </div>
          </Specimen>

          <Specimen
            label="With an Icon"
            note="iconPosition defaults to right; the icon sits inside the pill, not beside it."
          >
            <div className={styles.buttonRow}>
              <Button icon={<HiArrowRight />}>Continue</Button>
              <Button variant="secondary" icon={<HiPlus />} iconPosition="left">
                Add a Photo
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="Icon-Only — Sizes"
            note="An icon-only button is never smaller than 44 by 44, at any size, and always carries a spoken name for screen readers."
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

          <Specimen label="Icon-Only — Variants">
            <div className={styles.buttonRow}>
              <Button iconOnly variant="primary" ariaLabel="Add a Listing">
                <HiPlus />
              </Button>
              <Button iconOnly variant="secondary" ariaLabel="Edit This Listing">
                <HiPencil />
              </Button>
              <Button iconOnly variant="ghost" ariaLabel="Mark as Read">
                <HiCheck />
              </Button>
              <Button iconOnly variant="dark" ariaLabel="Dismiss">
                <HiX />
              </Button>
              <Button iconOnly variant="quiet" ariaLabel="Close">
                <HiX />
              </Button>
              <Button iconOnly variant="danger" ariaLabel="Delete This Listing">
                <HiTrash />
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="Icon-Only, Outlined"
            note="An outlined orange button writes in the darker orange, because the brand orange is too pale to read as text or as a thin line."
          >
            <div className={styles.buttonRow}>
              <Button iconOnly outline variant="secondary" ariaLabel="Edit">
                <HiPencil />
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="Disabled and Loading"
            note="A disabled button dims and takes no press. A loading one keeps its label and its full color, shows a spinner, and ignores presses until it is done."
          >
            <div className={styles.buttonRow}>
              <Button disabled>Disabled</Button>
              <Button loading>Saving</Button>
              <Button iconOnly disabled ariaLabel="Delete This Listing">
                <HiTrash />
              </Button>
              <Button iconOnly loading ariaLabel="Deleting This Listing">
                <HiTrash />
              </Button>
            </div>
          </Specimen>

          <Specimen
            label="A Button That Is a Link"
            note="Give a Button an href and it is a real link that looks and focuses like the button. Disabled, it dims exactly like a disabled button and cannot be opened."
          >
            <div className={styles.buttonRow}>
              <Button href="#controls">Button as a Link</Button>
              <Button href="#controls" variant="secondary" outline>
                Outline Link
              </Button>
              <Button href="#controls" disabled>
                Disabled Link
              </Button>
              <Button disabled>Disabled Button</Button>
            </div>
          </Specimen>

          <Specimen label="Full Width">
            <div className={styles.narrow}>
              <Button fullWidth>List This Item</Button>
            </div>
          </Specimen>
        </Card>

        <Card label="AppLink">
          <Specimen
            label="Five Variants — Default, Underlined, Disabled"
            note="The focus ring is per-variant, so tab through the row rather than only looking at it."
          >
            <div className={styles.stack}>
              <div className={styles.componentRow}>
                <AppLink href="/">Browse All Gear</AppLink>
                <AppLink href="/" underline>
                  Browse All Gear
                </AppLink>
                <AppLink href="/" disabled>
                  Browse All Gear
                </AppLink>
              </div>
              <div className={styles.componentRow}>
                <AppLink href="/" variant="secondary">
                  Open Your Shop
                </AppLink>
                <AppLink href="/" variant="secondary" underline>
                  Open Your Shop
                </AppLink>
                <AppLink href="/" variant="secondary" disabled>
                  Open Your Shop
                </AppLink>
              </div>
              <div className={styles.componentRow}>
                <AppLink href="/" variant="muted">
                  Skip for Now
                </AppLink>
                <AppLink href="/" variant="muted" underline>
                  Skip for Now
                </AppLink>
                <AppLink href="/" variant="muted" disabled>
                  Skip for Now
                </AppLink>
              </div>
              <div className={styles.componentRow}>
                <AppLink href="/" variant="destructive">
                  Remove This Listing
                </AppLink>
                <AppLink href="/" variant="destructive" underline>
                  Remove This Listing
                </AppLink>
                <AppLink href="/" variant="destructive" disabled>
                  Remove This Listing
                </AppLink>
              </div>
            </div>
          </Specimen>

          <Specimen
            label="Inline, in Prose"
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

          <Specimen label="Size, Icon and Full Width">
            <div className={styles.stack}>
              <div className={styles.componentRow}>
                <AppLink href="/" size="sm">
                  Small Link
                </AppLink>
                <AppLink href="/" icon={<HiArrowRight />} iconPosition="right">
                  See the Whole Shop
                </AppLink>
              </div>
              <div className={styles.narrow}>
                <AppLink href="/" fullWidth center>
                  Start Selling
                </AppLink>
              </div>
            </div>
          </Specimen>
        </Card>

        <Card label="Avatar and QuantityStepper">
          <Specimen
            label="Avatar: Every Size, a Member and a Shop"
            note="Both are circles. A shop wears an orange ring, so the two never read as the same kind of seller, and the ring grows with the mark at profile size. Initials stand in until there is a photo."
          >
            <div className={styles.componentRow}>
              <Avatar name="R" size="xs" />
              <Avatar name="Caleb" size="sm" />
              <Avatar name="Dan M" size="md" />
              <Avatar name="Kyle H" size="lg" />
              <Avatar name="Rae Lee" size="xl" />
              <Avatar name="Rae Lee" size="2xl" />
              <Avatar name="Rae Lee" size="3xl" />
            </div>
            <div className={`${styles.componentRow} ${styles.rowGap}`}>
              <Avatar name="Tight Lines" size="sm" isShop />
              <Avatar name="Tight Lines" size="md" isShop />
              <Avatar name="Tight Lines" size="lg" isShop />
              <Avatar name="Tight Lines" size="xl" isShop />
            </div>
          </Specimen>

          <Specimen
            label="QuantityStepper"
            note="Minus and plus are 44px targets; the number between them is announced as it changes."
          >
            <QuantityStepper value={qtyValue} onChange={setQtyValue} min={1} max={10} />
          </Specimen>
        </Card>

        <Card label="Toggle and ToggleField">
          <Specimen
            label="Toggle: The Bare Switch"
            note="On its own the switch has no visible label, so it is only for a row that already names it. Everywhere else, use ToggleField below."
          >
            <div className={styles.toggleRow}>
              <div className={styles.toggleItem}>
                <Toggle
                  id="toggle-offers"
                  checked={toggleOffers}
                  onChange={setToggleOffers}
                  ariaLabel="Accept Offers"
                />
                <span>Accept Offers</span>
              </div>
              <div className={styles.toggleItem}>
                <Toggle
                  id="toggle-off"
                  checked={false}
                  onChange={() => {}}
                  disabled
                  ariaLabel="Disabled Toggle"
                />
                <span>Disabled</span>
              </div>
            </div>
          </Specimen>

          <Specimen
            label="ToggleField: One Setting That Is On or Off"
            note="The label and one line of help on the left, the switch on the right; a tap anywhere on the text flips it. In use for free shipping and local pickup in the sell flow, email notifications in settings, and the shop directory's filters."
          >
            <div className={`${styles.formWidth} ${styles.stack}`}>
              <ToggleField
                id="toggle-field-free-shipping"
                label="Offer Free Shipping"
                helperText="You cover the postage, and your listing is marked “Free Shipping”."
                checked={toggleOffers}
                onChange={setToggleOffers}
              />
              <ToggleField
                id="toggle-field-disabled"
                label="Order Updates"
                helperText="Always on: we have to be able to tell you about your orders."
                checked
                onChange={() => {}}
                disabled
              />
            </div>
          </Specimen>

          <Specimen
            label="ToggleField Opening a Panel"
            note="How the sell flow uses it: switching it on reveals the fields that setting needs, directly under the switch, and switching it off takes them away again. Try it."
          >
            <div className={`${styles.formWidth} ${styles.stack}`}>
              <ToggleField
                id="toggle-field-pickup"
                label="Also Offer Local Pickup"
                helperText="Buyers nearby can collect it instead and pay nothing for shipping."
                checked={togglePickup}
                onChange={setTogglePickup}
              />
              {togglePickup ? (
                <Input
                  name="pickup-zip"
                  label="Pickup ZIP Code"
                  inputMode="numeric"
                  placeholder="37203"
                  helperText="Where a buyer would collect it."
                />
              ) : null}
            </div>
          </Specimen>
        </Card>

        <Card label="Tabs">
          <div className={styles.tabsDemo}>
            <Tabs
              items={tabItems}
              activeIndex={activeTab}
              onChange={setActiveTab}
              ariaLabel="Listing Sections"
            />
          </div>
        </Card>

        <Card label="PillSelector">
          <Specimen label="Multi-Select Chips" note="Selection is a real toggle — click two.">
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
            label="Full Anatomy — Counter, Bar, Load More"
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
            note="The page's own loading rows (here one skeleton line) sit above the counter while the next page arrives. The button goes aria-busy and keeps its label rather than swapping to a spinner."
          >
            <Pagination
              total={284}
              loaded={24}
              hasMore
              isLoading
              autoLoad={false}
              onLoadMore={() => {}}
              renderLoading={() => <SkeletonText width="100%" />}
            />
          </Specimen>
          <Specimen label="Button Only, No Counter — The Notifications Case">
            <Pagination hasMore isLoading={false} autoLoad={false} onLoadMore={() => {}} />
          </Specimen>
          <Specimen label="End of Results">
            <Pagination
              hasMore={false}
              isLoading={false}
              autoLoad={false}
              onLoadMore={() => {}}
              endMessage="You've seen everything"
            />
          </Specimen>
          <Specimen label="Upward — Controls Above the Content">
            <Pagination
              direction="up"
              loadMoreLabel="Load Older Messages"
              hasMore
              isLoading={false}
              autoLoad={false}
              onLoadMore={() => {}}
            />
          </Specimen>
        </Card>
      </section>

      {/* ════════════════════════════════════════════════════════════
          05 — Form controls
          ════════════════════════════════════════════════════════════ */}
      <section id="forms" className={styles.section} aria-labelledby="forms-title">
        <SectionHead number="05" group="Forms" title="Form Controls" id="forms-title">
          Five controls, each in every state: resting, filled, error, disabled. They share one
          corner (<code>--radius-control</code>), one field edge and one focus ring. Focus shows for
          the keyboard only, so tab through a row to see it.
        </SectionHead>

        <Card label="Input">
          <div className={styles.controlMatrix}>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Resting</div>
              <Input name="demo-title" label="Item Title" placeholder="Shimano Stradic FL 2500" />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Filled</div>
              <Input
                name="demo-title-filled"
                label="Item Title"
                defaultValue="Shimano Stradic FL 2500"
                helperText="Brand, model, and size read best in that order."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Error</div>
              <Input
                name="demo-title-error"
                label="Item Title"
                isRequired
                error="Give this a title buyers can search for."
              />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Disabled</div>
              <Input name="demo-title-disabled" label="Item Title" defaultValue="Locked" disabled />
            </div>
          </div>
          <Specimen
            label="Password, with Strength"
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
                  { value: 'ship', label: 'Ship It' },
                  { value: 'pickup', label: 'Local Pickup' },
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
                  { value: 'ship', label: 'Ship It' },
                  { value: 'pickup', label: 'Local Pickup' },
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
                  { value: 'ship', label: 'Ship It' },
                  { value: 'pickup', label: 'Local Pickup' },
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
                  { value: 'ship', label: 'Ship It' },
                  { value: 'pickup', label: 'Local Pickup' },
                ]}
              />
            </div>
          </div>
        </Card>

        <Card label="Checkbox">
          <div className={styles.controlMatrix}>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Resting</div>
              <Checkbox name="demo-offers" label="Accept Offers on This Listing" />
            </div>
            <div className={styles.controlCell}>
              <div className={styles.controlCellLabel}>Checked</div>
              <Checkbox
                name="demo-offers-checked"
                label="Accept Offers on This Listing"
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
              <Checkbox name="demo-offers-disabled" label="Accept Offers" defaultChecked disabled />
            </div>
          </div>
          <Specimen
            label="At Phone Width"
            note="The 22px box inside a 44px row only reads as deliberate at 390px — the tap-target floor is a mobile fix, not a desktop one."
          >
            <div className={styles.narrow}>
              <Checkbox name="demo-offers-narrow" label="Accept Offers on This Listing" />
            </div>
          </Specimen>
        </Card>

        <Card label="Inside a FormProvider">
          <Specimen
            label="react-hook-form Binding"
            note="The same Input, registered against a form context instead of holding its own state. Both ways of using it are supported."
          >
            <FormDemo />
          </Specimen>
        </Card>

        <Card label="PhotoManager">
          <Specimen
            label="Three Photos, Reorderable"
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
            label="Account Section"
            note="A live component: every control writes straight through to the member row, so on this page the save will fail. It is here for its composition — CollapsibleCard wrapping two PillSelectors, a select and an InlineEdit."
          >
            <FishingIdentity member={DEMO_MEMBER} userId="member-1" />
          </Specimen>
        </Card>
      </section>

      {/* ════════════════════════════════════════════════════════════
          06 — Feedback and indicators
          ════════════════════════════════════════════════════════════ */}
      <section id="feedback" className={styles.section} aria-labelledby="feedback-title">
        <SectionHead
          number="06"
          group="Feedback"
          title="Feedback and Indicators"
          id="feedback-title"
        >
          Everything that tells a member what just happened, or what is about to: toasts, banners,
          errors, empty states, loading, and the small marks (chips, ratings, dates) that sit beside
          a name or a price.
        </SectionHead>

        <Card label="Toast">
          <Specimen
            label="The Three Variants, Static"
            note="A toast is a dark, solid card with a colored mark: the opposite of a banner, which is a pale tint that stays in the page. Shown here in the page; in the app they float (top of a phone, bottom right of a desktop)."
          >
            <div className={styles.toastStack}>
              <Toast
                visible
                type="success"
                message="Listing Published"
                description="Your Shimano Stradic is live on Nessi."
                onDismiss={() => {}}
              />
              <Toast
                visible
                type="info"
                message="Offer Sent"
                description="The seller has 48 hours to reply."
              />
              <Toast
                visible
                type="error"
                message="Payment Failed"
                description="Your card was declined. Try another."
                onDismiss={() => {}}
              />
            </div>
          </Specimen>

          <Specimen
            label="With and Without a Dismiss Control, and with a Subtitle"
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
                message="Photos Uploaded"
                description="Four photos are attached to this listing."
                subtitle="The first one is the cover."
                onDismiss={() => {}}
              />
            </div>
          </Specimen>

          <Specimen
            label="With an Action"
            note="One link, for the next step: Added to Cart offers View Cart. A toast with an action stays up longer, and the action is always something the page also offers permanently (here, the cart icon in the top bar)."
          >
            <div className={styles.toastStack}>
              <Toast
                visible
                type="success"
                message="Added to Cart"
                description="Shimano Stradic FL 2500"
                action={{ label: 'View Cart', href: '#feedback' }}
                onDismiss={() => {}}
              />
            </div>
          </Specimen>

          <Specimen
            label="The Live Stack"
            note="Press one twice: two toasts stack, each on its own clock, and a third press retires the oldest. They slide in and fade out; with Reduce Motion on they simply appear. This is the only way to see the stack and the motion: a still toast cannot show them."
          >
            <ToastTrigger />
          </Specimen>
        </Card>

        <Card label="InlineBanner">
          <Specimen
            label="Four Variants, with a Description"
            note="The one alert that sits in the page: a pale tint, a hairline of the same hue, dark ink, on the card corner. Success, information, warning, error. Information is the brand green: the token file gives the info color the same ramp as the brand."
          >
            <div className={styles.bannerStack}>
              <InlineBanner
                variant="success"
                title="Identity Verified"
                description="You can list gear and take payments on Nessi now."
                announce="none"
              />
              <InlineBanner
                variant="info"
                title="Price Drop"
                description="Was $160, now $140 — the seller lowered it this morning."
                announce="none"
              />
              <InlineBanner
                variant="warning"
                title="Finish Setting Up Your Profile"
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
            label="With an Action"
            note="The action is an outlined pill in the banner's own ink, 44px tall, with its own focus ring."
          >
            <div className={styles.bannerStack}>
              <InlineBanner
                variant="warning"
                title="Finish Setting Up Your Profile"
                description="Add your fishing identity so buyers know who they're dealing with."
                action={{ label: 'Continue Setup', onClick: () => {} }}
                announce="none"
              />
              <InlineBanner
                variant="error"
                title="Payment could not be processed"
                description="Your card was declined. Nothing was charged."
                action={{ label: 'Try Again', onClick: () => {} }}
                announce="none"
              />
            </div>
          </Specimen>

          <Specimen label="Title Only — The Compact Form">
            <div className={styles.bannerStack}>
              <InlineBanner variant="info" title="This Conversation Is Archived" announce="none" />
              <InlineBanner variant="success" title="Saved" announce="none" />
            </div>
          </Specimen>

          <Specimen
            label="At 360px"
            note="When the action no longer fits beside the words it drops to its own line, right-aligned, instead of squeezing them."
          >
            <div className={styles.narrow}>
              <InlineBanner
                variant="warning"
                title="Finish Setting Up Your Profile"
                description="Add your fishing identity so buyers know who they're dealing with."
                action={{ label: 'Continue Setup', onClick: () => {} }}
                announce="none"
              />
            </div>
          </Specimen>

          <Specimen
            label="Global Onboarding Strip"
            note="The strip under the top bar that asks a new member to finish their profile is this banner, title and action only. The strip itself only renders for a signed-in member with setup left to do, so it cannot be shown here."
          >
            <InlineBanner
              variant="warning"
              title="Finish Setting Up Your Profile"
              action={{ label: 'Continue Setup', onClick: () => {} }}
              announce="none"
            />
          </Specimen>
        </Card>

        <Card label="ErrorState">
          <Specimen
            label="Inline"
            note="For non-field errors. A validation message under a text field is Input's own error prop, which wires aria-describedby and aria-invalid for you."
          >
            <ErrorState variant="inline" message="Couldn’t load this listing" />
          </Specimen>

          <Specimen
            label="Banner"
            note="This is the error InlineBanner above, on purpose: one alert, not two that drift apart."
          >
            <div className={styles.narrow}>
              <ErrorState
                variant="banner"
                message="Couldn’t load your activity"
                description="Check your connection and try again."
                action={{ label: 'Try Again', onClick: () => {} }}
              />
            </div>
          </Specimen>

          <Specimen
            label="404, Default Headline"
            note="A whole-page state: on its own route the headline is the page's one headline. Here it is told to be a lower-level heading, because this page already has one."
          >
            <ErrorState
              variant="404"
              headlineAs="h3"
              message="There's no shop at this address. It may have been renamed, or the owner has closed it."
              description="Have a look at what else is for sale in the meantime."
              action={{ label: 'Browse Listings', href: '/' }}
            />
          </Specimen>

          <Specimen
            label="404, Overridden Headline and Doodle"
            note="What both error boundaries render. Beside the one above it shows the two CTA forms: a Link you can open in a new tab, and a Button that acts. They look identical and are not."
          >
            <ErrorState
              variant="404"
              headlineAs="h3"
              icon={<SnappedDoodle />}
              headline="Something snapped."
              message="This page didn't load, and that's on our end rather than yours."
              description="Try it again — if it keeps happening, give it a few minutes."
              action={{ label: 'Try Again', onClick: () => {} }}
            />
          </Specimen>
        </Card>

        <Card label="EmptyState">
          <Specimen label="Full Anatomy — Doodle, Message, Description, Link CTA">
            <EmptyState
              icon={<SearchDoodle />}
              message='Nothing Turned Up for "okuma"'
              description={'Try a broader term — "reel" finds more than a model number.'}
              ctaLabel="Browse All Listings"
              ctaHref="/"
            />
          </Specimen>
          <Specimen
            label="Acting CTA"
            note="Visually identical to the one above and semantically different: this is a Button, that was a Link. Pass the doodle bare: the component sizes it and sets its line weight."
          >
            <EmptyState
              icon={<FiltersDoodle />}
              message="No listings match these filters"
              description="Widening the price range usually turns something up."
              ctaLabel="Clear All Filters"
              onCtaClick={() => {}}
            />
          </Specimen>
          <Specimen label="Bare — No CTA">
            <EmptyState
              icon={<DoneDoodle />}
              message="All Caught Up"
              description="New activity on your listings, offers and orders will show up here."
            />
          </Specimen>
          <Specimen
            label="Compact"
            note="The smaller density, for an empty panel inside a dashboard page where the full-size one would shout."
          >
            <EmptyState
              compact
              icon={<SavedDoodle />}
              message="Nothing Saved Yet"
              description="Tap the heart on a listing and it is kept here."
              ctaLabel="Browse Gear"
              ctaHref="#feedback"
            />
          </Specimen>
        </Card>

        <Card label="Doodles">
          <Specimen
            label="Every Drawing, by Import Name"
            note="The illustration of an empty, finished, missing or failed state, in the same hand as the category drawings. One drawing per meaning; import each by name so a page ships only the ones it shows."
          >
            <DoodleShowcase />
          </Specimen>
        </Card>

        <Card label="Spinner">
          <Specimen
            label="Three Sizes"
            note="For a wait with no shape to hold (a button that is working, a panel that is checking something). A page or a list that is loading uses a Skeleton instead, so nothing jumps when the content arrives."
          >
            <div className={styles.componentRow}>
              <Spinner size="sm" label="Loading" />
              <Spinner size="md" label="Loading" />
              <Spinner size="lg" label="Loading" />
            </div>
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
                  <SkeletonCircle size="touch" />
                  <div className={styles.skeletonLines}>
                    <SkeletonText width="70%" size="lg" />
                    <SkeletonText width="45%" size="sm" />
                  </div>
                </div>
                <Skeleton height="thumb-2xl" radius="md" />
                <div className={styles.componentRow}>
                  <Skeleton height="spacing-700" width="thumb-xl" radius="pill" />
                  <Skeleton height="spacing-700" width="spacing-1000" radius="pill" />
                </div>
              </div>
            </SkeletonGroup>
          </Specimen>
        </Card>

        <Card label="Pill and ConditionBadge">
          <Specimen
            label={`Pill: All ${PILL_COLORS.length} Colors`}
            note="The flat chip: a status, a tag, a count. Uppercase, one line, never a control."
          >
            <div className={styles.pillRow}>
              {PILL_COLORS.map((color) => (
                <Pill key={color} color={color}>
                  {color}
                </Pill>
              ))}
            </div>
          </Specimen>

          <Specimen
            label="ConditionBadge — All Six Tiers"
            note="Six hues, each a pale tint with dark ink of the same hue. The DS ships four; six were kept because condition is the most-scanned attribute on a used-gear listing, and every tier's ink clears 4.5:1 against its own tint. Click one for the tier description."
          >
            <div className={styles.stack}>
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
            </div>
          </Specimen>
        </Card>

        <Card label="RatingDisplay">
          <Specimen
            label="Averages, Counts and the Empty State"
            note="Fed by buyer reviews: one per completed order. It sits on a member's profile, the seller strip of a listing and the reviews block. The last row is a seller with no reviews yet."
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
            label="Member, Shop, Truncation, and Nothing"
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
            label="Six Formats"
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

        <Card label="NotificationRow">
          <Specimen
            label="Unread and Read"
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
            label="All Eleven Types"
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
            label="Long Content, No Body, and the Clock's Ladder"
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
          <Specimen label="SettingsRow — Three Types">
            <SettingsRow
              label="Push Notifications"
              type="toggle"
              checked={settingsToggle}
              onChange={setSettingsToggle}
            />
            <SettingsRow label="Account Settings" type="nav" onClick={() => {}} />
            <SettingsRow label="Member Since" type="display" value="March 2024" />
          </Specimen>

          <Specimen label="PageHeader">
            <PageHeader title="Listing Details" onBack={() => {}} titleAs="p" as="div" />
          </Specimen>

          <Specimen label="ProgressBar">
            <ProgressBar value={3} max={5} label="Listing Progress" showPercentage />
          </Specimen>

          <Specimen
            label="Stepper — Labeled, Mid-Flow"
            note="Labels are absent below md and appear at md by design. The visual circle is 28px (32px at md) and its hit area is 44px, so the buttons measure larger than they look."
          >
            <Stepper
              ariaLabel="Listing Progress"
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
            label="Stepper — With a Skipped Step"
            note="Step 5 sits behind the current step and still reads as skipped: a dashed ring, not a filled circle."
          >
            <Stepper
              ariaLabel="Listing Progress"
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
            label="Stepper — Clickable (Edit Wizard)"
            note="Every non-current circle becomes a 44x44 button; tab through it for the focus ring."
          >
            <div className={styles.groundOverlay}>
              <Stepper
                ariaLabel="Listing Progress"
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

          <Specimen label="Stepper — Unlabeled (Onboarding)">
            <Stepper ariaLabel="Onboarding Progress" current={2} steps={[{}, {}, {}, {}]} />
          </Specimen>

          <Specimen label="Divider — Plain, Labeled, Vertical">
            <div className={styles.formWidth}>
              <p className={styles.specimenNote}>Everything above the rule.</p>
              <Divider />
              <p className={styles.specimenNote}>Everything below it.</p>
              <Divider label="Or Continue With" />
              <Divider label="Shipping and Returns" />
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
            label="Card Variant"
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
            label="Flat Variant, Stacked"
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
            label='preset="listings" — The DS Browse Grid'
            note="Two up on a phone, three from 768px, four from 1024px, with an 8px gutter at every width. This is what search, category, shop, member and Saved render; ListingGrid is this preset. Home uses the wider `listings-wide`, which adds a fifth column from 1536px."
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
            label="By Column Count"
            note="One column below 768px, then the number asked for. For forms: the registration form puts first and last name side by side with it."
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
          07 — Overlays
          ════════════════════════════════════════════════════════════ */}
      <section id="overlays" className={styles.section} aria-labelledby="overlays-title">
        <SectionHead number="07" group="Overlays" title="Overlays" id="overlays-title">
          Every overlay portals into <code>#modal-root</code> and renders nothing until it opens, so
          each one has a trigger rather than an always-on specimen — and the trigger doubles as the
          focus-restoration target worth checking. The choice between a centered modal and a bottom
          sheet is a product decision, not a skin: on a phone they are different interactions.
        </SectionHead>

        <Card label="Modal">
          <div className={styles.buttonRow}>
            <Button variant="secondary" outline onClick={open('modal-titled')}>
              Titled (Default)
            </Button>
            <Button variant="secondary" outline onClick={open('modal-untitled')}>
              Untitled — Existing Call Sites
            </Button>
            <Button variant="secondary" outline onClick={open('modal-alert')}>
              Destructive Confirm
            </Button>
            <Button variant="secondary" outline onClick={open('modal-long')}>
              Long Content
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
              Default Confirm
            </Button>
            <Button variant="danger" outline onClick={open('confirm-destructive')}>
              Destructive Confirm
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
              Content Only
            </Button>
            <Button variant="secondary" outline onClick={open('sheet-cta')}>
              With a CTA
            </Button>
            <Button variant="secondary" outline onClick={open('sheet-long')}>
              Long Content
            </Button>
          </div>
          <p className={styles.specimenNote}>
            A 36x4px handle, a 17px semibold title, 24px top corners, and a Close button at its 44px
            tap target. The CTA sheet is the one that proves the fix: its footer button must render
            as the shared Button&apos;s 999px primary pill at the lg height. If it ever comes back
            as a 10px rectangle, the hand-roll has returned. Closed, the sheet stays in the DOM,
            inert and hidden — children keep their form state and Tab never reaches inside. At md it
            centers at --width-modal instead of going edge to edge, and the slide-up is canceled
            outright, not run fast, under prefers-reduced-motion.
          </p>
        </Card>

        <Card label="SlidePanel">
          <div className={styles.buttonRow}>
            <Button variant="secondary" outline onClick={open('panel')}>
              Open the Side Panel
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
              Four Photos
            </Button>
            <Button variant="secondary" outline onClick={open('viewer-single')}>
              One Photo
            </Button>
            <Button variant="secondary" outline onClick={open('viewer-mid')}>
              Open on Photo 3
            </Button>
            <Button variant="secondary" outline onClick={open('viewer-captions')}>
              With Captions
            </Button>
          </div>
          <p className={styles.specimenNote}>
            Single versus many is the axis the two old lightboxes disagreed on, so both are here:
            the one-photo viewer suppresses the counter and the arrows, so nothing ever reads
            &quot;1 / 1&quot;. The four-photo one loops, pages on the arrow keys, and announces its
            counter politely. Tab order inside is Close → Previous → Next, trapped. It paints a
            near-black full-bleed scrim at --z-1050 and covers this page while open — that is
            correct, it is a full-screen takeover, and its white glyphs sit on that scrim rather
            than on the page ground.
          </p>
        </Card>

        {mounted && (
          <>
            <Modal isOpen={overlay === 'modal-titled'} onClose={close} title="Report This Listing">
              <p className={styles.dialogBody}>
                Tell us what&apos;s wrong with it. Reports are private — the seller is not told who
                sent one.
              </p>
              <div className={styles.dialogActions}>
                <Button variant="secondary" outline onClick={close}>
                  Cancel
                </Button>
                <Button onClick={close}>Send Report</Button>
              </div>
            </Modal>

            <Modal
              isOpen={overlay === 'modal-untitled'}
              onClose={close}
              ariaLabelledBy="demo-untitled-heading"
            >
              <h2 id="demo-untitled-heading" className={styles.dialogHeading}>
                A Caller-Supplied Heading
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
                  Keep It
                </Button>
                <Button variant="danger" onClick={close}>
                  Delete It
                </Button>
              </div>
            </Modal>

            <Modal isOpen={overlay === 'modal-long'} onClose={close} title="Shipping and Returns">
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
              <Button onClick={close}>Got It</Button>
            </Modal>

            <ConfirmationDialog
              isOpen={overlay === 'confirm-default'}
              onClose={close}
              onConfirm={close}
              title="Publish this listing?"
              message="It goes live straight away and shows up in browse within a minute or two."
              confirmLabel="Publish It"
            />

            <ConfirmationDialog
              isOpen={overlay === 'confirm-destructive'}
              onClose={close}
              onConfirm={close}
              title="Delete this draft?"
              message="The photos go with it. There is no undo."
              confirmLabel="Delete It"
              cancelLabel="Keep It"
              variant="destructive"
            />

            <BottomSheet title="Sort By" isOpen={overlay === 'sheet-plain'} onClose={close}>
              <ul className={styles.sheetList}>
                <li className={styles.sheetListItem}>Newest First</li>
                <li className={styles.sheetListItem}>Price, Low to High</li>
                <li className={styles.sheetListItem}>Price, High to Low</li>
                <li className={styles.sheetListItem}>Most Watched</li>
              </ul>
            </BottomSheet>

            <BottomSheet
              title="Filters"
              isOpen={overlay === 'sheet-cta'}
              onClose={close}
              cta={{ label: 'Apply Filters', onClick: close }}
            >
              <div className={styles.stackTight}>
                <Checkbox name="sheet-free-shipping" label="Free Shipping" defaultChecked />
                <Checkbox name="sheet-pickup" label="Local Pickup Available" />
                <Checkbox name="sheet-shops" label="Shops Only" />
              </div>
            </BottomSheet>

            <BottomSheet title="Pick a State" isOpen={overlay === 'sheet-long'} onClose={close}>
              <ul className={styles.sheetList}>
                {Array.from({ length: 32 }, (_, i) => (
                  <li key={i} className={styles.sheetListItem}>
                    Option {i + 1}
                  </li>
                ))}
              </ul>
            </BottomSheet>

            <SlidePanel isOpen={overlay === 'panel'} onClose={close} ariaLabel="Order Details">
              <div className={styles.stack}>
                <h2 className={styles.dialogHeading}>Order #4821</h2>
                <p className={styles.dialogBody}>
                  Paid on 20 March. The escrow holds the money until the buyer confirms delivery, or
                  for three days after it lands, whichever comes first.
                </p>
                <Button variant="secondary" outline onClick={close}>
                  A Focusable Control Inside the Panel
                </Button>
              </div>
            </SlidePanel>

            <PhotoViewer
              items={VIEWER_ITEMS}
              isOpen={overlay === 'viewer-multi'}
              onClose={close}
              label="Photo Viewer: St. Croix Mojo Bass"
            />
            <PhotoViewer
              items={[VIEWER_ITEMS[0]]}
              isOpen={overlay === 'viewer-single'}
              onClose={close}
              label="Photo Viewer: One Photo"
            />
            <PhotoViewer
              items={VIEWER_ITEMS}
              isOpen={overlay === 'viewer-mid'}
              onClose={close}
              initialIndex={2}
              label="Photo Viewer: Opened on Photo 3"
            />
            <PhotoViewer
              items={CAPTIONED_ITEMS}
              isOpen={overlay === 'viewer-captions'}
              onClose={close}
              label="Photo Viewer: With Captions"
            />
          </>
        )}
      </section>

      {/* ════════════════════════════════════════════════════════════
          08 — Commerce
          ════════════════════════════════════════════════════════════ */}
      <section id="commerce" className={styles.section} aria-labelledby="commerce-title">
        <SectionHead number="08" group="Commerce" title="Commerce" id="commerce-title">
          What a listing looks like everywhere it appears, and the pieces around a sale: the card in
          every layout it has, the seller&apos;s own row with its sold and draft states, price,
          fees, the specs block and the phone&apos;s purchase bar, then offers, messages and an
          order&apos;s progress.
        </SectionHead>

        <ListingCardShowcase />

        <Card label="ListingRow · The Seller's Own Listings">
          <Specimen
            label="Live, Just Published with No Views Yet, Sold, and Draft"
            note="How a seller sees their listings in the dashboard, and where the sold and draft states live. On a phone, swiping a row reveals Edit and Delete; the menu at the end of the row does the same for a mouse or a keyboard."
          >
            <div className={styles.stack}>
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
            label="Detail Context vs Card Context"
            note="The price on a listing page and the price on a card, each plain, with a price drop (the old price struck through), marked below average, and with a watcher count."
          >
            <div className={styles.specimenGrid}>
              <div className={styles.stackTight}>
                <div className={styles.controlCellLabel}>Detail</div>
                <PriceDisplay price={14000} />
                <PriceDisplay price={14000} originalPrice={16000} variant="price-drop" />
                <PriceDisplay price={14000} variant="below-avg" belowAvgLabel="Below Market Avg" />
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
                  belowAvgLabel="Below Market Avg"
                  context="card"
                />
                <PriceDisplay price={14000} watcherCount={12} context="card" />
              </div>
            </div>
          </Specimen>
          <Specimen
            label="Cents and Separators"
            note="Real cents survive; a whole-dollar price drops the .00; thousands get a separator."
          >
            <div className={styles.componentRow}>
              <PriceDisplay price={2999} />
              <PriceDisplay price={14000} />
              <PriceDisplay price={140000} />
            </div>
          </Specimen>
        </Card>

        <Card label="FeeCalculator">
          <Specimen label="Static Breakdown — What a Seller Sees Mid-Wizard">
            <FeeCalculator price={14000} feeRate={0.045} />
          </Specimen>
          <Specimen
            label="Tiered Fee, the Real One"
            note="With no rate passed in, it works the fee out the way a real sale does: $0.99 on a $10 listing, shown as 9.9%."
          >
            <FeeCalculator price={1000} />
          </Specimen>
          <Specimen label="Shop Rate — Adds the Info Note">
            <FeeCalculator price={14000} feeRate={0.045} isShop />
          </Specimen>
          <Specimen
            label="Editable, with a Heading"
            note="Type into it to exercise the aria-live payout region; leave it empty to see the placeholder line."
          >
            <FeeCalculator
              editable
              title="See What You Keep"
              description="Enter your listing price to see the exact fee and your payout."
            />
          </Specimen>
          <Specimen
            label="The Full /sell Composition"
            note="Before a price is entered the competitors fall back to ~13.25% / ~10%, and Nessi to 'as low as 6%'."
          >
            <FeeCalculator
              editable
              comparison
              title="See What You Keep"
              description="Enter your listing price to see the exact fee and your payout."
            />
          </Specimen>
        </Card>

        <Card label="WatchButton">
          <Specimen
            label="Over a Light Photo and a Dark One"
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

        <Card label="ProductSpecs">
          <Specimen
            label="A Full Listing: Tiles, Then the Basics Beside the Place"
            note="Up to six tiles for the specs a buyer of the category decides on, then the rest under plain headings, two groups side by side from md. The tiles hold every spec here, so the list does not repeat them. Brand and category link into search."
          >
            <ProductSpecs
              headingId="specimen-specs-full"
              listing={{
                brand: 'Shimano',
                model: 'Stradic FL 2500HG',
                category: 'reels',
                condition: 'like_new',
                attributes: {
                  reel_type: 'Spinning',
                  size: '2500',
                  hand: 'Switchable',
                  gear_ratio: '6.0',
                  max_drag_lb: 24,
                },
                location_city: 'Duluth',
                location_state: 'MN',
                shipping_paid_by: 'buyer',
                local_pickup: true,
              }}
            />
          </Specimen>
          <Specimen
            label="A Sparse Listing: No Tiles, the Specs in the List"
            note="With fewer than three of the category's highlights the tile layer is left out and the specs take the right column as their own group."
          >
            <ProductSpecs
              headingId="specimen-specs-sparse"
              listing={{
                brand: null,
                model: null,
                category: 'rods',
                condition: 'good',
                attributes: { rod_type: 'Fly', length_ft: 9 },
                location_city: null,
                location_state: 'MT',
                shipping_paid_by: 'seller',
                local_pickup: false,
              }}
            />
          </Specimen>
        </Card>

        <Card label="StickyBuyBar · The Phone's Purchase Bar">
          <Specimen
            label="Not Shown Here, on Purpose"
            note="On a listing page below 1024px this bar floats at the thumb whenever the page's own button has scrolled out of reach: the photo, the price, one line of context and the one action (Add to Cart for a buyer, Edit Listing for the seller). It cannot be shown honestly on this page. It is fixed to the bottom of the screen, exactly where this page's own tab bar sits, and a listing page has no tab bar. Open any listing on a phone and scroll past its Add to Cart button to see the real one."
          >
            <AppLink href="/search" icon={<HiArrowRight />}>
              Pick a Listing in Browse
            </AppLink>
          </Specimen>
        </Card>

        <Card label="Offers, Messages and an Order's Progress">
          <Specimen
            label="OfferBubble"
            note="An offer as it appears in a conversation, with the saving worked out and a clock that counts down."
          >
            <div className={styles.formWidth}>
              <OfferBubble
                amount={12000}
                originalPrice={14000}
                expiresAt={DEMO_TOMORROW}
                status="pending"
                onAccept={() => {}}
                onCounter={() => {}}
                onDecline={() => {}}
              />
            </div>
          </Specimen>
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
                { label: 'Order Placed', timestamp: DEMO_3D_AGO },
                { label: 'Payment Confirmed', timestamp: DEMO_3D_AGO },
                {
                  label: 'Shipped',
                  description: 'USPS Priority Mail',
                  timestamp: at(-2 * DAY_MS),
                },
                { label: 'Delivered' },
              ]}
              currentStep={2}
            />
          </Specimen>
        </Card>
      </section>

      {/* ════════════════════════════════════════════════════════════
          09 — Browse and filters
          ════════════════════════════════════════════════════════════ */}
      <section id="browse" className={styles.section} aria-labelledby="browse-title">
        <SectionHead number="09" group="Browse" title="Browse and Filters" id="browse-title">
          The filter rail and what sits around a page of results. One rail, built from one checkbox
          list, a two-thumb price slider over a chart of what is for sale, labeled switches, and the
          category&apos;s own groups (reel type, rod length, brand). Chips above the results say
          what is applied.
        </SectionHead>
        <BrowseShowcase />
      </section>

      {/* 10 — Page sections, at page width (its own section, outside the 900px column). */}
      <SectionsShowcase />

      {/* ════════════════════════════════════════════════════════════
          11 — Dashboard
          ════════════════════════════════════════════════════════════ */}
      <section id="dashboard" className={styles.section} aria-labelledby="dashboard-title">
        <SectionHead number="11" group="Dashboard" title="Dashboard" id="dashboard-title">
          The account hub&apos;s tiles: a figure with its trend, a shortcut, a small chart, and the
          card that invites a busy seller to open a shop. The hub itself is shown whole under
          Navigation.
        </SectionHead>

        <Card label="KpiStatTile">
          <Specimen
            label="Up, Flat and Down"
            note="The arrow and its color follow the direction; the figure never changes color."
          >
            <div className={styles.liveComponentsGrid}>
              <KpiStatTile
                label="Total Sales"
                value="$4,280"
                trend={{ direction: 'up', value: '+12%', period: 'vs last month' }}
              />
              <KpiStatTile
                label="Active Listings"
                value="23"
                trend={{ direction: 'flat', value: '0%', period: 'vs last month' }}
              />
              <KpiStatTile
                label="Return Rate"
                value="1.2%"
                trend={{ direction: 'down', value: '-0.3%', period: 'vs last month' }}
              />
            </div>
          </Specimen>
        </Card>

        <Card label="QuickActionCard and Sparkline">
          <Specimen label="A Shortcut, a Shortcut with a Count, and a Small Chart">
            <div className={styles.liveComponentsGrid}>
              <QuickActionCard
                icon={<HiPlus />}
                label="New Listing"
                subtitle="List something for sale"
                href="#dashboard"
              />
              <QuickActionCard
                icon={<HiInbox />}
                label="Messages"
                subtitle="3 unread"
                badge={3}
                href="#dashboard"
              />
              <div className={styles.liveCard}>
                <div className={styles.liveCardLabel}>Sparkline</div>
                <Sparkline data={[12, 18, 14, 22, 28, 24, 30, 26, 32, 36, 28, 34]} />
              </div>
            </div>
          </Specimen>
        </Card>

        <Card label="ShopUpgradePrompt">
          <Specimen label="Shown to a Seller with Enough Listings and Sales to Want a Shop">
            <ShopUpgradePrompt
              listingCount={15}
              totalSales={42}
              onUpgrade={() => {}}
              onDismiss={() => {}}
            />
          </Specimen>
        </Card>
      </section>

      {/* The shops directory at full page width (its own section, outside the 900px column). */}
      <ShopsShowcase />

      {/* ════════════════════════════════════════════════════════════
          13 — Principles
          ════════════════════════════════════════════════════════════ */}
      <section id="principles" className={styles.section} aria-labelledby="principles-title">
        <SectionHead number="13" group="Principles" title="Design Principles" id="principles-title">
          The rules the library is held to. Most are enforced by the stylesheet checks, so breaking
          one takes deliberate effort.
        </SectionHead>

        <div className={styles.principlesGrid}>
          <div className={styles.principleItem}>
            <h3>Paper, White, and One Band</h3>
            <p>
              The page is Paper. Cards, menus and dialogs are white on it. Oat is the one band
              color, for the places Nessi explains instead of sells. Nothing invents a fourth
              ground.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>The photo is the card</h3>
            <p>
              A listing card has no box at rest: the photograph is the card, and the title, price
              and seller sit on the page beneath it. Under the pointer it lifts onto white with a
              soft shadow.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>One Shape per Kind of Thing</h3>
            <p>
              Buttons and chips are pills. Fields and cards share one corner. A page panel has the
              large one. A shape that disagrees with its neighbors is a bug, not a variant.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>The serif names things</h3>
            <p>
              DM Serif Display is for the headline of a page or a hero, the wordmark and a
              maker&apos;s quotation. Never on a card title, navigation, a form or a price.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>Every value is a token</h3>
            <p>
              No color, size or shadow is written by hand in a component. Components ask for a role
              (<code>--surface-raised</code>, <code>--text-secondary</code>) and the token file
              decides what it is, which is how the whole site moved from Sand to Paper in one place.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>accent-500 fills, accent-800 writes</h3>
            <p>
              The brand orange is unmistakable as a fill and too pale to read as text on any ground
              in this palette. accent-800 is the first step that still reads as the same orange and
              passes.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>Accessibility outranks the design system</h3>
            <p>
              Every control is at least 44px to the touch, every state has a visible focus ring, and
              body text clears 4.5:1. Where the design system and the floor disagree, the floor
              wins.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>Two Page Widths</h3>
            <p>
              Home is 1440px wide; every other route is 1200px. The top bar and the footer follow
              the page between them, so everything shares one left edge.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>Account is not a tab</h3>
            <p>
              The bottom bar serves repeat journeys. Account is a destination, not a loop: it lives
              top right as an avatar with an orange dot for anything new.
            </p>
          </div>
          <div className={styles.principleItem}>
            <h3>This page never lies</h3>
            <p>
              Every specimen imports the component that ships. A stand-in that disagrees with the
              real thing is worse than a missing entry, because nobody can tell which one is real.
            </p>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════
          Footer
          ════════════════════════════════════════════════════════════ */}
      <section className={styles.footerCta} aria-label="In Closing">
        <p className={styles.footerTitle}>
          Built for the people
          <br />
          who know their gear.
        </p>
        <p className={styles.footerDesc}>
          One Paper ground, one set of tokens, and a component layer this page can be trusted to
          describe.
        </p>
      </section>

      <footer className={styles.footerVersion}>Nessi Design System · /dev/components</footer>
    </div>
  );
}
