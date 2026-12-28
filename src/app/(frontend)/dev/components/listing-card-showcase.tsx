'use client';

import ListingScrollStrip from '@/components/layout/listing-scroll-strip';
import ListingCard, {
  CARD_PHOTO_SIZES,
  type CardPhotoLayout,
} from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

import {
  Card,
  PHOTO_BOX,
  PHOTO_LURE,
  PHOTO_REEL,
  PHOTO_ROD,
  Specimen,
  makeListing,
  photoRows,
} from './specimen';
import styles from './components.module.scss';

/**
 * The listing card, in every layout the card itself declares and in every state it has.
 *
 * The layouts are read from `CARD_PHOTO_SIZES` when the page renders, so a layout added to the
 * card shows up here without this file changing (with a plain row to sit in until someone says
 * where it is used), and one that is removed drops out.
 */

type Stage = 'grid' | 'row' | 'rowOfThree' | 'strip';

const WHERE: Record<string, { where: string; stage: Stage; count: number }> = {
  grid: {
    where:
      'The listing grid on shop, member and Saved pages: 2 across a phone, 3 a tablet, 4 from 1024px.',
    stage: 'grid',
    count: 4,
  },
  results: {
    where:
      'Search and category results, beside the filter rail: the same grid in a narrower column.',
    stage: 'grid',
    count: 4,
  },
  strip: {
    where:
      'ListingScrollStrip: "More from This Seller" and "Recently Viewed". Small cards in one scrolling row.',
    stage: 'strip',
    count: 5,
  },
  homeGrid: {
    where:
      'Home, "Just Listed": the grid on the 1440px page, its photos pulled out to the column edge.',
    stage: 'grid',
    count: 4,
  },
  homeRow: {
    where:
      'Home, the merchandised rows and "Just for You": a scrolling row on a phone, 4 across from 1024px, 5 from 1280px.',
    stage: 'row',
    count: 5,
  },
  homeRow4: {
    where: 'Home, a row that has only four listings: stays 4 across.',
    stage: 'row',
    count: 4,
  },
  shopRow: {
    where: 'A shop page, "Popular in This Shop": the largest cards, 3 across from 1024px.',
    stage: 'rowOfThree',
    count: 3,
  },
};

const SHOP_SELLER = {
  kind: 'shop',
  name: 'Tight Lines Tackle Co.',
  slug: 'tight-lines',
  avatar_url: null,
  is_verified: true,
} as unknown as ListingWithPhotos['seller'];

const SHELF: ListingWithPhotos[] = [
  makeListing(),
  makeListing({
    id: 'listing-2',
    title: 'Shimano Stradic FL 2500',
    category: 'reels',
    condition: 'good',
    price_cents: 12500,
    cover_photo_url: PHOTO_REEL,
    listing_photos: photoRows(PHOTO_REEL, PHOTO_BOX, PHOTO_ROD),
    seller: SHOP_SELLER,
  }),
  makeListing({
    id: 'listing-3',
    title: 'Rapala X-Rap, six-pack',
    category: 'lures',
    condition: 'new_with_tags',
    price_cents: 4200,
    cover_photo_url: PHOTO_LURE,
    listing_photos: photoRows(PHOTO_LURE, PHOTO_BOX),
  }),
  makeListing({
    id: 'listing-4',
    title: 'Plano 3700 tackle box, loaded',
    category: 'tackle',
    condition: 'fair',
    price_cents: 3800,
    cover_photo_url: PHOTO_BOX,
    listing_photos: photoRows(PHOTO_BOX),
  }),
  makeListing({
    id: 'listing-5',
    title: 'G. Loomis NRX+ 7′3" fast',
    condition: 'new_without_tags',
    price_cents: 32000,
    listing_photos: photoRows(PHOTO_ROD, PHOTO_REEL),
    seller: SHOP_SELLER,
  }),
];

/** The same few made-up listings, re-keyed per place they are shown. */
export function shelf(layout: string, count: number): ListingWithPhotos[] {
  return SHELF.slice(0, count).map((listing) => ({ ...listing, id: `${layout}-${listing.id}` }));
}

