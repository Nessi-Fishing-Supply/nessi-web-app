'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import {
  abandonCheckout,
  getCheckoutStatus,
  getCurrentCheckout,
  payWithTestPayment,
  startCheckout,
  startPayment,
} from '@/features/checkout/services/checkout';
import type {
  CheckoutStatusResponse,
  TestPaymentOutcome,
} from '@/features/checkout/types/checkout';

const checkoutKey = (userId?: string) => ['checkout', userId] as const;

/** The buyer's checkout in progress — what a reload resumes. Never cached across visits. */
export function useCurrentCheckout() {
  const { user } = useAuth();
  return useQuery({
    queryKey: checkoutKey(user?.id),
    queryFn: getCurrentCheckout,
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
}

export function useStartCheckout() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (addressId: string | null) => startCheckout(addressId),
    onSuccess: (checkout) => {
      queryClient.setQueryData(checkoutKey(user?.id), checkout);
    },
    onSettled: () => {
      // Holds change what the cart and listing pages show.
      queryClient.invalidateQueries({ queryKey: ['reservations', user?.id] });
    },
  });
}

export function useAbandonCheckout() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (id: string) => abandonCheckout(id),
    onSettled: () => {
      queryClient.setQueryData(checkoutKey(user?.id), null);
      queryClient.invalidateQueries({ queryKey: ['reservations', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['cart', user?.id] });
    },
  });
}

export function useStartPayment() {
  return useMutation({ mutationFn: (id: string) => startPayment(id) });
}

/** Local test payments only (the server reports `mode: 'test'` from the payment step). */
export function useTestPayment() {
  return useMutation({
    mutationFn: ({ id, outcome }: { id: string; outcome: TestPaymentOutcome }) =>
      payWithTestPayment(id, outcome),
  });
}

const isSettled = (s?: CheckoutStatusResponse) =>
  !!s &&
  (s.status === 'completed' ||
    s.status === 'refunded' ||
    s.paymentStatus === 'requires_payment_method' ||
    s.paymentStatus === 'canceled');

/**
 * Polls the confirmation page's checkout until the webhook has created its orders (or the payment
 * is known to have failed), every 2 seconds for up to `maxPolls` tries.
 */
export function useCheckoutStatus(id: string | null, maxPolls = 30) {
  return useQuery({
    queryKey: ['checkout-status', id],
    queryFn: () => getCheckoutStatus(id!),
    enabled: !!id,
    refetchInterval: (query) =>
      isSettled(query.state.data) || query.state.dataUpdateCount >= maxPolls ? false : 2000,
    staleTime: 0,
  });
}
