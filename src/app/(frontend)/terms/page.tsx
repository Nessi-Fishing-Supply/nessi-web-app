import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import ProsePage, { ProseContents } from '@/components/layout/prose-page';

export const metadata: Metadata = {
  title: 'Terms of service',
  description:
    'A draft of the terms for buying and selling on Nessi, under review and not yet in effect.',
};

/**
 * A first-pass DRAFT, written for counsel to review. It is not in effect, and the page says so
 * before anything else.
 *
 * Every factual statement is drawn from what the product does today, so it can be checked against
 * the code rather than taken on faith:
 *  - escrow, the 3-day check window, the 30-day auto-deliver and the daily auto-release:
 *    src/features/orders/CLAUDE.md and utils/lifecycle.ts;
 *  - "Report a problem", manual review, card disputes: the same file, "Problem reports";
 *  - payment, 10-minute holds, refunds for lines that can no longer be sold:
 *    src/features/checkout/CLAUDE.md;
 *  - the fee: calculateFee() in src/features/shared/utils/format.ts (6%, 99 cents under $15, on
 *    the item price, out of the seller's payout);
 *  - offers: src/features/messaging/utils/offer-validation.ts and the daily offers-expiry cron;
 *  - message screening: src/libs/moderation;
 *  - account deletion: src/app/api/auth/delete-account/route.ts and the orders foreign keys.
 *
 * Where the product does not yet do something terms would normally promise, the clause says what
 * happens today and the open question is listed under "Legal pages" in docs/launch-checklist.md.
 * Blanks for counsel are wrapped in <mark>. If the product changes, change this page.
 */

const DRAFT_DATE = 'December 2, 2026';
const SUPPORT_EMAIL = 'support@nessifishingsupply.com';

function Support() {
  return <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
}

function Blank({ children }: { children: ReactNode }) {
  return <mark>[{children} — for counsel]</mark>;
}

interface Section {
  id: string;
  title: string;
  body: ReactNode;
}

