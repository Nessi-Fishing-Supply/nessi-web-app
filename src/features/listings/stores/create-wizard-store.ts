import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import createSelectors from '@/libs/create-selectors';
import type { ListingAttributes } from '@/features/listings/config/attributes';

interface CreateWizardState {
  step: number;
  photoCount: number;
  category: string | null;
  condition: string | null;
  title: string;
  description: string;
  priceCents: number;
  shippingPreference: 'ship' | 'local_pickup';
  shippingPaidBy: 'buyer' | 'seller' | null;
  weightOz: number;
  /** Buyer-paid flat rate, in cents. Checkout refuses a buyer-paid listing without one. */
  shippingPriceCents: number;
  /** "Also offer local pickup" on a listing that ships. Pickup-only is `shippingPreference`. */
  localPickup: boolean;
  /** Where pickup happens — city and state only, never a street. */
  locationCity: string;
  locationState: string;
  /** Per-category gear attributes (`config/attributes.ts`). Cleared when the category changes. */
  attributes: ListingAttributes;
  draftId: string | null;
  setStep: (step: number) => void;
  setField: <K extends keyof Omit<CreateWizardState, 'setStep' | 'setField' | 'reset'>>(
    key: K,
    value: Omit<CreateWizardState, 'setStep' | 'setField' | 'reset'>[K],
  ) => void;
  reset: () => void;
}

const defaults = {
  step: 1,
  photoCount: 0,
  category: null,
  condition: null,
  title: '',
  description: '',
  priceCents: 0,
  shippingPreference: 'ship' as const,
  shippingPaidBy: 'buyer' as const,
  weightOz: 0,
  shippingPriceCents: 0,
  localPickup: false,
  locationCity: '',
  locationState: '',
  attributes: {} as ListingAttributes,
  draftId: null,
};

const useCreateWizardStoreBase = create<CreateWizardState>()(
  persist(
    (set) => ({
      ...defaults,
      setStep: (step) => set({ step }),
      setField: (key, value) => set({ [key]: value } as Partial<CreateWizardState>),
      reset: () => set(defaults),
    }),
    {
      name: 'nessi-create-wizard',
    },
  ),
);

const useCreateWizardStore = createSelectors(useCreateWizardStoreBase);

export default useCreateWizardStore;
