import type { ReactNode } from 'react';
// eslint-disable-next-line no-restricted-imports -- the library shows every drawing
import {
  AddressDoodle,
  BellDoodle,
  CartDoodle,
  DeclinedDoodle,
  DoneDoodle,
  FiltersDoodle,
  FollowingDoodle,
  HookDoodle,
  LockDoodle,
  MessagesDoodle,
  NetDoodle,
  OrdersDoodle,
  PhotosDoodle,
  ReviewsDoodle,
  SalesDoodle,
  SavedDoodle,
  SearchDoodle,
  ShieldDoodle,
  ShopDoodle,
  SnappedDoodle,
  SwitchDoodle,
  WaitingDoodle,
} from '@/components/media/doodle';
import styles from './doodle-showcase.module.scss';

/**
 * Every doodle, by the name it is imported under, with the state it stands for.
 *
 * The list lives here and not in the shared module on purpose: a lookup beside the drawings would
 * ship all of them to every page that shows one. A new drawing is added there and listed here.
 */
const DOODLES: { name: string; drawing: ReactNode; stands: string }[] = [
  { name: 'CartDoodle', drawing: <CartDoodle />, stands: 'Empty cart, nothing to check out' },
  { name: 'SearchDoodle', drawing: <SearchDoodle />, stands: 'A search that found nothing' },
  { name: 'NetDoodle', drawing: <NetDoodle />, stands: 'No gear listed here right now' },
  { name: 'FiltersDoodle', drawing: <FiltersDoodle />, stands: 'Filters ruled everything out' },
  { name: 'MessagesDoodle', drawing: <MessagesDoodle />, stands: 'No messages, none picked' },
  { name: 'ReviewsDoodle', drawing: <ReviewsDoodle />, stands: 'No reviews yet' },
  { name: 'SalesDoodle', drawing: <SalesDoodle />, stands: 'No sales yet, none picked' },
  { name: 'OrdersDoodle', drawing: <OrdersDoodle />, stands: 'Nothing bought, none picked' },
  { name: 'SavedDoodle', drawing: <SavedDoodle />, stands: 'Nothing saved yet' },
  { name: 'FollowingDoodle', drawing: <FollowingDoodle />, stands: 'Not following anyone yet' },
  { name: 'ShieldDoodle', drawing: <ShieldDoodle />, stands: 'Nobody blocked' },
  { name: 'BellDoodle', drawing: <BellDoodle />, stands: 'No activity yet' },
  { name: 'DoneDoodle', drawing: <DoneDoodle />, stands: 'All caught up, order placed' },
  { name: 'AddressDoodle', drawing: <AddressDoodle />, stands: 'No shipping address yet' },
  { name: 'ShopDoodle', drawing: <ShopDoodle />, stands: 'No shops, open your own' },
  { name: 'SwitchDoodle', drawing: <SwitchDoodle />, stands: 'Switch to a shop first' },
  { name: 'LockDoodle', drawing: <LockDoodle />, stands: 'Not part of your role' },
  { name: 'PhotosDoodle', drawing: <PhotosDoodle />, stands: 'A listing with no photos' },
  { name: 'HookDoodle', drawing: <HookDoodle />, stands: '404: the one that got away' },
  { name: 'SnappedDoodle', drawing: <SnappedDoodle />, stands: 'Something broke on our end' },
  { name: 'DeclinedDoodle', drawing: <DeclinedDoodle />, stands: 'Payment did not go through' },
  { name: 'WaitingDoodle', drawing: <WaitingDoodle />, stands: 'Paid, orders still on the way' },
];

/** The doodles at the empty state's size and line weight, on the card they are shown on here. */
export default function DoodleShowcase() {
  return (
    <ul className={styles.grid}>
      {DOODLES.map(({ name, drawing, stands }) => (
        <li key={name} className={styles.cell}>
          <span className={styles.frame}>{drawing}</span>
          <code className={styles.name}>{name}</code>
          <span className={styles.stands}>{stands}</span>
        </li>
      ))}
    </ul>
  );
}
