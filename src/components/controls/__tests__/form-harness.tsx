import React from 'react';
import { useForm, useFormContext, FormProvider } from 'react-hook-form';

/**
 * Reads form state back out through the DOM and lets a test push a validation
 * error in, so the harness never has to hoist the form API out of render.
 */
function FormProbe({ name, errorMessage }: { name: string; errorMessage: string }) {
  const { watch, setError } = useFormContext();

  return (
    <>
      <span data-testid="form-value">{String(watch(name) ?? '')}</span>
      <button type="button" onClick={() => setError(name, { message: errorMessage })}>
        force error
      </button>
    </>
  );
}

/**
 * Wraps a control under test in a react-hook-form provider. Shared by every
 * form-control test suite in this directory — keep it behavior-identical for
 * all of them.
 */
export function Harness({
  children,
  defaultValues = {},
  probe,
}: {
  children: React.ReactNode;
  defaultValues?: Record<string, unknown>;
  probe?: { name: string; errorMessage: string };
}) {
  const methods = useForm({ defaultValues });

  return (
    <FormProvider {...methods}>
      {children}
      {probe && <FormProbe name={probe.name} errorMessage={probe.errorMessage} />}
    </FormProvider>
  );
}
