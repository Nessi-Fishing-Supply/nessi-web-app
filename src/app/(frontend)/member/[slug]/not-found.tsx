import React from 'react';

import ErrorState from '@/components/indicators/error-state';

export default function NotFound() {
  return (
    <ErrorState
      variant="404"
      message="There's no member at this address. They may have changed their profile name, or closed their account."
      description="Plenty of other people are selling gear right now."
      action={{ label: 'Browse listings', href: '/' }}
    />
  );
}
