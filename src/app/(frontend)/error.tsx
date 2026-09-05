'use client';

import React, { useEffect } from 'react';
import { HiOutlineExclamationCircle } from 'react-icons/hi';

import ErrorState from '@/components/indicators/error-state';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // The thrown message is for us, not for the reader — the DS is explicit that a person never sees
  // an error code or a stack trace. Log it so it is still reachable, and show human copy instead.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      variant="404"
      icon={<HiOutlineExclamationCircle />}
      headline="Something snapped."
      message="This page didn't load, and that's on our end rather than yours."
      description="Try it again — if it keeps happening, give it a few minutes."
      action={{ label: 'Try again', onClick: reset }}
    />
  );
}
