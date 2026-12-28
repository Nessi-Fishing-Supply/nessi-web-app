'use client';

import { useEffect } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import Input from '@/components/controls/input';
import InlineBanner from '@/components/indicators/inline-banner';
import Textarea from '@/components/controls/text-area';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import { adviseTitle } from '@/features/listings/utils/title-advice';
import { detailsSchema } from '@/features/listings/validations/listing';

import AttributeFields from './attribute-fields';
import styles from './details-step.module.scss';

interface DetailsFormValues {
  title: string;
  description: string;
}

export default function DetailsStep({ errors = {} }: { errors?: Record<string, string> }) {
  const store = useWizardStore();
  const title = store.use.title();
  const description = store.use.description();
  const category: string | null = store.use.category();
  const attributes = store.use.attributes();
  const setField = store.use.setField();

  const methods = useForm<DetailsFormValues>({
    resolver: yupResolver(detailsSchema) as any,
    mode: 'onChange',
    defaultValues: {
      title,
      description,
    },
  });

  const { watch, setValue } = methods;
  const titleValue = watch('title') ?? '';
  const descriptionValue = watch('description') ?? '';

  // Advice on a title that will be hard to find. It reads the item details below, so it sharpens
  // into a ready-made title as the seller fills them in. Never an error: Next still works.
  const advice = adviseTitle({ title: titleValue, category, attributes });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/incompatible-library
    const subscription = watch((values, { name }) => {
      if (name === 'title' && values.title !== undefined) {
        setField('title', values.title);
      }
      if (name === 'description' && values.description !== undefined) {
        setField('description', values.description);
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, setField]);

  return (
    <div className={styles.step}>
      <FormProvider {...methods}>
        <section className={styles.section}>
          <h2 className={styles.heading}>Describe Your Item</h2>

          <div className={styles.fieldGroup}>
            <Input
              name="title"
              label="Title"
              placeholder="Brand, model and what it is: Shimano Stradic 2500 spinning reel"
              isRequired
              error={errors.title}
            />
            <p className={styles.counter} aria-live="polite">
              {titleValue.length} / 80
            </p>
            {advice && (
              <InlineBanner
                variant="info"
                className={styles.advice}
                title={
                  advice.suggestion
                    ? `Suggested Title: ${advice.suggestion}`
                    : 'Make This Title Easier to Find'
                }
                description={advice.message}
                action={
                  advice.suggestion
                    ? {
                        label: 'Use This Title',
                        onClick: () =>
                          setValue('title', advice.suggestion ?? '', {
                            shouldValidate: true,
                            shouldDirty: true,
                          }),
                      }
                    : undefined
                }
              />
            )}
          </div>

          <div className={styles.fieldGroup}>
            <Textarea
              name="description"
              label="Description"
              placeholder="Describe the item's features, condition details, and anything a buyer should know."
              isRequired
              error={errors.description}
            />
            <p className={styles.counter} aria-live="polite">
              {descriptionValue.length} / 2000
            </p>
          </div>
        </section>
      </FormProvider>

      {/* Outside the form provider: the attribute controls write to the wizard store directly. */}
      <AttributeFields error={errors.attributes} />
    </div>
  );
}
