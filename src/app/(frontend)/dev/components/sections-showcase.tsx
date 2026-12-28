'use client';

import Button from '@/components/controls/button';
import Container from '@/components/layout/container';
import Panel from '@/components/layout/panel';
import SectionHeader from '@/components/layout/section-header';
import CategoryRail from '@/features/editorial/components/category-tiles/category-rail';
import MakerStoryBlock from '@/features/editorial/components/maker-story-block';
import ShopHighlight from '@/features/editorial/components/shop-highlight';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import JustForYou from '@/features/personalization/components/just-for-you';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import StorefrontAbout from '@/features/shops/components/storefront/storefront-about';
import StorefrontBuying from '@/features/shops/components/storefront/storefront-buying';
import StorefrontClosing from '@/features/shops/components/storefront/storefront-closing';
import StorefrontCollections from '@/features/shops/components/storefront/storefront-collections';
import StorefrontPopular from '@/features/shops/components/storefront/storefront-popular';

import { SectionHead, makeListing, photoRows } from './specimen';
import styles from './sections-showcase.module.scss';

/**
 * 10, Page sections: the blocks a page is assembled from, at the width a page gives them. Each is
 * the component Home or a shop page renders, inside the same `Container` and `Panel`; the shop,
 * the story and the counts are made up. The photographs are the category photographs in
 * `public/categories/`.
 */

const photo = (name: string) => `/categories/${name}.jpg`;

const CATEGORIES = [
  'reels',
  'rods',
  'lures',
  'flies',
  'tackle',
  'line',
  'apparel',
  'electronics',
  'watercraft',
];

/** Listings for sale per state, as the picker's map is fed: the shading and each state's count. */
const STATE_COUNTS: Record<string, number> = {
  MN: 42,
  WI: 31,
  MI: 28,
  TX: 37,
  FL: 44,
  TN: 26,
  MT: 19,
  CO: 17,
  NC: 22,
  WA: 15,
  OR: 12,
  NY: 21,
  PA: 18,
  GA: 16,
  MO: 14,
  AR: 11,
  LA: 13,
  CA: 33,
  ME: 8,
  AK: 5,
};

const BRANDS = [
  'Shimano',
  'Daiwa',
  'St. Croix',
  'G. Loomis',
  'Penn',
  'Abu Garcia',
  'Rapala',
  'Orvis',
];

const SHOP_SELLER = {
  kind: 'shop',
  name: 'Osprey Tackle',
  slug: 'osprey-tackle',
  avatar_url: null,
  is_verified: true,
} as unknown as ListingWithPhotos['seller'];

const POPULAR: ListingWithPhotos[] = [
  makeListing({
    id: 'popular-1',
    title: 'Hardy Marquis LWT 5/6 fly reel',
    category: 'reels',
    condition: 'like_new',
    price_cents: 24500,
    cover_photo_url: photo('reels'),
    listing_photos: photoRows(photo('reels'), photo('flies')),
    seller: SHOP_SELLER,
  }),
  makeListing({
    id: 'popular-2',
    title: 'Dry fly assortment, two dozen',
    category: 'flies',
    condition: 'new_without_tags',
    price_cents: 3800,
    cover_photo_url: photo('flies'),
    listing_photos: photoRows(photo('flies'), photo('tackle')),
    seller: SHOP_SELLER,
  }),
  makeListing({
    id: 'popular-3',
    title: 'Weight-forward floating line, 5 wt',
    category: 'line',
    condition: 'new_with_tags',
    price_cents: 5400,
    cover_photo_url: photo('line'),
    listing_photos: photoRows(photo('line')),
    seller: SHOP_SELLER,
  }),
];

function Piece({
  label,
  note,
  children,
}: {
  label: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.piece}>
      <Container>
        <p className={styles.pieceLabel}>{label}</p>
        <p className={styles.pieceNote}>{note}</p>
      </Container>
      {children}
    </div>
  );
}

