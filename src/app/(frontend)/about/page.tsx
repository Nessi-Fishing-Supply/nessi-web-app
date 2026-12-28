import type { Metadata } from 'next';
import Link from 'next/link';
import ProsePage from '@/components/layout/prose-page';

export const metadata: Metadata = {
  title: 'About Nessi',
  description:
    'Nessi is a marketplace for used fishing gear, built so anglers can buy and sell with each other without either side carrying the risk.',
};

export default function AboutPage() {
  return (
    <ProsePage
      title="About Nessi"
      intro="Nessi is a marketplace for used fishing gear — rods, reels, lures, flies, tackle and the rest — built so that anglers can buy and sell with each other without either side carrying the risk."
    >
      <h2>Why It Exists</h2>
      <p>
        Good fishing gear outlives the person who bought it. A rod that no longer suits the water
        you fish is still someone else&rsquo;s next favorite rod. The problem has never been supply
        — it is that selling to a stranger means one of you sends first, and the general-purpose
        marketplaces solve that by leaving you to work it out.
      </p>

      <h2>How a Sale Works</h2>
      <p>
        Payment is held from the moment a buyer checks out. It is not released to the seller when
        the parcel is dropped off, or when the carrier says it arrived — it is released once the
        buyer has the gear in hand and confirms it is what was described. If they do not confirm,
        the hold runs its full window before it releases automatically, which gives a real problem
        time to surface.
      </p>
      <p>
        The seller ships, the buyer inspects, and neither has to trust the other to go first. That
        is the whole product.
      </p>

      <h2>What It Costs</h2>
      <p>
        Sellers pay a percentage of the sale, and nothing else — no listing fee, no monthly fee, no
        charge for photographs or for staying listed. The exact number, and what you take home at
        any price, is on the <Link href="/sell">selling page</Link>.
      </p>

      <h2>Shops</h2>
      <p>
        An angler clearing out a garage and a small tackle maker want different things, so a seller
        can list under their own name or open a shop with its own page, its own name and its own
        team. Both sell into the same marketplace on the same terms.
      </p>

      <h2>Where It Is</h2>
      <p>
        Nessi is early. The gear is real, the sales are real, and a lot of the surface is still
        being built. If something here is wrong or missing, it is more than likely already on a list
        — and telling us moves it up.
      </p>
    </ProsePage>
  );
}
