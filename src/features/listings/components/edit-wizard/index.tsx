'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import Button from '@/components/controls/button';
import Stepper from '@/components/layout/stepper';
import { useToast } from '@/components/indicators/toast/context';
import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import { WizardStoreProvider } from '@/features/listings/components/create-wizard/wizard-store-context';
import { useUpdateListing } from '@/features/listings/hooks/use-listings';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import {
  serverPhotosToWizard,
  type WizardPhoto,
} from '@/features/listings/stores/wizard-photo-store';
import { commitWizardPhotos } from '@/features/listings/utils/commit-wizard-photos';
import { validateListingAttributes } from '@/features/listings/validations/attributes';

import WizardErrorSummary from '../create-wizard/wizard-error-summary';
import CategoryConditionStep from '../create-wizard/steps/category-condition-step';
import PhotosStep from '../create-wizard/steps/photos-step';
import DetailsStep from '../create-wizard/steps/details-step';
import PricingStep from '../create-wizard/steps/pricing-step';
import ReviewStep from '../create-wizard/steps/review-step';
import ShippingStep from '../create-wizard/steps/shipping-step';
import styles from './edit-wizard.module.scss';

interface EditWizardProps {
  listing: ListingWithPhotos;
}

const TOTAL_STEPS = 6;

/** Short labels for the Stepper — the DS shows these at md+ only, so they stay terse. */
const STEPPER_LABELS = ['Photos', 'Category', 'Details', 'Pricing', 'Shipping', 'Review'];

const STEP_LABELS: Record<number, string> = {
  1: 'Photos',
  2: 'Category and condition',
  3: 'Details',
  4: 'Pricing',
  5: 'Shipping',
  6: 'Review',
};

const ERROR_FOCUS_SELECTOR = '[data-error-focus], [aria-invalid="true"]';

/** A problem the API would refuse, caught here: the step to fix it on and the field at fault. */
export interface BlockingProblem {
  step: number;
  errors: Record<string, string>;
}

