import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import ProsePage, { ProseContents } from '@/components/layout/prose-page';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'A draft of what Nessi collects, why, and who else sees it, under review and not yet in effect.',
};

/**
 * A first-pass DRAFT for counsel — see the note on the terms page. Every statement describes what
 * the application does today and can be checked against the code:
 *  - processors: Supabase (database, sign-in, file storage), Stripe (`@stripe/stripe-js` at
 *    checkout, Transfers for payouts), Resend (`src/features/email`), Vercel hosting plus
 *    Analytics and Speed Insights (`root-document.tsx`). There are no others in package.json;
 *  - public by design: listing-images and profile-assets; message-images is private and served
 *    through short-lived signed URLs (message-images-server.ts);
 *  - screening keeps the pre-redaction text (`messages.original_content`, `moderation_flags`);
 *  - browser storage: Supabase session cookies; localStorage for the guest cart, recently viewed,
 *    recent searches and a dismissed prompt; sessionStorage for a dismissed banner;
 *  - the email switches: `notifications/utils/email-preferences.ts` (messages and offers, orders,
 *    price drops; marketing has no emails);
 *  - account deletion and what survives: `api/auth/delete-account/route.ts` and the foreign keys
 *    (orders.buyer_id SET NULL with buyer_email and shipping_address kept; reviews.reviewer_id SET
 *    NULL; orders.seller_id SET NULL since 20261203000400). Photos the member sent in messages
 *    are removed, read from their messages before the delete.
 * Blanks for counsel are wrapped in <mark>; open questions are in docs/launch-checklist.md.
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
    id: 'who-we-are',
    title: 'Who We Are and What This Covers',
    body: (
      <p>
        Nessi is a marketplace for used fishing gear, operated by{' '}
        <Blank>legal name and address of the company</Blank>. This policy covers the information
        Nessi handles when you visit the site, open an account, buy, sell, message or review. It
        works alongside our <Link href="/terms">terms of service</Link>.
      </p>
    ),
  },
  {
    id: 'what-we-collect',
    title: 'What We Collect',
    body: (
      <>
        <h3>What You Give Us</h3>
        <ul>
          <li>
            <strong>Your account.</strong> Your first and last name, email address and password.
            Your password is handled by our sign-in provider and stored only in a scrambled form.
          </li>
          <li>
            <strong>Your profile.</strong> Anything you choose to add: a photo, a short bio, your
            home state, the species and techniques you fish, and how many years you have fished. The
            same goes for any shop you run: its name, photo, banner and description.
          </li>
          <li>
            <strong>Listings.</strong> Photos, descriptions, condition, price, shipping options and,
            if you offer pickup, your city and state.
          </li>
          <li>
            <strong>Orders and addresses.</strong> Shipping addresses you save, and for each order
            the items, amounts, fee, shipping address, carrier and tracking number, and the email
            address you bought with.
          </li>
          <li>
            <strong>Messages and offers.</strong> What you write to other members, photos you send
            them (up to four per message), and the offers you make, accept, decline or counter.
          </li>
          <li>
            <strong>Reviews, reports and problem reports.</strong> Reviews you write, members or
            listings you report, members you block, and what you tell us when you report a problem
            with an order.
          </li>
        </ul>
        <h3>What We Record as You Use Nessi</h3>
        <ul>
          <li>
            Listings you watch, members and shops you follow, what is in your cart, and listings you
            have viewed recently.
          </li>
          <li>
            While you are signed in, when you were last active. This is how other members can see
            that you are online when you message, and how a seller’s typical reply time is worked
            out.
          </li>
          <li>
            When our screening removes something from what you write (see below), the original text,
            kept in a record only Nessi can see.
          </li>
          <li>
            Pages visited and how fast they loaded, collected in aggregate by our hosting provider’s
            analytics, along with the technical details any website receives, such as your IP
            address, browser and device type.
          </li>
        </ul>
        <h3>Payments</h3>
        <p>
          Card details go straight to Stripe and never reach Nessi’s servers. We keep the fact of a
          payment, its amount and status, and Stripe’s reference for it. If you sell, Stripe
          collects what it needs to pay you, such as your identity and bank details, under its own
          privacy policy; Nessi keeps only the reference to your Stripe account and whether it is
          set up.
        </p>
      </>
    ),
  },
  {
    id: 'why',
    title: 'Why We Use It',
    body: (
      <ul>
        <li>To run your account and show your profile, listings and shop.</li>
        <li>
          To complete sales: take payment, hold it, tell the seller where to ship, and release the
          money or refund it.
        </li>
        <li>
          To send you email about your account and your orders, messages and offers, and price-drop
          alerts for listings you watch.
        </li>
        <li>
          To keep members safe: screening messages and listings, looking into problem reports,
          member reports and card disputes, and enforcing our terms.
        </li>
        <li>To understand how the site is used and keep it fast and working.</li>
        <li>To meet legal obligations, such as keeping records of sales.</li>
      </ul>
    ),
  },
  {
    id: 'sharing',
    title: 'Who We Share It With',
    body: (
      <>
        <p>
          <strong>The other side of a sale.</strong> When you buy, the seller sees your name and the
          shipping address for that order. Members you message see what you send them.
        </p>
        <p>
          <strong>Services that run Nessi for us.</strong> They handle your information only to
          provide their service to Nessi:
        </p>
        <ul>
          <li>
            <strong>Supabase</strong> stores our database and uploaded photos, and handles sign-in,
            including the emails that confirm your address and reset your password.
          </li>
          <li>
            <strong>Stripe</strong> processes card payments, holds funds, handles refunds and card
            disputes, and pays sellers.
          </li>
          <li>
            <strong>Resend</strong> delivers the email Nessi sends about orders, messages, offers,
            price drops and shop invitations.
          </li>
          <li>
            <strong>Vercel</strong> hosts the site, and measures page views and page speed through
            Vercel Analytics and Speed Insights.
          </li>
        </ul>
        <p>
          <strong>When the law requires it.</strong> We may share information to comply with a legal
          request, or to protect members or Nessi from fraud or harm.{' '}
          <Blank>business transfer clause</Blank>.
        </p>
        <p>We do not sell your information, and we do not show advertising.</p>
      </>
    ),
  },
  {
    id: 'public',
    title: 'What Is Public',
    body: (
      <>
        <p>Nessi is a marketplace, so some of what you give us is meant to be seen by anyone:</p>
        <ul>
          <li>
            your profile: your first and last name, photo, bio, home state and fishing details, when
            you joined, how many sales you have made, your rating, your followers and, if you sell,
            your typical reply time;
          </li>
          <li>shops and everything on their pages;</li>
          <li>
            listings and their photos, including after they sell, and the city and state of a pickup
            listing;
          </li>
          <li>reviews, shown with the reviewer’s first name and photo.</li>
        </ul>
        <p>
          Your email address, saved addresses and orders are not public. Photos you send in a
          message are private: only the people in that conversation can open them, through links
          that stop working after a short time.
        </p>
      </>
    ),
  },
  {
    id: 'screening',
    title: 'How Messages Are Screened',
    body: (
      <p>
        Before a message, listing, profile, shop page or review is saved, it is checked
        automatically. Abusive language is refused. Phone numbers, email addresses, street addresses
        and card numbers are replaced with “[removed]”, and the original text is kept for Nessi’s
        records. A message suggesting a deal outside Nessi is delivered with a reminder. Nessi staff
        may read messages when an order problem or a member is reported.
      </p>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and Local Storage',
    body: (
      <>
        <ul>
          <li>
            <strong>Sign-in cookies.</strong> When you sign in, cookies keep you signed in. They are
            needed for your account to work.
          </li>
          <li>
            <strong>Preference cookies.</strong> Two small cookies help pages show correctly. They
            hold no personal information and last up to a year:
            <ul>
              <li>
                <code>nessi-tz</code> holds your browser’s time zone name (for example
                “America/Chicago”), so dates and times show in your own time zone.
              </li>
              <li>
                <code>nessi-ctx</code> holds whether you are acting as yourself or as one of your
                shops, so your account page shows the right one. It does not say which shop.
              </li>
            </ul>
          </li>
          <li>
            <strong>Your browser’s storage.</strong> If you are not signed in, your cart and the
            listings you have viewed are kept in your browser, along with your recent searches and
            whether you have dismissed a prompt. When you sign in, your cart and recently viewed
            listings are added to your account.
          </li>
          <li>
            <strong>Stripe.</strong> At checkout, Stripe’s payment form may set its own cookies to
            prevent fraud.
          </li>
          <li>
            <strong>Analytics.</strong> Vercel Analytics and Speed Insights count visits and measure
            speed; Vercel describes them as working without cookies.
          </li>
        </ul>
        <p>We do not use advertising or cross-site tracking cookies.</p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How Long We Keep It',
    body: (
      <>
        <p>
          We keep your information while your account is open. We have not yet set fixed retention
          periods for each kind of record <Blank>retention periods</Blank>.
        </p>
        <p>When you delete your account:</p>
        <ul>
          <li>
            <strong>Removed:</strong> your sign-in, profile and profile photo; your saved addresses,
            cart, watchlist, follows, recently viewed listings and notifications; your offers and
            blocks; the reports you filed; the messages you sent, the photos you sent in them, and
            the conversations you started. Your listings are taken down and their photos deleted,
            except the photos of an item someone bought, which stay on their order.
          </li>
          <li>
            <strong>Kept:</strong> orders you bought or sold, with the email and shipping address
            recorded at the time and the listing that was sold, no longer linked to your account and
            shown to the other person as a “Former Member”; reviews you wrote, shown the same way;
            and problem reports you opened.
          </li>
        </ul>
        <p>
          You cannot delete your account while you own a shop or while an order you are part of is
          still in progress (paid, shipped, in its check window, or under review); account settings
          lists each one. Stripe, Resend and our other providers keep their own records under their
          own policies.
        </p>
      </>
    ),
  },
  {
    id: 'choices',
    title: 'Your Choices',
    body: (
      <ul>
        <li>
          <strong>Edit</strong> your profile, shop and listings at any time from your account.
        </li>
        <li>
          <strong>Email.</strong> In your notification settings you can turn off emails about
          messages and offers, orders, and price drops on your watchlist. Account emails (sign-up
          codes, password resets) are always sent. Nessi does not send marketing email today.
        </li>
        <li>
          <strong>Block</strong> a member so they cannot see your profile and listings or buy from
          you.
        </li>
        <li>
          <strong>Delete</strong> your account from your account settings, as described above.
        </li>
        <li>
          <strong>Ask us.</strong> To see, correct, or delete what we hold about you, write to{' '}
          <Support />. There is no self-serve download of your data yet.
        </li>
      </ul>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <p>
        The site is served over an encrypted connection. Database rules limit each record to the
        people who should see it, for example an order to its buyer and seller. Card details never
        reach our servers. No system is perfectly secure, and we cannot promise that yours never
        will be exposed; if a breach affects you, we will tell you as the law requires.
      </p>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <p>
        Nessi is not meant for children. Accounts are for people aged <Blank>minimum age</Blank> and
        over. Nessi does not check ages at sign-up today. If you believe a child has given us
        information, write to <Support /> and we will delete it.
      </p>
    ),
  },
  {
    id: 'state-rights',
    title: 'State Privacy Rights',
    body: (
      <p>
        Residents of some states, such as California, have specific rights over their personal
        information.{' '}
        <Blank>which state laws apply to Nessi, and the rights and disclosures each requires</Blank>
        . Until then, any member can make the requests listed under Your Choices by writing to{' '}
        <Support />.
      </p>
    ),
  },
  {
    id: 'outside-us',
    title: 'Visitors Outside the United States',
    body: (
      <p>
        Nessi is run from, and stores information in, the United States, and is built for buyers and
        sellers there. <Blank>obligations toward visitors from other countries</Blank>.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to This Policy',
    body: (
      <p>
        When we change this policy we will update the date at the top of the page, and for a change
        that matters we will tell you by email or on Nessi before it applies.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions or requests about your information: <Support />.
      </p>
    ),
  },
];

const NUMBERED = SECTIONS.map((section, index) => ({
  ...section,
  title: `${index + 1}. ${section.title}`,
}));

export default function PrivacyPage() {
  return (
    <ProsePage
      title="Privacy Policy"
      meta={`Last updated ${DRAFT_DATE}`}
      intro="What Nessi collects, why, and who else sees it."
      noticeLabel="Draft for Review"
      notice={
        <>
          This is a first draft, written on {DRAFT_DATE}, and it is not in effect. It has not been
          reviewed by a lawyer and will change before launch. What it says about how Nessi handles
          your information describes how the site works today. Places where a decision is still open
          are marked.
        </>
      }
    >
      <h2 id="short-version">The Short Version</h2>
      <ul>
        <li>
          We collect what you give us to buy and sell, and a little about how you use the site.
        </li>
        <li>Your profile, listings and reviews are public. Your email and addresses are not.</li>
        <li>Card details go to Stripe, never to us.</li>
        <li>We do not sell your information or show ads.</li>
        <li>Deleting your account removes your profile and listings; records of sales are kept.</li>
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
