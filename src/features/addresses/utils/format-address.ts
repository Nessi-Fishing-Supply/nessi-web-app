import type { Address } from '@/features/addresses/types/address';

/** The heading for a saved address: its name if it has one, else the street. */
export function addressTitle(address: Pick<Address, 'label' | 'line1'>): string {
  return address.label?.trim() || address.line1;
}