export default function SectionsShowcase() {
  const mounted = useIsMounted();

  return (
    <section id="sections" aria-labelledby="sections-title">
      <div className={styles.lead}>
        <Container>
          <SectionHead number="10" group="Page Sections" title="Page Sections" id="sections-title">
            The blocks a page is put together from, shown at the width a page gives them (so this
            part runs wider than the rest of the library). A <code>Panel</code> is the one rounded
            block; a <code>SectionHeader</code> is the one section heading. Home and the shop page
            are these, in order.
          </SectionHead>
        </Container>
      </div>

      <Piece
        label="Panel · Three Tones"
        note="Band is Oat: Nessi explaining something. Raised is a white card on a hairline. Forest is the brand feature and carries white ink. All three share the large panel corner; `flush` drops the padding for a panel whose photograph runs to its edge."
      >
        <Container>
          <div className={styles.panels}>
            <Panel tone="band">
              <p className={styles.panelTitle}>tone=&quot;band&quot;</p>
              <p className={styles.panelText}>
                How Buying Works, Just for You, Buying from This Shop.
              </p>
            </Panel>
            <Panel tone="raised">
              <p className={styles.panelTitle}>tone=&quot;raised&quot;</p>
              <p className={styles.panelText}>A maker&apos;s story, a quiet card of its own.</p>
            </Panel>
            <Panel tone="forest">
              <p className={styles.panelTitle}>tone=&quot;forest&quot;</p>
              <p className={styles.panelText}>
                The featured shop, the closing call on a shop page.
              </p>
            </Panel>
          </div>
        </Container>
      </Piece>

      <Piece
        label="SectionHeader · Both Sizes"
        note="An optional eyebrow, the heading, and the way out on the right. `lg` names a chapter of the page; `md` names a row or a shelf inside one. The link is the only thing in it that takes a press."
      >
        <Container>
          <div className={styles.headers}>
            <SectionHeader
              id="specimen-header-lg"
              eyebrow="Fresh on Nessi"
              title="Just Listed"
              href="#sections"
              linkLabel="See All New Listings"
            />
            <SectionHeader
              id="specimen-header-md"
              title="Shop by Category"
              size="md"
              href="#sections"
              linkLabel="Browse All Gear"
            />
            <SectionHeader
              id="specimen-header-plain"
              eyebrow="Most Watched"
              title="Popular in This Shop"
              size="md"
            />
          </div>
        </Container>
      </Piece>

      <Piece
        label="CategoryRail · Home's Shop by Category"
        note="One compact row: every stocked category as a small square photograph with its name under it. A phone and a tablet scroll it sideways; from 1024px the whole row is in view."
      >
        <Container>
          <CategoryRail categories={CATEGORIES} />
        </Container>
      </Piece>

      <Piece
        label="JustForYou · The Picker, with Its Map"
        note="What a first-time visitor sees on Home: three optional questions on the left and a map of the United States to choose a state from, shaded by how much is for sale there. It is live. Its last button, Show My Picks, really saves the answers to a cookie in this browser, and Home then shows picks instead of the questions (on Home, Edit and then Forget My Picks undoes it)."
      >
        <JustForYou
          preferences={null}
          prefill={null}
          brands={BRANDS}
          stateCounts={STATE_COUNTS}
          summary=""
        >
          {null}
        </JustForYou>
      </Piece>

      <Piece
        label="ShopHighlight · Home's Featured Shop Band"
        note="A forest panel with the shop's banner running to its edge: the name under the words Featured Shop, where it ships from, its figures, and up to five of its listings."
      >
        <Container>
          <Panel tone="forest" inset="flush">
            <ShopHighlight
              headingId="specimen-shop-feature"
              shopName="Osprey Tackle"
              shopUrl="#sections"
              avatarUrl={photo('flies')}
              bannerImage={photo('reels')}
              location="Livingston, MT"
              ownerName="Rae Lindqvist"
              quote="We build what we fish, and we fish every week the river is open."
              items={[
                {
                  href: '#sections',
                  title: 'Hardy Marquis LWT 5/6',
                  price: 24500,
                  image: photo('reels'),
                },
                {
                  href: '#sections',
                  title: 'Dry fly assortment',
                  price: 3800,
                  image: photo('flies'),
                },
                {
                  href: '#sections',
                  title: 'Floating line, 5 wt',
                  price: 5400,
                  image: photo('line'),
                },
                {
                  href: '#sections',
                  title: 'Fly box, loaded',
                  price: 6200,
                  image: photo('tackle'),
                },
                {
                  href: '#sections',
                  title: '9 ft 5 wt, four piece',
                  price: 31000,
                  image: photo('rods'),
                },
              ]}
              rating={4.9}
              reviewCount={41}
              listingCount={18}
              salesCount={327}
              sinceYear={2025}
            />
          </Panel>
        </Container>
      </Piece>

      <Piece
        label="MakerStoryBlock · Home's Maker Story"
        note="A raised panel, photograph to its edge: a maker in their own words, not a testimonial, with the quotation set in the serif."
      >
        <Container>
          {/* After mount only. The dev server was sending a copy of this component from before it
              was reshaped today (old class names, no photo), which React then had to throw away
              and redo for the whole page. Rendered on the client it is always the current one. */}
          <Panel tone="raised" inset="flush">
            {mounted ? (
              <MakerStoryBlock
                headingId="specimen-maker-story"
                eyebrow="Maker Story"
                title="From the Bench"
                quote="Every rod I build starts with a conversation about the water."
                author="Kyle Holloway"
                shopName="Holloway Custom Rods"
                image={photo('rods')}
                imageCaption="The wrapping bench, Nashville"
                narrative="What started as a hobby in a Tennessee garage became a full-time craft. Kyle hand-wraps every guide, selects every blank, and tests each rod on his home waters before it ships."
                ctaLabel="Visit the Shop"
                ctaHref="#sections"
              />
            ) : null}
          </Panel>
        </Container>
      </Piece>

      <Piece
        label="Storefront · The Sections of a Shop Page"
        note="In page order: Shop the Collections, Popular in This Shop (the largest listing cards anywhere), About, Buying from This Shop (a band), and the closing call (forest). The shop's header is not shown: it renders the page's one headline, and this page already has one. See it on any shop page. The two buttons in the closing call are plain Buttons standing in for Follow and Message, which need a real shop."
      >
        <Container>
          <div className={styles.storefront}>
            <StorefrontCollections
              slug="osprey-tackle"
              listingsId="specimen-shop-listings"
              query={{ sort: 'newest', categories: [] }}
              collections={[
                {
                  category: 'reels',
                  label: 'Reels',
                  count: 12,
                  photo: { image: photo('reels'), thumbnail: null },
                },
                {
                  category: 'flies',
                  label: 'Flies',
                  count: 9,
                  photo: { image: photo('flies'), thumbnail: null },
                },
                {
                  category: 'line',
                  label: 'Line',
                  count: 4,
                  photo: { image: photo('line'), thumbnail: null },
                },
                { category: 'tackle', label: 'Tackle', count: 3, photo: null },
              ]}
            />
            <StorefrontPopular listings={POPULAR} />
            <StorefrontAbout
              id="specimen-shop-about"
              shopName="Osprey Tackle"
              description={
                'We are two guides and a bench in Livingston. Everything listed here we have fished ourselves or rebuilt by hand.\nReels are serviced before they ship, and flies are tied in the shop.'
              }
              summary="Osprey Tackle sells reels, flies and line."
              identityTags={['Fly Fishing', 'Trout', 'Hand-Tied']}
              owner={{
                first_name: 'Rae',
                last_name: 'Lindqvist',
                slug: 'rae-lindqvist',
                avatar_url: null,
                bio: 'Guide on the Yellowstone since 2011.',
                home_state: 'MT',
                years_fishing: 22,
                primary_species: ['trout'],
              }}
            />
            <StorefrontBuying
              id="specimen-shop-buying"
              shopName="Osprey Tackle"
              facts={[
                { id: 'ships-from', text: 'Ships from Livingston, MT' },
                { id: 'free-shipping', text: 'Free shipping on 4 of 18 items' },
                { id: 'local-pickup', text: 'Local pickup on 6 of 18 items' },
              ]}
            />
            <StorefrontClosing
              shopName="Osprey Tackle"
              actions={
                <>
                  <Button size="sm">Follow</Button>
                  <Button size="sm" variant="secondary" outline>
                    Message
                  </Button>
                </>
              }
            />
          </div>
        </Container>
      </Piece>
    </section>
  );
}