export default function EditWizard({ listing }: EditWizardProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const updateListing = useUpdateListing();

  const step = useEditWizardStore.use.step();
  const setStep = useEditWizardStore.use.setStep();
  const shippingPreference = useEditWizardStore.use.shippingPreference();

  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState('Saving changes...');
  const [stepAnnouncement, setStepAnnouncement] = useState('');
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [errorFocusTick, setErrorFocusTick] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const stepContainerRef = useRef<HTMLDivElement>(null);
  const errorSummaryId = useId();

  const isLocalPickup = shippingPreference === 'local_pickup';

  // A published listing has every step done, so each reads "done" wherever the seller is: the
  // edit wizard is a set of sections to jump between, not a path to walk.
  const stepperSteps = React.useMemo(
    () =>
      STEPPER_LABELS.slice(0, TOTAL_STEPS).map((label) => ({
        label,
        skipped: label === 'Shipping' && isLocalPickup,
        completed: true,
      })),
    [isLocalPickup],
  );

  // The listing's stored photos plus any new files added here. New files stay in memory (not the
  // create wizard's IndexedDB store); everything is written on Save.
  const [photos, setPhotos] = useState<WizardPhoto[]>(() =>
    serverPhotosToWizard(listing.listing_photos ?? []),
  );
  const [photosChanged, setPhotosChanged] = useState(false);
  const photosRef = useRef(photos);

  const updatePhotos = useCallback((next: WizardPhoto[]) => {
    photosRef.current = next;
    setPhotos(next);
    setPhotosChanged(true);
  }, []);

  const handlePhotosAdd = useCallback(
    (files: File[]) => {
      const base = photosRef.current.length;
      const added = files.map((file, i) => ({
        id: crypto.randomUUID(),
        file,
        position: base + i,
        previewUrl: URL.createObjectURL(file),
      }));
      updatePhotos([...photosRef.current, ...added]);
    },
    [updatePhotos],
  );

  const handlePhotoRemove = useCallback(
    (id: string) => {
      const photo = photosRef.current.find((p) => p.id === id);
      if (photo && !photo.serverId) URL.revokeObjectURL(photo.previewUrl);
      updatePhotos(
        photosRef.current.filter((p) => p.id !== id).map((p, position) => ({ ...p, position })),
      );
    },
    [updatePhotos],
  );

  // Hydrate store on mount and open on the first step: everything is editable, Photos included.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    useEditWizardStore.getState().hydrate(listing);
    setStep(1);
  }, [listing, setStep]);

  // Step announcements
  const prevStepRef = useRef(step);
  useEffect(() => {
    if (step !== prevStepRef.current) {
      prevStepRef.current = step;
      const label = STEP_LABELS[step] ?? `Step ${step}`;
      setStepAnnouncement(`${label}`);
    }
  }, [step]);

  useEffect(() => {
    if (stepHeadingRef.current) {
      stepHeadingRef.current.focus();
    }
  }, [step]);

  useEffect(() => {
    if (errorFocusTick === 0) return;
    const frame = requestAnimationFrame(() => {
      const marked = stepContainerRef.current?.querySelectorAll<HTMLElement>(ERROR_FOCUS_SELECTOR);
      [...(marked ?? [])]
        .find((el) => el.tabIndex >= 0 || el.matches('input, select, textarea'))
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [errorFocusTick]);

  function goToStep(targetStep: number) {
    setLiveStep(null);
    setStepErrors({});
    setStep(targetStep);
  }

  // Once Save has refused a step, that step is checked again on every change (store or photos),
  // so each error and the summary clear the moment the field becomes valid.
  const [liveStep, setLiveStep] = useState<number | null>(null);
  useEffect(() => {
    if (liveStep === null || liveStep !== step) return;
    const recheck = () => {
      const problem = findBlockingProblem();
      setStepErrors(problem && problem.step === step ? problem.errors : {});
    };
    recheck();
    return useEditWizardStore.subscribe(recheck);
    // findBlockingProblem reads the store directly plus `photos` / `photosChanged`, listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveStep, step, photos, photosChanged]);

  /** The checks the API would refuse, caught here so the seller lands on the field to fix. */
  function findBlockingProblem(): BlockingProblem | null {
    const state = useEditWizardStore.getState();
    if (photosChanged && photosRef.current.length < 2) {
      return { step: 1, errors: { photoCount: 'Add at least 2 photos' } };
    }
    // Only what this edit touched: a title fix must not be held up by an older listing's gaps.
    const touched = (...fields: string[]) => fields.some((f) => state.changedFields.has(f));
    if (state.category && touched('attributes', 'category')) {
      const attributes = validateListingAttributes(state.category, state.attributes);
      if (!attributes.ok) return { step: 3, errors: { attributes: attributes.error } };
    }
    if (touched('title') && state.title.trim().length < 10) {
      return { step: 3, errors: { title: 'Title must be at least 10 characters' } };
    }
    if (touched('description') && state.description.trim().length < 20) {
      return { step: 3, errors: { description: 'Description must be at least 20 characters' } };
    }
    if (touched('priceCents') && (state.priceCents < 100 || state.priceCents > 999900)) {
      return { step: 4, errors: { priceCents: 'Price must be between $1.00 and $9,999.00' } };
    }
    const pickupOnly = state.shippingPreference === 'local_pickup';
    if (
      touched('shippingPreference', 'localPickup', 'locationCity', 'locationState') &&
      (pickupOnly || state.localPickup)
    ) {
      const errors: Record<string, string> = {};
      if (!state.locationCity.trim()) errors.locationCity = 'Add the city buyers pick up in';
      if (!state.locationState) errors.locationState = 'Choose the state buyers pick up in';
      if (Object.keys(errors).length > 0) return { step: pickupOnly ? 4 : 5, errors };
    }
    if (
      touched('shippingPreference', 'shippingPaidBy', 'shippingPriceCents') &&
      !pickupOnly &&
      state.shippingPaidBy === 'buyer' &&
      !(state.shippingPriceCents > 0)
    ) {
      return { step: 5, errors: { shippingPriceCents: 'Add what the buyer pays for shipping' } };
    }
    return null;
  }

  async function handleSave() {
    setFormError(null);
    const problem = findBlockingProblem();
    if (problem) {
      setStep(problem.step);
      setLiveStep(problem.step);
      setStepErrors(problem.errors);
      setErrorFocusTick((n) => n + 1);
      return;
    }

    const changedData = useEditWizardStore.getState().getChangedData();

    if (Object.keys(changedData).length === 0 && !photosChanged) {
      showToast({
        type: 'success',
        message: 'No changes',
        description: 'Nothing has been modified.',
      });
      return;
    }

    setSaving(true);
    setSaveProgress('Saving changes...');
    try {
      if (Object.keys(changedData).length > 0) {
        await updateListing.mutateAsync({ id: listing.id, data: changedData });
      }
      if (photosChanged) {
        await commitWizardPhotos(listing.id, photosRef.current, setSaveProgress);
      }
      showToast({
        type: 'success',
        message: 'Changes saved',
        description: 'Your listing has been updated.',
      });
      useEditWizardStore.getState().reset();
      router.push(`/listing/${listing.id}`);
    } catch {
      setFormError('Saving failed. Your changes are still here: try again.');
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    useEditWizardStore.getState().reset();
    // Explicit exit: the edit route is a server page that redirect()s on auth/ownership
    // failure, so a deep-linked visit may have no usable history — never router.back().
    router.push('/dashboard/listings');
  }

  function renderStep() {
    switch (step) {
      case 1:
        return (
          <PhotosStep
            photos={photos}
            onPhotosChange={updatePhotos}
            onPhotosAdd={handlePhotosAdd}
            onPhotoRemove={handlePhotoRemove}
            error={stepErrors.photoCount}
          />
        );
      case 2:
        return <CategoryConditionStep errors={stepErrors} onGoToDetails={() => goToStep(3)} />;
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
    <WizardStoreProvider store={useEditWizardStore}>
      <div className={styles.wizard}>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {stepAnnouncement}
        </div>

        {saving && (
          <div className={styles.savingOverlay} aria-live="polite">
            <div className={styles.savingContent}>
              <div className={styles.savingSpinner} aria-hidden="true" />
              <p className={styles.savingText}>{saveProgress}</p>
            </div>
          </div>
        )}

        <header className={styles.header}>
          <button
            type="button"
            className={styles.cancelLink}
            onClick={handleCancel}
            disabled={saving}
          >
            Cancel
          </button>

          {/* Phone only: the stepper's labels are md+, so the section is named here. */}
          <p className={styles.stepCount} aria-hidden="true">
            {STEPPER_LABELS[step - 1] ?? ''}
          </p>

          <button
            type="button"
            className={styles.saveLink}
            onClick={handleSave}
            disabled={saving}
            aria-busy={saving}
          >
            Save changes
          </button>

          <div className={styles.stepper}>
            <Stepper
              steps={stepperSteps}
              current={step}
              onStepClick={goToStep}
              ariaLabel="Listing sections"
            />
          </div>
        </header>

        <div className={styles.stepContainer} ref={stepContainerRef}>
          <h1 ref={stepHeadingRef} className="sr-only" tabIndex={-1}>
            Edit: {STEP_LABELS[step] ?? `Step ${step}`}
          </h1>
          <WizardErrorSummary id={errorSummaryId} errors={stepErrors} />
          <form onSubmit={(e) => e.preventDefault()} className={styles.stepForm}>
            {renderStep()}
          </form>
        </div>

        <footer className={styles.footer}>
          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}
          <Button
            variant="primary"
            fullWidth
            onClick={handleSave}
            loading={saving}
            disabled={saving}
          >
            Save changes
          </Button>
          <Button variant="secondary" fullWidth outline onClick={handleCancel} disabled={saving}>
            Cancel
          </Button>
        </footer>
      </div>
    </WizardStoreProvider>
  );
}
