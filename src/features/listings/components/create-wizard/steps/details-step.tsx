'use client';

import { useEffect } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import Input from '@/components/controls/input';
import Textarea from '@/components/controls/text-area';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import { LISTING_TEXT_FIELDS } from '@/features/listings/constants/moderated-fields';
import { detailsSchema } from '@/features/listings/validations/listing';
import { refusalFor } from '@/libs/moderation/refusal';

import AttributeFields from './attribute-fields';
import TitleSuggestions from './title-suggestions';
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

  // Said while typing, not at the end of the form: the server refuses the same text on save.
  const refusal = refusalFor(titleValue, LISTING_TEXT_FIELDS.title, 'listing');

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
            {/* Nothing to suggest for a title that cannot be used. */}
            {!refusal && (
              <TitleSuggestions
                title={titleValue}
                category={category}
                attributes={attributes}
                onPick={(suggested) =>
                  setValue('title', suggested, { shouldValidate: true, shouldDirty: true })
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
