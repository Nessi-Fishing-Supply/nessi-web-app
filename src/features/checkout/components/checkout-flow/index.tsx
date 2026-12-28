'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { HiOutlineArrowLeft, HiOutlineLocationMarker } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Container from '@/components/layout/container';
import EmptyState from '@/components/layout/empty-state';
import { CartDoodle } from '@/components/media/doodle/cart';
import Stepper from '@/components/layout/stepper';
import InlineBanner from '@/components/indicators/inline-banner';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useShellIdentity } from '@/features/shell/hooks/use-shell-identity';
import { useAddresses } from '@/features/addresses/hooks/use-addresses';
import AddressFormModal from '@/features/addresses/components/address-form-modal';
import { useCart, useRemoveFromCart } from '@/features/cart/hooks/use-cart';
import { useGuestCart } from '@/features/cart/hooks/use-guest-cart';
import useCartMergeStore from '@/features/cart/stores/cart-merge-store';
import { cartEstimate, checkoutMatchesCart } from '@/features/checkout/utils/cart-estimate';
import { formatPriceExact } from '@/features/shared/utils/format';
import { resolveFulfillment } from '@/features/listings/utils/fulfillment';
import { heldLinesNotice, splitHeldLines } from '@/features/cart/utils/hold-state';
import {
  useAbandonCheckout,
  useCurrentCheckout,
  useStartCheckout,
  useStartPayment,
  useTestPayment,
} from '@/features/checkout/hooks/use-checkout';
import { CheckoutRequestError } from '@/features/checkout/services/checkout';
import { isRemovable } from '@/features/checkout/utils/problem-copy';
import type { CheckoutProblem, CheckoutSummary } from '@/features/checkout/types/checkout';
import AddressStep from '@/features/checkout/components/address-step';
import ReviewStep from '@/features/checkout/components/review-step';
import type { TestPaymentChoice } from '@/features/checkout/components/pay-step';
import { isStripeConfiguredInBrowser } from '@/features/checkout/utils/stripe-config';
import OrderSummary from '@/features/checkout/components/order-summary';
import HoldNotice from '@/features/checkout/components/hold-notice';
import ProblemBanner from '@/features/checkout/components/problem-banner';
import { useFocusOnChange } from '@/features/shared/hooks/use-focus-on-change';
import styles from './checkout-flow.module.scss';

type PayModule = typeof import('@/features/checkout/components/pay-step');
/** The checkout's one Stripe chunk (Payment Element, `Elements`, the Stripe.js loader). */
const loadPayModule = () => import('@/features/checkout/components/pay-step');

type Step = 'address' | 'review' | 'pay';
const STEP_NUMBER: Record<Step, number> = { address: 1, review: 2, pay: 3 };
const STEP_BY_NUMBER: Step[] = ['address', 'review', 'pay'];
/** The visually hidden heading each step opens with; focus moves to it on every step change. */
const STEP_HEADING: Record<Step, string> = {
  address: 'Step 1 of 3: Shipping Address',
  review: 'Step 2 of 3: Review Your Order',
  pay: 'Step 3 of 3: Pay',
};

type PayState =
  | { for: string; state: 'loading' }
  | { for: string; state: 'ready'; clientSecret: string }
  | { for: string; state: 'not_configured' }
  /** The server runs with test payments: a labeled test payment replaces the card form. */
  | { for: string; state: 'test' }
  | { for: string; state: 'error'; message: string };

interface Action {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}

/**
 * `/checkout`: address → review → pay, one page whose step lives in `?step=` so the browser's back
 * button and a reload both land where the shopper was. The checkout itself — lines, totals, holds,
 * the PaymentIntent — lives on the server, so a reload resumes it from `GET /api/checkout`.
 */
