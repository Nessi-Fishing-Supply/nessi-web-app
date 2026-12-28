'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import Button from '@/components/controls/button';
import Stepper from '@/components/layout/stepper';
import { useToast } from '@/components/indicators/toast/context';
import { refusalMessage } from '@/libs/fetch-error';
import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import { WizardStoreProvider } from '@/features/listings/components/create-wizard/wizard-store-context';
import { useUpdateListing } from '@/features/listings/hooks/use-listings';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import {
  applyPhotoEdit,
  serverPhotosToWizard,
  type PhotoEdit,
  type WizardPhoto,
} from '@/features/listings/stores/wizard-photo-store';
import { commitWizardPhotos } from '@/features/listings/utils/commit-wizard-photos';
import {
  findChangedListingProblem,
  type WizardListingData,
} from '@/features/listings/validations/listing';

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
  2: 'Category and Condition',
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

  // An edit from the photo editor: a new framing, or a cropped copy that replaces the photo
  // (`applyPhotoEdit`). Like every other photo change here, it is written on Save.
  const handlePhotoEdit = useCallback(
    (id: string, edit: PhotoEdit) => {
      const photo = photosRef.current.find((p) => p.id === id);
      if (!photo) return;
      const edited = applyPhotoEdit(photo, edit);
      if (edited.id !== photo.id && !photo.serverId) URL.revokeObjectURL(photo.previewUrl);
      updatePhotos(photosRef.current.map((p) => (p.id === id ? edited : p)));
    },
    [updatePhotos],
  );

  // Hydrate store on mount and open on the first step: everything is editable, Photos included.
  // The listing as loaded, the baseline Save compares against.
  const hydratedRef = useRef(false);
  const originalRef = useRef<WizardListingData | null>(null);
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    useEditWizardStore.getState().hydrate(listing);
    originalRef.current = currentData();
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

  /** The listing as the wizards' shared check reads it: the store plus the photos here. */
  function currentData(): WizardListingData {
    const state = useEditWizardStore.getState();
    return {
      photoCount: photosRef.current.length,
      category: state.category,
      condition: state.condition,
      title: state.title,
      description: state.description,
      priceCents: state.priceCents,
      shippingPreference: state.shippingPreference,
      shippingPaidBy: state.shippingPaidBy,
      weightOz: state.weightOz,
      shippingPriceCents: state.shippingPriceCents,
      localPickup: state.localPickup,
      locationCity: state.locationCity,
      locationState: state.locationState,
      attributes: state.attributes,
    };
  }

  /**
   * The create wizard's own per-step schemas, run on the whole listing, refusing what this edit
   * broke or touched (an older gap it leaves alone does not block a price fix). The API runs the
   * same function on `PUT`, so Save is never refused there for something not shown here.
   */
  function findBlockingProblem(): BlockingProblem | null {
    if (!originalRef.current) return null;
    return findChangedListingProblem(originalRef.current, currentData());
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
        message: 'No Changes',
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
        message: 'Changes Saved',
        description: 'Your listing has been updated.',
      });
      useEditWizardStore.getState().reset();
      router.push(`/listing/${listing.id}`);
    } catch (err) {
      setFormError(refusalMessage(err) ?? 'Saving failed. Your changes are still here: try again.');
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
            onPhotoEdit={handlePhotoEdit}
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
            Save Changes
          </button>

          <div className={styles.stepper}>
            <Stepper
              steps={stepperSteps}
              current={step}
              onStepClick={goToStep}
              ariaLabel="Listing Sections"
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

        <footer className={styles.footer} data-action-bar="md">
          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}
          <Button variant="primary" fullWidth onClick={handleSave} loading={saving}>
            Save Changes
          </Button>
          <Button variant="secondary" fullWidth outline onClick={handleCancel} disabled={saving}>
            Cancel
          </Button>
        </footer>
      </div>
    </WizardStoreProvider>
  );
}