function LayoutStage({ layout }: { layout: CardPhotoLayout }) {
  const { stage, count } = WHERE[layout] ?? { stage: 'row' as Stage, count: 4 };
  const listings = shelf(layout, count);

  if (stage === 'strip') {
    return (
      <ListingScrollStrip
        title="More from This Seller"
        ariaLabel={`Layout ${layout}: more from this seller`}
        listings={listings}
        contained
      />
    );
  }

  if (stage === 'grid') {
    return (
      <ListingGrid>
        {listings.map((listing) => (
          <ListingCard key={listing.id} listing={listing} layout={layout} />
        ))}
      </ListingGrid>
    );
  }

  return (
    <div className={styles.cardRow} data-across={stage === 'rowOfThree' ? 3 : count}>
      {listings.map((listing) => (
        <div key={listing.id} className={styles.cardRowCell}>
          <ListingCard listing={listing} layout={layout} />
        </div>
      ))}
    </div>
  );
}

export default function ListingCardShowcase() {
  const layouts = Object.keys(CARD_PHOTO_SIZES) as CardPhotoLayout[];

  return (
    <>
      <Card label="ListingCard · States" id="listing-card">
        <Specimen
          label="What a Card Can Show"
          note="Point at a card: it lifts on a soft shadow, and one with more than one photo shows its two arrows (a phone swipes the photos instead). The whole card is one link through its title; the heart and the seller name are their own. The card has no sold or draft look: a listing that is not for sale is never shown as a card. Those states belong to the seller's own row, below."
        >
          <ListingGrid>
            <ListingCard listing={makeListing({ id: 'state-plain' })} />
            <ListingCard
              listing={makeListing({
                id: 'state-photos',
                title: 'Shimano Stradic FL 2500 (three photos)',
                category: 'reels',
                condition: 'good',
                price_cents: 12500,
                cover_photo_url: PHOTO_REEL,
                listing_photos: photoRows(PHOTO_REEL, PHOTO_BOX, PHOTO_ROD),
                seller: SHOP_SELLER,
              })}
            />
            <ListingCard
              listing={makeListing({
                id: 'state-drop',
                title: 'G. Loomis NRX+ 7′3" (price dropped)',
                price_cents: 32000,
              })}
              previousPriceCents={38000}
            />
            <ListingCard
              listing={makeListing({
                id: 'state-shipping',
                title: 'Rapala X-Rap, six-pack (seller pays shipping)',
                category: 'lures',
                condition: 'new_with_tags',
                price_cents: 4200,
                cover_photo_url: PHOTO_LURE,
                listing_photos: photoRows(PHOTO_LURE),
                shipping_paid_by: 'seller',
              } as Partial<ListingWithPhotos>)}
            />
            <ListingCard
              listing={makeListing({
                id: 'state-no-photo',
                title: 'Vintage Penn Senator, for parts (no photo yet)',
                category: 'reels',
                condition: 'poor',
                price_cents: 2500,
                cover_photo_url: null,
                listing_photos: photoRows(),
                seller: null,
              } as Partial<ListingWithPhotos>)}
            />
            <ListingCard
              listing={makeListing({
                id: 'state-long',
                title:
                  'Abu Garcia Ambassadeur 5500 C3 round baitcaster with the original box, papers and a spare spool',
                category: 'reels',
                condition: 'new_without_tags',
                price_cents: 189900,
                cover_photo_url: PHOTO_REEL,
                listing_photos: photoRows(PHOTO_REEL),
              })}
            />
          </ListingGrid>
        </Specimen>
      </Card>

      <Card label={`ListingCard · Its ${layouts.length} Layouts`}>
        {layouts.map((layout) => (
          <Specimen
            key={layout}
            label={`layout="${layout}"`}
            note={
              WHERE[layout]?.where ??
              'A layout the card declares that this page has not been told the home of yet.'
            }
          >
            <LayoutStage layout={layout} />
          </Specimen>
        ))}
      </Card>
    </>
  );
}
