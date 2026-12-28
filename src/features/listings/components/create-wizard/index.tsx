'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import Button from '@/components/controls/button';
import Stepper from '@/components/layout/stepper';
import { useToast } from '@/components/indicators/toast/context';
import { refusalMessage } from '@/libs/fetch-error';
import useCreateWizardStore from '@/features/listings/stores/create-wizard-store';
import {
  getWizardPhotos,
  addWizardPhoto,
  removeWizardPhoto,
  reorderWizardPhotos,
  clearWizardPhotos,
  serverPhotosToWizard,
  applyPhotoEdit,
  saveWizardPhoto,
} from '@/features/listings/stores/wizard-photo-store';
import type { PhotoEdit, WizardPhoto } from '@/features/listings/stores/wizard-photo-store';
import { commitWizardPhotos } from '@/features/listings/utils/commit-wizard-photos';
import {
  draftProgress,
  isUntitledDraftTitle,
  UNTITLED_DRAFT_TITLE,
} from '@/features/listings/utils/seller-listings';
import {
  createListing,
  updateListing,
  updateListingStatus,
} from '@/features/listings/services/listing';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import {
  STEP_SCHEMAS,
  collectErrors,
  findListingProblem,
  refusedDetails,
} from '@/features/listings/validations/listing';

import CategoryConditionStep from './steps/category-condition-step';
import DetailsStep from './steps/details-step';
import PhotosStep from './steps/photos-step';
import PricingStep from './steps/pricing-step';
import ReviewStep from './steps/review-step';
import ShippingStep from './steps/shipping-step';
import WizardErrorSummary from './wizard-error-summary';
import ListingAsIdentity from '@/features/shops/components/listing-as-identity';
import styles from './create-wizard.module.scss';

interface CreateWizardProps {
  initialDraft?: ListingWithPhotos | null;
  /** The `?draftId=` the page was opened with, whether or not it still resolves to a draft. */
  requestedDraftId?: string | null;
}

const TOTAL_STEPS = 6;

/** Short labels for the Stepper — the DS shows these at md+ only, so they stay terse. */
const STEPPER_LABELS = ['Photos', 'Category', 'Details', 'Pricing', 'Shipping', 'Review'];

const STEP_LABELS: Record<number, string> = {
  1: 'Photos',
  2: 'Category and Condition',
  3: 'Details',
  4: 'Pricing',
  5: 'Shipping',
  6: 'Review',
};

/** What an element carrying a step's first error looks like, for moving focus to it. */
const ERROR_FOCUS_SELECTOR = '[data-error-focus], [aria-invalid="true"]';

/** Load a saved draft into the create wizard store, replacing whatever was there. */
function hydrateStoreFromDraft(draft: ListingWithPhotos) {
  const { reset, setField } = useCreateWizardStore.getState();
  reset();
  setField('draftId', draft.id);
  setField('category', draft.category);
  setField('condition', draft.condition);
  setField('title', isUntitledDraftTitle(draft.title) ? '' : (draft.title ?? ''));
  setField('description', draft.description ?? '');
  setField('priceCents', draft.price_cents ?? 0);
  const ships = draft.shipping_paid_by != null || !draft.local_pickup;
  setField('shippingPreference', ships ? 'ship' : 'local_pickup');
  const paidBy = draft.shipping_paid_by;
  setField('shippingPaidBy', paidBy === 'buyer' || paidBy === 'seller' ? paidBy : 'buyer');
  setField('weightOz', draft.weight_oz ?? 0);
  setField('shippingPriceCents', draft.shipping_price_cents ?? 0);
  setField('localPickup', draft.local_pickup === true && draft.shipping_paid_by != null);
  setField('locationCity', draft.location_city ?? '');
  setField('locationState', draft.location_state ?? '');
  setField('attributes', (draft.attributes ?? {}) as Record<string, string | number>);
}

