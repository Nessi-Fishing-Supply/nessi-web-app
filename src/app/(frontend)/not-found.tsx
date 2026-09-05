import React from 'react';

import ErrorState from '@/components/indicators/error-state';

export default function NotFound() {
  return (
    <ErrorState
      variant="404"
      message="That link didn't land anywhere. The page may have moved, or there's a typo in the address."
      description="Head back to the marketplace and pick it up from there."
      action={{ label: 'Browse listings', href: '/' }}
    />
  );
}
