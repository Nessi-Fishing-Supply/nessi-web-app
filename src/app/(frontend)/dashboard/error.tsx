'use client';

import React, { useEffect } from 'react';
import { HiOutlineExclamationCircle } from 'react-icons/hi';

import ErrorState from '@/components/indicators/error-state';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Logged rather than rendered: the DS forbids showing a person an error code, and the raw message
  // from a failed fetch is exactly that.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      variant="404"
      icon={<HiOutlineExclamationCircle />}
      headline="Something snapped."
      message="Your dashboard didn't load this time. Nothing you've listed or sold is affected."
      description="Try it again — if it keeps happening, give it a few minutes."
      action={{ label: 'Try again', onClick: reset }}
    />
  );
}