const SECTIONS: Section[] = [
  {
    id: 'these-terms',
    title: 'These terms and who we are',
    body: (
      <>
        <p>
          Nessi is a marketplace where anglers buy and sell used fishing gear with each other. It is
          operated by <Blank>legal name of the company</Blank>, a{' '}
          <Blank>type of entity and state of formation</Blank> with its address at{' '}
          <Blank>registered address</Blank>. In these terms, “Nessi”, “we” and “us” mean that
          company, and “you” means the person using Nessi.
        </p>
        <p>
          These terms apply when you browse Nessi, open an account, buy, sell, make an offer, send a
          message or leave a review. By creating an account you agree to them. Our{' '}
          <Link href="/privacy">privacy policy</Link> explains what we do with your information.
        </p>
      </>
    ),
  },
  {
    id: 'who-can-use',
    title: 'Who can use Nessi',
    body: (
      <>
        <p>
          You can browse without an account. To buy, sell, make offers or send messages you need an
          account, and to open one you must be at least <Blank>minimum age</Blank> years old and
          able to enter into a binding agreement. Nessi does not check ages or identities today; by
          signing up you confirm that you meet these requirements.
        </p>
        <p>
          Nessi is built for buyers and sellers in the United States. Shipping addresses must be in
          the United States, and payouts go through Stripe to a United States account.
        </p>
        <p>Your account is yours alone. Please:</p>
        <ul>
          <li>give your real name and an email address you can receive mail at;</li>
          <li>
            keep your password private, and tell us at once if someone else gets into your account;
          </li>
          <li>
            keep one personal account, and not open another to get around a block or a suspension.
          </li>
        </ul>
        <p>You are responsible for what happens under your account.</p>
      </>
    ),
  },
  {
    id: 'our-role',
    title: 'What Nessi is, and what it is not',
    body: (
      <>
        <p>
          Nessi is the place where a sale happens, not a party to it. The sale is between the buyer
          and the seller. We do not own, inspect, store, pack or ship the gear listed here, and we
          do not guarantee that a listing is accurate or that an item is legal to own where you
          live.
        </p>
        <p>
          What we do is hold the buyer’s payment while the sale completes. The money is not sent to
          the seller when the buyer pays; it is released once the buyer has the item and has had a
          chance to check it, as described below. That hold, and the ability to report a problem
          while it is in place, are the protection Nessi offers. They apply only to sales made and
          paid for on Nessi.
        </p>
      </>
    ),
  },
  {
    id: 'buying',
    title: 'Buying',
    body: (
      <>
        <h3>Paying</h3>
        <p>
          You pay by card at checkout while signed in. Card payments are processed by Stripe; Nessi
          does not see or store your card number. The price you pay is the item price plus any
          shipping the seller charges, both shown before you pay. While you check out, the items are
          held for you for ten minutes so no one else can buy them first.
        </p>
        <p>
          If an item can no longer be sold by the time your payment goes through (for example, the
          seller sold it elsewhere or removed it), that part of your payment is refunded
          automatically and no order is created for it.
        </p>
        <h3>The hold, and the three-day check</h3>
        <p>Once you have paid, Nessi holds the money. The order then moves like this:</p>
        <ol>
          <li>The seller ships the item and adds the carrier and tracking number.</li>
          <li>
            The order is marked delivered when you tap “It arrived” on your order, or, for a local
            pickup, when the seller marks it picked up. If neither happens, it is treated as
            delivered 30 days after it shipped (or 30 days after payment, for a pickup).
          </li>
          <li>
            From that moment you have three days to look the item over. If it is what was described,
            tap “Item arrived as described” and the money is released to the seller.
          </li>
          <li>
            If you do nothing, the order is confirmed for you once the three days are up, and the
            money is released then. Releases run once a day, so this can happen up to a day later.
          </li>
        </ol>
        <p>
          Once you confirm, or the three days pass, the money has gone to the seller and cannot be
          called back through Nessi. Take the look seriously.
        </p>
        <h3>Reporting a problem</h3>
        <p>
          If the item is not as described, arrives damaged, is the wrong item, or never arrives, do
          not confirm the order. Open it and tap “Report a problem” before your three days end (you
          can report from the moment it ships, or from payment for a pickup). Reporting holds the
          payment straight away, and tells the seller.
        </p>
        <p>
          A person at Nessi reviews each report by hand and emails both of you. We may ask either
          side for photographs or other details, so keep what you received and how it was packed.
          After review we either refund the buyer or release the payment to the seller.{' '}
          <Blank>
            partial refunds, return shipping, who pays for a return, and the standard we apply
          </Blank>
          . We cannot promise a particular outcome in advance, and we cannot reopen an order once
          the money has been released.
        </p>
      </>
    ),
  },
  {
    id: 'selling',
    title: 'Selling',
    body: (
      <>
        <h3>Your listing</h3>
        <p>
          When you list an item you are telling buyers the truth about it. That means you own it and
          are free to sell it; the photographs are of the actual item; the condition you pick and
          the words you write are honest, including repairs, wear and anything missing; and you have
          the quantity you list. A listing is an offer to sell at the listed price to the first
          buyer who pays.
        </p>
        <p>
          While a buyer is checking out, the item is held for them and you cannot take it down or
          mark it sold. After a sale, the listing stays visible on Nessi marked as sold.
        </p>
        <h3>Shipping and pickup</h3>
        <p>
          You decide on each listing whether you ship, offer local pickup, or both, and who pays for
          shipping. If you ship, pack the item so it arrives in the condition you described, ship it
          promptly after the sale, and add the carrier and tracking number to the order. Nessi does
          not set a ship-by deadline today <Blank>whether to set one</Blank>.
        </p>
        <p>
          For local pickup, your listing shows only your city and state. Arrange the exact place and
          time with the buyer by message, meet somewhere public, and mark the order picked up once
          the buyer has the item. Meeting in person is at your own and the buyer’s risk.
        </p>
        <h3>When you get paid</h3>
        <p>
          You are paid when the buyer confirms the order, or when the three-day check ends without a
          report. To receive money you need a connected Stripe account, and Stripe’s own terms apply
          to it. Until your Stripe account is connected, money from your sales stays held on Nessi.
          If a buyer reports a problem, your payment stays held until we have reviewed it.
        </p>
      </>
    ),
  },
  {
    id: 'fees',
    title: 'Fees and taxes',
    body: (
      <>
        <p>
          Listing is free. When something sells, Nessi keeps a fee of 6 percent of the item price,
          or 99¢ if the item price is under $15. The fee is taken from your payout; it is never
          added to what the buyer pays. It is charged on the item price only, not on shipping, and
          any shipping the buyer paid goes to you. No other fee is taken from your payout. The fee
          calculator on <Link href="/sell">How selling works</Link> shows what you keep at any
          price.
        </p>
        <p>
          If we change our fees, we will post the new fees on Nessi and tell sellers by email at
          least <Blank>notice period</Blank> before they apply. A change never applies to a sale
          already made.
        </p>
        <p>
          You are responsible for any taxes on what you sell or buy. Nessi does not collect or remit
          sales tax today <Blank>marketplace facilitator tax obligations</Blank>.
        </p>
      </>
    ),
  },
  {
    id: 'shops',
    title: 'Shops',
    body: (
      <>
        <p>
          You can sell as yourself or through a shop. A shop has one owner and can have up to five
          members, each with a role: an owner, a manager or a contributor, with permissions the
          owner controls. You can belong to up to five shops.
        </p>
        <ul>
          <li>
            Everyone who acts for a shop must follow these terms, and the shop’s owner is
            responsible for what its members do in its name <Blank>confirm</Blank>.
          </li>
          <li>
            When a shop listing sells, the payout goes to the Stripe account of the member who
            created the listing, not automatically to the shop’s owner. Shops should agree among
            themselves how that money is shared.
          </li>
          <li>
            Ownership of a shop moves to another member only when they accept the transfer. You
            cannot delete your personal account while you own a shop.
          </li>
          <li>Shops do not pay a subscription today.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'offers-messages',
    title: 'Offers and messages',
    body: (
      <>
        <h3>Offers</h3>
        <p>
          You can make an offer on a listing at 70 percent of the asking price or more. The seller
          can accept, decline or counter. An offer the seller has not answered lapses after 24
          hours; an accepted offer has to be paid for within four hours, at the agreed price, before
          it lapses. Expiry is processed once a day, so an offer can stay open a little longer than
          that. An accepted offer is not a sale until it is paid for.
        </p>
        <h3>Messages</h3>
        <p>
          Messages let buyers and sellers ask and answer questions about gear and arrange pickups.
          Use them for that. To protect both sides, messages are screened automatically before they
          are delivered:
        </p>
        <ul>
          <li>a message with abusive language is not sent;</li>
          <li>
            phone numbers, email addresses, street addresses and card numbers are replaced with
            “[removed]”;
          </li>
          <li>
            a message that suggests paying or dealing outside Nessi is delivered with a reminder
            that the payment hold only covers sales made on Nessi.
          </li>
        </ul>
        <p>
          The same screening applies to listings, profiles, shop pages and reviews. Nessi may read
          messages when a problem is reported on an order or a member is reported.
        </p>
        <h3>Keep the sale on Nessi</h3>
        <p>
          Do not use Nessi to find a buyer or seller and then complete the sale somewhere else, or
          to avoid the fee. A sale made off Nessi has no payment hold, and we cannot help with it.
        </p>
      </>
    ),
  },
  {
    id: 'not-allowed',
    title: 'What is not allowed',
    body: (
      <>
        <p>
          Nessi is for fishing gear and the things that go with it. The following may not be listed{' '}
          <Blank>review and complete this list</Blank>:
        </p>
        <ul>
          <li>firearms, ammunition and weapons other than ordinary fishing and fillet knives;</li>
          <li>live animals, including live bait, and fish or fish parts;</li>
          <li>
            items made from protected wildlife that cannot legally be sold, including some feathers,
            furs and hides used in fly tying;
          </li>
          <li>fishing licenses, permits, tags and anything else that cannot be transferred;</li>
          <li>counterfeit or replica items sold as the real brand, and stolen goods;</li>
          <li>
            recalled items, and hazardous materials that cannot legally be shipped, such as fuel;
          </li>
          <li>anything else that is illegal to sell or ship where you or the buyer are.</li>
        </ul>
        <p>And on Nessi, please do not:</p>
        <ul>
          <li>mislead buyers about an item, or list something you do not have;</li>
          <li>harass, threaten or abuse anyone;</li>
          <li>write a review for a sale that did not happen, or make offers to raise a price;</li>
          <li>collect other members’ information, or copy Nessi by automated means;</li>
          <li>interfere with Nessi’s security or how it runs.</li>
        </ul>
        <p>
          Nessi does not check listings against this list automatically today; we act on what we
          find and what members report.
        </p>
      </>
    ),
  },
  {
    id: 'reviews',
    title: 'Reviews',
    body: (
      <p>
        Once an order is complete and the seller has been paid, the buyer can leave one review of
        the seller or shop: a rating from one to five stars and, if they like, a few words. Reviews
        are public and cannot be edited or deleted by their author. Write about the sale and the
        gear, honestly. Nessi may hide a review that breaks these terms. If you delete your account,
        your reviews stay on Nessi and show as written by a “Former member”.
      </p>
    ),
  },
  {
    id: 'your-content',
    title: 'Your photos and listings',
    body: (
      <>
        <p>
          You keep ownership of the photographs and words you post. You give Nessi a non-exclusive,
          royalty-free, worldwide permission to store, copy, resize, display and share them to run
          Nessi: showing your listings, profile and reviews, and{' '}
          <Blank>whether this extends to promoting Nessi elsewhere</Blank>. That permission lasts
          while the content is on Nessi, and for reviews and sold listings, after.
        </p>
        <p>
          Only post photographs you took or have the right to use. If you believe something on Nessi
          infringes your copyright, write to <Support />{' '}
          <Blank>copyright agent and notice procedure</Blank>.
        </p>
      </>
    ),
  },
  {
    id: 'reporting-blocking',
    title: 'Reporting and blocking',
    body: (
      <p>
        You can report a listing, a member, a shop or a message from where you see it. Reports are
        reviewed by a person at Nessi; we do not tell you the outcome in every case. You can also
        block a member: they will no longer see your profile, shops or listings, or be able to buy
        from you.
      </p>
    ),
  },
  {
    id: 'cancellations',
    title: 'Cancellations, refunds and chargebacks',
    body: (
      <>
        <p>
          <strong>Cancellations.</strong> There is no cancel button on an order today. If you need
          to cancel, as a buyer or a seller, write to <Support /> before the item ships, and we will
          deal with it by hand.
        </p>
        <p>
          <strong>Refunds.</strong> Nessi refunds automatically in one case only: when an item can
          no longer be sold at the moment your payment goes through. Any other refund follows a
          report or a cancellation and is decided by a person. A refund goes back to the card you
          paid with. Nessi does not offer a money-back guarantee.
        </p>
        <p>
          <strong>Chargebacks.</strong> If a buyer disputes the charge with their card issuer while
          the money is still held, the order is frozen until the dispute is settled.{' '}
          <Blank>what happens when a chargeback arrives after the seller has been paid</Blank>.
        </p>
      </>
    ),
  },
  {
    id: 'suspension',
    title: 'Suspension and termination',
    body: (
      <p>
        We may remove a listing, a review or a message, limit what an account can do, or suspend or
        close an account, if we believe it breaks these terms or puts other members at risk. Where
        we can, we will tell you why. Money held for orders that were properly completed will still
        be released to the seller, unless it is subject to a report or a chargeback.{' '}
        <Blank>notice and appeal process</Blank>.
      </p>
    ),
  },
  {
    id: 'deleting-account',
    title: 'Deleting your account',
    body: (
      <>
        <p>
          You can delete your account from your account settings. Before you can, you must transfer
          or delete any shop you own, and every order you are part of, as buyer or seller, must be
          finished: completed, refunded or resolved. Deleting your account takes down your listings
          and removes your profile and the photographs you uploaded.
        </p>
        <p>
          Orders are kept after deletion, because they are a record that a sale happened and for how
          much. The other person still sees the order, with you shown as a &ldquo;Former
          member&rdquo;. The <Link href="/privacy#retention">privacy policy</Link> explains what is
          kept and what is removed.
        </p>
      </>
    ),
  },
  {
    id: 'disclaimers',
    title: 'Disclaimers',
    body: (
      <p>
        Nessi is provided “as is” and “as available”. To the fullest extent the law allows, we make
        no promises about the gear listed here, the members who list it, or Nessi always being
        available or free of errors. Some states do not allow some of these disclaimers, so they may
        not all apply to you.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Limitation of liability',
    body: (
      <p>
        To the fullest extent the law allows, Nessi is not liable for indirect, incidental or
        consequential losses, or for loss of profits or data, arising from your use of Nessi or from
        a sale between members. Our total liability to you for any claim is limited to{' '}
        <Blank>cap, for example the fees Nessi received from you in the twelve months before</Blank>
        .
      </p>
    ),
  },
  {
    id: 'disputes',
    title: 'Disputes and governing law',
    body: (
      <>
        <p>
          A disagreement between a buyer and a seller about an order goes through “Report a problem”
          while the payment is held, as described under Buying.
        </p>
        <p>
          If you have a disagreement with Nessi itself, write to <Support /> first; most things can
          be settled that way. These terms are governed by the laws of the State of{' '}
          <Blank>state</Blank>, and any claim that cannot be settled informally will be resolved in{' '}
          <Blank>courts or arbitration, venue, and any class action waiver</Blank>.
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <p>
        We may change these terms. When we do, we will update the date at the top of this page, and
        for a change that matters we will tell you by email or on Nessi at least{' '}
        <Blank>notice period</Blank> before it applies. If you keep using Nessi after that, the new
        terms apply to you.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about these terms, or about an order: <Support />. If something is wrong with an
        order, write before your three-day check ends. Answers to common questions are on{' '}
        <Link href="/help">Help</Link>.
      </p>
    ),
  },
];

const NUMBERED = SECTIONS.map((section, index) => ({
  ...section,
  title: `${index + 1}. ${section.title}`,
}));

export default function TermsPage() {
  return (
    <ProsePage
      title="Terms of service"
      meta={`Last updated ${DRAFT_DATE}`}
      intro="The rules for buying and selling on Nessi, in plain words."
      noticeLabel="Draft for review"
      notice={
        <>
          This is a first draft, written on {DRAFT_DATE}, and it is not in effect. It has not been
          reviewed by a lawyer, it is not a contract between you and Nessi, and it will change
          before launch. Places where a decision is still open are marked. How buying works today is
          on <Link href="/buying">How buying works</Link>.
        </>
      }
    >
      <h2 id="short-version">The short version</h2>
      <ul>
        <li>
          Nessi is where the sale happens. The sale itself is between the buyer and the seller.
        </li>
        <li>
          Buyers pay by card. Nessi holds the money until the buyer has the gear and has had three
          days to check it, then pays the seller.
        </li>
        <li>
          If something is wrong, report it from the order before the three days end. A person
          reviews it by hand.
        </li>
        <li>Sellers pay 6 percent when something sells, or 99¢ under $15. Listing is free.</li>
        <li>Describe gear honestly, keep the deal on Nessi, and treat people decently.</li>
      </ul>

      <ProseContents sections={NUMBERED} />

      {NUMBERED.map((section) => (
        <section key={section.id} aria-labelledby={section.id}>
          <h2 id={section.id}>{section.title}</h2>
          {section.body}
        </section>
      ))}
    </ProsePage>
  );
}