export default function CreateWizard({ initialDraft, requestedDraftId = null }: CreateWizardProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const step = useCreateWizardStore.use.step();
  const setStep = useCreateWizardStore.use.setStep();
  const setField = useCreateWizardStore.use.setField();
  const reset = useCreateWizardStore.use.reset();

  const category = useCreateWizardStore.use.category();
  const condition = useCreateWizardStore.use.condition();
  const title = useCreateWizardStore.use.title();
  const description = useCreateWizardStore.use.description();
  const priceCents = useCreateWizardStore.use.priceCents();
  const shippingPreference = useCreateWizardStore.use.shippingPreference();
  const shippingPaidBy = useCreateWizardStore.use.shippingPaidBy();
  const weightOz = useCreateWizardStore.use.weightOz();
  const shippingPriceCents = useCreateWizardStore.use.shippingPriceCents();
  const localPickup = useCreateWizardStore.use.localPickup();
  const locationCity = useCreateWizardStore.use.locationCity();
  const locationState = useCreateWizardStore.use.locationState();
  const attributes = useCreateWizardStore.use.attributes();

  // The draft's stored photos (`serverId`) and the new files this session added (IndexedDB), in
  // the seller's order. Stored photos are only removed or reordered on the server at save/publish.
  const [photos, setPhotos] = useState<WizardPhoto[]>([]);
  const photosRef = useRef<WizardPhoto[]>([]);
  const [validating, setValidating] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [errorFocusTick, setErrorFocusTick] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState('');
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [animating, setAnimating] = useState(false);
  const [stepAnnouncement, setStepAnnouncement] = useState('');

  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const stepContainerRef = useRef<HTMLDivElement>(null);
  const errorSummaryId = useId();
  const isReviewStep = step === TOTAL_STEPS;
  const isLocalPickup = shippingPreference === 'local_pickup';

  const updatePhotos = useCallback(
    (next: WizardPhoto[]) => {
      photosRef.current = next;
      setPhotos(next);
      setField('photoCount', next.length);
    },
    [setField],
  );

  // Local pickup jumps Pricing straight to Review, so Shipping is skipped rather than pending.
  const stepperSteps = React.useMemo(
    () =>
      STEPPER_LABELS.slice(0, TOTAL_STEPS).map((label) => ({
        label,
        skipped: label === 'Shipping' && isLocalPickup,
      })),
    [isLocalPickup],
  );

  // Load the work in progress: a resumed draft's stored photos plus any new files kept locally.
  const loadedRef = useRef(false);
  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    let cancelled = false;

    (async () => {
      const store = useCreateWizardStore.getState();

      if (!initialDraft || initialDraft.status !== 'draft') {
        if (store.draftId && !requestedDraftId) {
          // The work in progress belongs to a saved draft: open it as that draft, so its stored
          // photos come with it and Save/Publish write to it rather than to a new listing.
          router.replace(`/dashboard/listings/new?draftId=${store.draftId}`);
          return;
        }
        if (requestedDraftId || store.draftId) {
          // The draft asked for is gone (published or deleted): start clean, never write to it.
          await clearWizardPhotos();
          reset();
        }
        const local = await getWizardPhotos();
        if (!cancelled) updatePhotos(local);
        return;
      }

      // The same draft this browser was already working on keeps its unsaved edits; any other
      // draft replaces them, and the new files that belonged to the other work are dropped.
      const sameDraft = store.draftId === initialDraft.id;
      if (!sameDraft) {
        await clearWizardPhotos();
        hydrateStoreFromDraft(initialDraft);
      }
      const local = sameDraft ? await getWizardPhotos() : [];
      const stored = serverPhotosToWizard(initialDraft.listing_photos ?? []);
      if (cancelled) return;
      updatePhotos([...stored, ...local].map((p, position) => ({ ...p, position })));
      if (!sameDraft) setStep(draftProgress(initialDraft).resumeStep);
    })();

    return () => {
      cancelled = true;
    };
    // Runs once per mount: the draft is the page's server data and does not change under it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Step animation and announcements
  const prevStepRef = useRef(step);
  useEffect(() => {
    if (step !== prevStepRef.current) {
      prevStepRef.current = step;
      setAnimating(true);
      const label = STEP_LABELS[step] ?? `Step ${step}`;
      setStepAnnouncement(`Step ${step} of ${TOTAL_STEPS}: ${label}`);
      const timer = setTimeout(() => setAnimating(false), 300);
      return () => clearTimeout(timer);
    }
  }, [step]);

  useEffect(() => {
    if (stepHeadingRef.current) {
      stepHeadingRef.current.focus();
    }
  }, [step]);

  // After a failed Next, focus the first field at fault (the step's own inline error marks it).
  useEffect(() => {
    if (errorFocusTick === 0) return;
    const frame = requestAnimationFrame(() => {
      // The first marked element that can take focus: a group marked invalid (a fieldset) cannot.
      const marked = stepContainerRef.current?.querySelectorAll<HTMLElement>(ERROR_FOCUS_SELECTOR);
      [...(marked ?? [])]
        .find((el) => el.tabIndex >= 0 || el.matches('input, select, textarea'))
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [errorFocusTick]);

  // Browser back button support
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const prevStep = event.state?.step;
      if (typeof prevStep === 'number' && prevStep >= 1) {
        setDirection('backward');
        setStep(prevStep);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setStep]);

  // Photo management callbacks. New files go to IndexedDB so a refresh keeps them.
  const handlePhotosAdd = useCallback(
    async (files: File[]) => {
      const base = photosRef.current.length;
      const added: WizardPhoto[] = [];
      for (let i = 0; i < files.length; i++) {
        added.push(await addWizardPhoto(files[i], base + i));
      }
      updatePhotos([...photosRef.current, ...added]);
    },
    [updatePhotos],
  );

  const handlePhotosChange = useCallback(
    async (updatedPhotos: WizardPhoto[]) => {
      updatePhotos(updatedPhotos);
      await reorderWizardPhotos(updatedPhotos);
    },
    [updatePhotos],
  );

  const handlePhotoRemove = useCallback(
    async (id: string) => {
      const photo = photosRef.current.find((p) => p.id === id);
      if (!photo) return;
      const remaining = photosRef.current
        .filter((p) => p.id !== id)
        .map((p, position) => ({ ...p, position }));
      updatePhotos(remaining);
      if (!photo.serverId) {
        URL.revokeObjectURL(photo.previewUrl);
        await removeWizardPhoto(id);
      }
      await reorderWizardPhotos(remaining);
    },
    [updatePhotos],
  );

  // An edit from the photo editor. Framing changes the photo in place; a crop makes it a new
  // file (see `applyPhotoEdit`), kept in IndexedDB like any other new photo.
  const handlePhotoEdit = useCallback(
    async (id: string, edit: PhotoEdit) => {
      const photo = photosRef.current.find((p) => p.id === id);
      if (!photo) return;
      const edited = applyPhotoEdit(photo, edit);
      updatePhotos(photosRef.current.map((p) => (p.id === id ? edited : p)));
      if (edited.id !== photo.id && !photo.serverId) {
        URL.revokeObjectURL(photo.previewUrl);
        await removeWizardPhoto(photo.id);
      }
      await saveWizardPhoto(edited);
    },
    [updatePhotos],
  );

  const stepData = React.useMemo(
    () => ({
      photoCount: photos.length,
      category,
      condition,
      title,
      description,
      priceCents,
      shippingPreference,
      shippingPaidBy,
      weightOz,
      shippingPriceCents,
      localPickup,
      locationCity,
      locationState,
      attributes,
    }),
    [
      photos.length,
      category,
      condition,
      title,
      description,
      priceCents,
      shippingPreference,
      shippingPaidBy,
      weightOz,
      shippingPriceCents,
      localPickup,
      locationCity,
      locationState,
      attributes,
    ],
  );

  function getStepData() {
    return stepData;
  }

  // Once Next (or Publish) has refused a step, that step is checked again on every change, so
  // each error and the summary clear the moment the field becomes valid.
  const [liveStep, setLiveStep] = useState<number | null>(null);
  useEffect(() => {
    if (liveStep === null || liveStep !== step) return;
    const schema = STEP_SCHEMAS[step - 1];
    if (!schema) return;
    let cancelled = false;
    schema
      .validate(stepData, { abortEarly: false })
      .then(() => {
        if (!cancelled) setStepErrors({});
      })
      .catch((err: unknown) => {
        if (!cancelled) setStepErrors(collectErrors(err));
      });
    return () => {
      cancelled = true;
    };
  }, [liveStep, step, stepData]);

  /** The fulfillment and attribute columns, shared by publish and draft save. */
  function fulfillmentPayload() {
    const ships = shippingPreference === 'ship';
    const paidBy = ships ? (shippingPaidBy ?? 'buyer') : null;
    const offersPickup = !ships || localPickup;
    return {
      shipping_paid_by: paidBy,
      shipping_price_cents:
        paidBy === 'buyer' && shippingPriceCents > 0 ? shippingPriceCents : null,
      weight_oz: ships && weightOz > 0 ? weightOz : null,
      local_pickup: offersPickup,
      location_city: locationCity.trim() || null,
      location_state: locationState || null,
      attributes: category ? attributes : undefined,
    };
  }

  /** Inline errors on the step, focus on the first, announced through the summary. */
  function showStepErrors(errors: Record<string, string>, onStep: number) {
    setLiveStep(onStep);
    setStepErrors(errors);
    setErrorFocusTick((n) => n + 1);
  }

  async function handleNext() {
    if (isReviewStep) return;

    const skipShipping = step === 4 && isLocalPickup;
    const schema = STEP_SCHEMAS[step - 1];

    if (!schema) {
      goForward(skipShipping);
      return;
    }

    setValidating(true);
    try {
      await schema.validate(getStepData(), { abortEarly: false });
      setStepErrors({});
      goForward(skipShipping);
    } catch (err) {
      showStepErrors(collectErrors(err), step);
    } finally {
      setValidating(false);
    }
  }

  function goForward(skipShipping = false) {
    const nextStep = skipShipping ? step + 2 : step + 1;
    window.history.pushState({ step: nextStep }, '');
    setDirection('forward');
    setLiveStep(null);
    setStepErrors({});
    setStep(nextStep);
  }

  function handleBack() {
    if (step <= 1) return;
    const prevStep = step === 6 && isLocalPickup ? step - 2 : step - 1;
    window.history.pushState({ step: prevStep }, '');
    setDirection('backward');
    setLiveStep(null);
    setStepErrors({});
    setStep(prevStep);
  }

  /**
   * The listing row this wizard writes to: the draft it was resumed from or has already saved,
   * else a new draft — whose id is kept at once, so a retry after a failure writes to the same row
   * instead of leaving an orphaned draft behind.
   */
  async function ensureDraft(fields: Record<string, unknown>): Promise<string> {
    const draftId = useCreateWizardStore.getState().draftId;
    if (draftId) {
      await updateListing(draftId, fields);
      return draftId;
    }
    const listing = await createListing({ ...fields, status: 'draft' });
    setField('draftId', listing.id);
    return listing.id;
  }

  async function handlePublish() {
    // Validate all steps before publishing; land on the first one with a problem, marked inline.
    // The same check the edit wizard and the API run (`findListingProblem`).
    const problem = findListingProblem(getStepData());
    if (problem) {
      setDirection('backward');
      setStep(problem.step);
      showStepErrors(problem.errors, problem.step);
      return;
    }

    setSaving(true);
    setFormError(null);
    setSaveProgress('Saving listing...');

    try {
      const listingId = await ensureDraft({
        title,
        description,
        category,
        condition,
        price_cents: priceCents,
        ...fulfillmentPayload(),
      });

      await commitWizardPhotos(listingId, photos, setSaveProgress);

      setSaveProgress('Publishing...');
      await updateListingStatus(listingId, 'active');

      await clearWizardPhotos();
      reset();

      router.push(`/listing/${listingId}`);
      showToast({
        type: 'success',
        message: 'Listing Published',
        description: 'Your listing is now live on Nessi.',
        subtitle: 'Share the link and it gets seen sooner.',
      });
    } catch (err) {
      setFormError(refusalMessage(err) ?? 'Publishing failed. Nothing is lost: try again.');
      setSaving(false);
      setSaveProgress('');
    }
  }

  async function handleSaveDraftAndExit() {
    const draftId = useCreateWizardStore.getState().draftId;
    if (!draftId && photos.length === 0 && !title && !description) {
      // Nothing to save — just exit
      await clearWizardPhotos();
      reset();
      router.push('/dashboard/listings');
      return;
    }

    const refused = refusedDetails({ title, description, attributes });
    if (refused) {
      setStep(3);
      showStepErrors(refused, 3);
      return;
    }

    setSaving(true);
    setFormError(null);
    setSaveProgress('Saving draft...');

    try {
      const fields = {
        title: title || UNTITLED_DRAFT_TITLE,
        description: description || undefined,
        // A new draft without a category is filed under 'other', which has no attributes.
        category: category ?? (draftId ? undefined : 'other'),
        condition: condition ?? (draftId ? undefined : 'good'),
        price_cents: priceCents || (draftId ? undefined : 0),
        ...fulfillmentPayload(),
      };
      const listingId = await ensureDraft(fields);

      // Always: a stored photo the seller removed is only removed by saving the order.
      await commitWizardPhotos(listingId, photos, setSaveProgress);

      await clearWizardPhotos();
      reset();

      showToast({
        type: 'success',
        message: 'Draft Saved',
        description: 'Resume it from your listings any time.',
      });
      router.push('/dashboard/listings');
    } catch (err) {
      setFormError(refusalMessage(err) ?? 'Saving failed. Nothing is lost: try again.');
      setSaving(false);
      setSaveProgress('');
    }
  }

  const slideClass = animating
    ? direction === 'forward'
      ? styles.slideLeft
      : styles.slideRight
    : '';

  function renderStep() {
    switch (step) {
      case 1:
        return (
          <PhotosStep
            photos={photos}
            onPhotosChange={handlePhotosChange}
            onPhotosAdd={handlePhotosAdd}
            onPhotoRemove={handlePhotoRemove}
            onPhotoEdit={handlePhotoEdit}
            error={stepErrors.photoCount}
          />
        );
      case 2:
        return <CategoryConditionStep errors={stepErrors} onGoToDetails={handleNext} />;
      case 3:
        return <DetailsStep errors={stepErrors} />;
      case 4:
        return <PricingStep errors={stepErrors} />;
      case 5:
        return <ShippingStep errors={stepErrors} />;
      case 6:
        return <ReviewStep photos={photos} />;
      default:
        return null;
    }
  }

  return (
    <div className={styles.wizard}>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {stepAnnouncement}
      </div>

      {/* Saving overlay */}
      {saving && (
        <div className={styles.savingOverlay} aria-live="polite">
          <div className={styles.savingContent}>
            <div className={styles.savingSpinner} aria-hidden="true" />
            <p className={styles.savingText}>{saveProgress}</p>
          </div>
        </div>
      )}

      <header className={styles.header}>
        {step > 1 ? (
          <button
            type="button"
            className={styles.backLink}
            onClick={handleBack}
            aria-label="Go to Previous Step"
            disabled={saving}
          >
            Back
          </button>
        ) : (
          <span className={styles.backPlaceholder} />
        )}

        {/* Phone only: the stepper's labels are md+, so the step is named here in words. */}
        <p className={styles.stepCount} aria-hidden="true">
          Step {step} of {TOTAL_STEPS}
        </p>

        <button
          type="button"
          className={styles.saveDraftLink}
          onClick={handleSaveDraftAndExit}
          disabled={saving}
          aria-busy={saving}
        >
          Save Draft and Exit
        </button>

        <div className={styles.stepper}>
          <Stepper steps={stepperSteps} current={step} ariaLabel="Listing Progress" />
        </div>
      </header>

      <div className={styles.stepContainer} ref={stepContainerRef}>
        <h1 ref={stepHeadingRef} className="sr-only" tabIndex={-1}>
          {STEP_LABELS[step] ?? `Step ${step}`}
        </h1>
        <WizardErrorSummary id={errorSummaryId} errors={stepErrors} failure={formError} />
        {(step === 1 || isReviewStep) && <ListingAsIdentity />}
        <form onSubmit={(e) => e.preventDefault()} className={`${styles.stepForm} ${slideClass}`}>
          {renderStep()}
        </form>
      </div>

      <footer className={styles.footer} data-action-bar="md">
        {/* One action per step. Saving as a draft is "Save draft and exit" in the header on
            every step, this one included, so it is not repeated down here. */}
        {isReviewStep ? (
          <Button variant="primary" fullWidth onClick={handlePublish} loading={saving}>
            Publish Listing
          </Button>
        ) : (
          <Button variant="primary" fullWidth onClick={handleNext} loading={validating || saving}>
            Next
          </Button>
        )}
      </footer>
    </div>
  );
}
