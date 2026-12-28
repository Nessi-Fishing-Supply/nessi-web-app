import React from 'react';

import ErrorState from '@/components/indicators/error-state';

export default function NotFound() {
  return (
    <ErrorState
      variant="404"
      message="There's no shop at this address. It may have been renamed, or the owner has closed it."
      description="Have a look at what else is for sale in the meantime."
      action={{ label: 'Browse Listings', href: '/' }}
    />
  );
}
