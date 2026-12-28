'use client';

import React, { useEffect } from 'react';

import ErrorState from '@/components/indicators/error-state';
import { SnappedDoodle } from '@/components/media/doodle/snapped';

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
      icon={<SnappedDoodle />}
      headline="Something snapped."
      message="Your dashboard didn't load this time. Nothing you've listed or sold is affected."
      description="Try it again — if it keeps happening, give it a few minutes."
      action={{ label: 'Try Again', onClick: reset }}
    />
  );
}