export default function CheckoutFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();
  const { memberName } = useShellIdentity();

  const current = useCurrentCheckout();
  const addresses = useAddresses();
  const cart = useCart();
  const start = useStartCheckout();
  const abandon = useAbandonCheckout();
  const payment = useStartPayment();
  const removeFromCart = useRemoveFromCart();
  const testPayment = useTestPayment();

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [problems, setProblems] = useState<CheckoutProblem[]>([]);
  const [startError, setStartError] = useState<string | null>(null);
  const [holdEnded, setHoldEnded] = useState(false);
  const [pay, setPay] = useState<PayState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [testOutcome, setTestOutcome] = useState<TestPaymentChoice>('succeed');
  const [awaitingAuthentication, setAwaitingAuthentication] = useState(false);

  // Lines another shopper holds stay in the cart and are left out of this checkout (the server
  // leaves them out too), so nothing here counts them.
  const { buyable: buyableCart, held: heldCart } = useMemo(
    () => splitHeldLines(cart.data ?? []),
    [cart.data],
  );
  const heldNotice = heldLinesNotice(heldCart.length);

  // Signing in from a guest cart merges it into the account's cart. Until that is done (and the
  // merged cart fetched), nothing here prices or holds anything: the summary would be stale.
  const mergeRunning = useCartMergeStore.use.merging();
  const mergeFailed = useCartMergeStore.use.failed();
  const cartChanged = useCartMergeStore.use.cartChanged();
  const guestCartCount = useGuestCart().count;
  const mergePending = mergeRunning || (!!user && guestCartCount > 0 && !mergeFailed);

  const record = current.data ?? null;
  // A checkout opened before the merge priced a different cart: start afresh rather than resume it.
  const staleAfterMerge =
    cartChanged &&
    record?.status === 'open' &&
    !cart.isFetching &&
    !checkoutMatchesCart(record.lines, buyableCart);
  const checkout: CheckoutSummary | null =
    record?.status === 'open' && !holdEnded && !staleAfterMerge ? record : null;
  const lapsed = holdEnded || record?.status === 'expired';

  // Only a shipped line needs an address. A cart of nothing but local-pickup lines skips the
  // address step: checkout starts without one and opens on Review.
  const needsAddress = checkout
    ? checkout.shippingAddress !== null
    : buyableCart.some(
        (item) => resolveFulfillment(item.listing, item.fulfillment_method) !== 'pickup',
      );

  const urlStep = searchParams.get('step');
  const step: Step = checkout
    ? urlStep === 'pay' || (urlStep === 'address' && needsAddress)
      ? urlStep
      : 'review'
    : 'address';

  // Stripe's code is needed only to pay: it starts loading when the buyer reaches the review
  // step (the step before), so the card form never waits on it and no earlier step carries it.
  const [payModule, setPayModule] = useState<PayModule | null>(null);
  const needsPayModule = step === 'review' || step === 'pay';
  useEffect(() => {
    if (!needsPayModule || payModule) return;
    let live = true;
    void loadPayModule().then((module) => {
      if (live) setPayModule(module);
    });
    return () => {
      live = false;
    };
  }, [needsPayModule, payModule]);

  // Continue swaps the step body and the button that had focus goes with it. Move focus to the
  // new step's heading so a keyboard user keeps their place and a screen reader says where they
  // are (audit A-S9), as the sell wizards do.
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  // A just-saved address: its radio takes focus once the refreshed list renders it (A-M15c).
  const [focusAddressId, setFocusAddressId] = useState<string | null>(null);
  const clearFocusAddress = useCallback(() => setFocusAddressId(null), []);
  useFocusOnChange(stepHeadingRef, step);

  const goTo = useCallback(
    (next: Step) => {
      router.replace(next === 'address' ? '/checkout?step=address' : `/checkout?step=${next}`, {
        scroll: false,
      });
      window.scrollTo({ top: 0 });
    },
    [router],
  );

  // The merge added lines the buyer did not just choose: show them the cart before charging.
  useEffect(() => {
    if (mergePending) return;
    if (useCartMergeStore.getState().consumeReturnToCart()) router.replace('/cart');
  }, [mergePending, router]);

  // Shops sell; members buy. Same rule as the cart.
  useEffect(() => {
    if (activeContext.type === 'shop') router.replace('/');
  }, [activeContext.type, router]);

  // Preselect: the address this checkout was started with, else the default, else the first.
  useEffect(() => {
    if (selectedAddressId || !addresses.data?.length) return;
    const fromCheckout = addresses.data.find((a) => a.id === record?.addressId);
    const preferred = fromCheckout ?? addresses.data.find((a) => a.is_default) ?? addresses.data[0];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preselects once the async address list arrives; the user can then change the selection, so it cannot be derived
    setSelectedAddressId(preferred.id);
  }, [addresses.data, record?.addressId, selectedAddressId]);

  // Entering the pay step prepares the PaymentIntent once per checkout.
  useEffect(() => {
    if (step !== 'pay' || !checkout || pay?.for === checkout.id) return;
    // Always ask the server, even without a browser key: it re-checks every held listing first.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- marks the PaymentIntent request in flight as the effect starts it, which guards against a second start
    setPay({ for: checkout.id, state: 'loading' });
    payment.mutate(checkout.id, {
      onSuccess: (result) => {
        if (result.state === 'paid') {
          router.push(`/checkout/complete?checkout=${checkout.id}`);
          return;
        }
        setPay(
          result.mode === 'test'
            ? { for: checkout.id, state: 'test' }
            : isStripeConfiguredInBrowser && result.clientSecret
              ? { for: checkout.id, state: 'ready', clientSecret: result.clientSecret }
              : { for: checkout.id, state: 'not_configured' },
        );
        if (result.expiresAt !== checkout.expiresAt) {
          queryClient.setQueryData(['checkout', user?.id], {
            ...checkout,
            expiresAt: result.expiresAt,
          });
        }
      },
      onError: (error) => {
        if (error instanceof CheckoutRequestError && error.code === 'payments_not_configured') {
          setPay({ for: checkout.id, state: 'not_configured' });
        } else if (error instanceof CheckoutRequestError && error.code === 'checkout_expired') {
          setHoldEnded(true);
        } else if (error instanceof CheckoutRequestError && error.code === 'items_unavailable') {
          // The server closed the checkout; name what changed and start over from the address.
          setProblems(error.problems);
          queryClient.setQueryData(['checkout', user?.id], null);
          queryClient.invalidateQueries({ queryKey: ['cart', user?.id] });
          goTo('address');
        } else {
          setPay({ for: checkout.id, state: 'error', message: error.message });
        }
      },
    });
  }, [step, checkout, pay?.for, payment, router, queryClient, user?.id, goTo]);

  const handleHoldExpired = useCallback(() => {
    if (submitting) return;
    setHoldEnded(true);
    setPay(null);
    queryClient.invalidateQueries({ queryKey: ['checkout', user?.id] });
  }, [queryClient, submitting, user?.id]);

  /** Test payments only: send the chosen outcome, or finish the "bank" confirmation. */
  function payWithTest(checkoutId: string) {
    if (submitting) return;
    setSubmitting(true);
    setPayError(null);
    testPayment.mutate(
      {
        id: checkoutId,
        outcome: awaitingAuthentication ? 'complete_authentication' : testOutcome,
      },
      {
        onSuccess: (result) => {
          if (result.state === 'paid') {
            router.push(`/checkout/complete?checkout=${checkoutId}`);
            return;
          }
          setSubmitting(false);
          if (result.state === 'requires_action') {
            setAwaitingAuthentication(true);
          } else {
            setAwaitingAuthentication(false);
            setPayError(result.message ?? 'The test payment was declined.');
          }
        },
        onError: (error) => {
          setSubmitting(false);
          setAwaitingAuthentication(false);
          if (error instanceof CheckoutRequestError && error.code === 'checkout_expired') {
            setHoldEnded(true);
          } else {
            setPayError(error.message);
          }
        },
      },
    );
  }

  function startWithAddress() {
    if (needsAddress && !selectedAddressId) return;
    const addressId = needsAddress ? selectedAddressId : null;
    // Same address as the live checkout: nothing to redo.
    if (checkout && checkout.addressId === addressId) {
      goTo('review');
      return;
    }
    setStartError(null);
    start.mutate(addressId, {
      onSuccess: () => {
        useCartMergeStore.getState().checkoutStarted();
        setProblems([]);
        setHoldEnded(false);
        setPay(null);
        setPayError(null);
        goTo('review');
      },
      onError: (error) => {
        if (error instanceof CheckoutRequestError && error.problems.length > 0) {
          setProblems(error.problems);
        } else {
          setStartError(error.message);
        }
        window.scrollTo({ top: 0 });
      },
    });
  }

  async function removeProblemsAndContinue() {
    setIsRemoving(true);
    try {
      await Promise.all(
        problems
          .filter(isRemovable)
          .map((p) => removeFromCart.mutateAsync(p.cartItemId).catch(() => undefined)),
      );
      setProblems([]);
      await queryClient.invalidateQueries({ queryKey: ['cart', user?.id] });
      startWithAddress();
    } finally {
      setIsRemoving(false);
    }
  }

  function backToCart() {
    if (checkout) {
      abandon.mutate(checkout.id, { onSettled: () => router.push('/cart') });
    } else {
      router.push('/cart');
    }
  }

  // Pickup-only: there is no address to choose, so start (and hold the items) straight away, once.
  const autoStarted = useRef(false);
  const cartReady = !cart.isLoading && buyableCart.length > 0;
  useEffect(() => {
    if (autoStarted.current || checkout || needsAddress || !cartReady) return;
    if (current.isLoading || start.isPending || problems.length > 0 || startError) return;
    if (mergePending || useCartMergeStore.getState().returnToCart) return;
    autoStarted.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts the pickup-only checkout mutation, which clears error state first
    startWithAddress();
    // startWithAddress reads the same state listed here; it is not memoized.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    checkout,
    needsAddress,
    cartReady,
    current.isLoading,
    start.isPending,
    problems,
    startError,
    mergePending,
  ]);

  // Before checkout starts, the summary shows what the cart already showed (same arithmetic);
  // the server's numbers replace it from Review on, and they agree.
  const cartTotals = useMemo(() => cartEstimate(buyableCart), [buyableCart]);

  if (activeContext.type === 'shop') return null;

  const loading = authLoading || current.isLoading || cart.isLoading || mergePending;
  if (loading) {
    return (
      <Container className={styles.page}>
        <SkeletonGroup label="Loading checkout">
          <span className={styles.skeletonTitle}>
            <Skeleton height="100%" />
          </span>
          <div className={styles.layout}>
            <div className={styles.main}>
              <Skeleton height="thumb-2xl" radius="lg" />
              <Skeleton height="thumb-2xl" radius="lg" />
            </div>
            <div className={styles.aside}>
              <Skeleton height="dimension-sm" radius="lg" />
            </div>
          </div>
        </SkeletonGroup>
      </Container>
    );
  }

  if (!checkout && cartTotals.itemCount === 0) {
    return (
      <Container className={styles.page}>
        <h1 className={styles.pageTitle}>Checkout</h1>
        <EmptyState
          compact
          icon={<CartDoodle />}
          message="Nothing to Check Out"
          description={
            heldCart.length > 0
              ? 'Everything in your cart is held by another shopper right now. It may come back — it stays in your cart.'
              : 'Your cart is empty. Find something worth casting for, then come back.'
          }
          ctaLabel={heldCart.length > 0 ? 'Back to Cart' : 'Browse Gear'}
          ctaHref={heldCart.length > 0 ? '/cart' : '/search'}
        />
      </Container>
    );
  }

  // ---------- Per-step content ----------

  const summaryNumbers = checkout
    ? {
        itemCount: checkout.totals.itemCount,
        subtotalCents: checkout.totals.subtotalCents,
        shippingCents: checkout.totals.shippingCents,
      }
    : {
        itemCount: cartTotals.itemCount,
        subtotalCents: cartTotals.subtotalCents,
        shippingCents: cartTotals.shippingCents,
      };

  const totalLabel =
    summaryNumbers.shippingCents === null
      ? formatPriceExact(summaryNumbers.subtotalCents)
      : formatPriceExact(summaryNumbers.subtotalCents + summaryNumbers.shippingCents);

  let main: ReactNode;
  let action: Action | null = null;

  if (step === 'address' && !needsAddress) {
    main = (
      <section className={styles.pickupStart} aria-live="polite">
        <HiOutlineLocationMarker className={styles.pickupStartIcon} aria-hidden="true" />
        <div>
          <h2 className={styles.pickupStartTitle}>Local Pickup, No Address Needed</h2>
          <p className={styles.pickupStartText}>
            Everything here is collected from the seller, so we skip straight to your order.
          </p>
        </div>
      </section>
    );
    action = {
      label: 'Review Order',
      onClick: startWithAddress,
      loading: start.isPending,
    };
  } else if (step === 'address') {
    main = (
      <AddressStep
        addresses={addresses.data}
        isLoading={addresses.isLoading}
        selectedId={selectedAddressId}
        onSelect={setSelectedAddressId}
        onAdd={() => setIsAddOpen(true)}
        recipientName={memberName ?? ''}
        focusId={focusAddressId}
        onFocused={clearFocusAddress}
      />
    );
    action = {
      label: 'Review Order',
      onClick: startWithAddress,
      disabled: !selectedAddressId,
      loading: start.isPending,
    };
  } else if (step === 'review' && checkout) {
    main = <ReviewStep checkout={checkout} onChangeAddress={() => goTo('address')} />;
    action = { label: 'Continue to Payment', onClick: () => goTo('pay') };
  } else if (checkout) {
    const payState =
      pay?.for === checkout.id ? (pay.state === 'error' ? 'error' : pay.state) : 'loading';
    const PayStep = payModule?.default;
    main = !PayStep ? (
      <SkeletonGroup label="Loading the card form">
        <Skeleton height="button" />
        <Skeleton height="button" />
      </SkeletonGroup>
    ) : (
      <PayStep
        state={payState}
        error={payError ?? (pay?.state === 'error' ? pay.message : null)}
        holdEnded={lapsed}
        test={{
          outcome: testOutcome,
          onOutcome: setTestOutcome,
          awaitingAuthentication,
          disabled: submitting,
        }}
      />
    );
  }

  const isPayReady =
    step === 'pay' && checkout && pay?.for === checkout.id && pay.state === 'ready';

  const renderAction = (where: 'summary' | 'bar') => {
    const fullWidth = where === 'summary';
    if (step === 'pay' && checkout) {
      if (payModule && pay?.for === checkout.id && pay.state === 'test') {
        const { TestPayButton } = payModule;
        return (
          <TestPayButton
            amountCents={checkout.totals.totalCents}
            awaitingAuthentication={awaitingAuthentication}
            submitting={submitting}
            disabled={lapsed}
            onPay={() => payWithTest(checkout.id)}
            fullWidth={fullWidth}
          />
        );
      }
      if (payModule && isPayReady) {
        const { PayButton } = payModule;
        return (
          <PayButton
            checkoutId={checkout.id}
            amountCents={checkout.totals.totalCents}
            submitting={submitting}
            onSubmitting={setSubmitting}
            onError={setPayError}
            onPaid={() => router.push(`/checkout/complete?checkout=${checkout.id}`)}
            fullWidth={fullWidth}
          />
        );
      }
      return (
        <Button variant="primary" size="lg" fullWidth={fullWidth} disabled>
          Pay {formatPriceExact(checkout.totals.totalCents)}
        </Button>
      );
    }
    if (!action) return null;
    return (
      <Button
        variant="primary"
        size="lg"
        fullWidth={fullWidth}
        onClick={action.onClick}
        disabled={action.disabled}
        loading={action.loading}
      >
        {action.label}
      </Button>
    );
  };

  const reachable = checkout ? 3 : 1;

  const frame = (
    <Container className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.pageTitle}>Checkout</h1>
        <button
          type="button"
          className={styles.backLink}
          onClick={backToCart}
          disabled={abandon.isPending}
        >
          <HiOutlineArrowLeft aria-hidden="true" />
          Back to Cart
        </button>
      </div>

      <Stepper
        ariaLabel="Checkout Steps"
        className={styles.stepper}
        steps={[
          {
            label: 'Address',
            skipped: !needsAddress,
            skippedNote: 'pickup order',
            disabled: !needsAddress,
          },
          { label: 'Review' },
          { label: 'Pay' },
        ]}
        current={STEP_NUMBER[step]}
        reachable={reachable}
        onStepClick={(n) => {
          if (n === 1 && !needsAddress) return;
          if (n <= reachable) goTo(STEP_BY_NUMBER[n - 1]);
        }}
      />
      {/* Phone only: the stepper shows numbers there, so a skipped step would be a bare dash. The
          stepper's own name already says it, so this line is not read twice. */}
      {!needsAddress && (
        <p className={styles.stepNote} aria-hidden="true">
          Pickup order: no address needed
        </p>
      )}

      <div className={styles.banners}>
        {lapsed && (
          <InlineBanner
            variant="warning"
            title="Your Hold Ended"
            description="The items went back on sale. Confirm your address to hold them again — nothing was charged."
          />
        )}
        {checkout && (
          <HoldNotice expiresAt={checkout.expiresAt} onExpired={handleHoldExpired} step={step} />
        )}
        {heldNotice && (
          <InlineBanner variant="info" title="Not in This Order" description={heldNotice} />
        )}
        {problems.length > 0 && (
          <ProblemBanner
            problems={problems}
            onRemoveAndContinue={removeProblemsAndContinue}
            isRemoving={isRemoving}
          />
        )}
        {startError && (
          <InlineBanner variant="error" title="Couldn’t start checkout" description={startError} />
        )}
      </div>

      <div className={styles.layout}>
        <div className={styles.main}>
          <h2 ref={stepHeadingRef} tabIndex={-1} className="sr-only">
            {STEP_HEADING[step]}
          </h2>
          {main}
        </div>
        <aside className={styles.aside} aria-label="Order Summary">
          <OrderSummary
            itemCount={summaryNumbers.itemCount}
            subtotalCents={summaryNumbers.subtotalCents}
            shippingCents={summaryNumbers.shippingCents}
            pickupOnly={!needsAddress}
            action={renderAction('summary')}
            note="Nessi’s fee comes out of the seller’s side. You pay what you see here."
          />
        </aside>
      </div>

      <div className={styles.bar} data-action-bar="lg">
        <div className={styles.barTotal}>
          <span className={styles.barLabel}>
            {summaryNumbers.shippingCents === null ? 'Subtotal' : 'Total'}
          </span>
          <span className={styles.barValue}>{totalLabel}</span>
        </div>
        <div className={styles.barAction}>{renderAction('bar')}</div>
      </div>

      <AddressFormModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSaved={(address) => {
          setSelectedAddressId(address.id);
          setFocusAddressId(address.id);
        }}
      />
    </Container>
  );

  if (payModule && isPayReady && pay?.state === 'ready') {
    const { Elements, getStripePromise, stripeAppearance } = payModule;
    return (
      <Elements
        key={pay.clientSecret}
        stripe={getStripePromise()}
        options={{ clientSecret: pay.clientSecret, appearance: stripeAppearance() }}
      >
        {frame}
      </Elements>
    );
  }

  return frame;
}
