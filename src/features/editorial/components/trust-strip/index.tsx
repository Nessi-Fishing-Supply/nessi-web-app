import Link from 'next/link';
import { HiOutlineClock, HiOutlineShieldCheck, HiOutlineUserGroup } from 'react-icons/hi';
import Container from '@/components/layout/container';
import styles from './trust-strip.module.scss';

/**
 * What Nessi is and why to trust it, directly under the hero.
 *
 * Home used to open on one featured listing and say nothing about the place. Every claim here is
 * one the code makes true (src/features/orders/CLAUDE.md): payment is captured into escrow
 * (`escrow_status = 'held'`) and released on the buyer's accept or when the verification window
 * closes; that window is three days after delivery (`verification_deadline`); sellers are members
 * or shops, each with a profile and reviews. If the escrow rules change, change this copy.
 */
const POINTS = [
  {
    icon: HiOutlineShieldCheck,
    title: 'Paid when it arrives',
    body: 'Your payment is held until the gear gets to you. The seller is paid after.',
  },
  {
    icon: HiOutlineUserGroup,
    title: 'Real anglers and shops',
    body: 'Every seller is a member or a shop with a profile and ratings you can read first.',
  },
  {
    icon: HiOutlineClock,
    title: 'Three days to check it',
    body: 'Once it is delivered you have three days to accept it or raise a problem.',
  },
];

export default function TrustStrip() {
  return (
    <section className={styles.strip} aria-labelledby="home-trust">
      <Container>
        <p id="home-trust" className={styles.lede}>
          Nessi is where anglers buy and sell used fishing gear, rod to reel to lure, from each
          other.
        </p>
        <ul className={styles.points}>
          {POINTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className={styles.point}>
              <Icon className={styles.icon} aria-hidden="true" />
              <div>
                <h2 className={styles.pointTitle}>{title}</h2>
                <p className={styles.pointBody}>{body}</p>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/buying" className={styles.link}>
          How buying works
        </Link>
      </Container>
    </section>
  );
}
