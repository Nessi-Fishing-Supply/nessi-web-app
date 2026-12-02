import React from 'react';

import ErrorState from '@/components/indicators/error-state';

export default function NotFound() {
  return (
    <ErrorState
      variant="404"
      message="There's no category at this address. It may have been renamed, or folded into another one."
      description="Browse everything that's listed and narrow it down from there."
      action={{ label: 'Browse listings', href: '/' }}
    />
  );
}
