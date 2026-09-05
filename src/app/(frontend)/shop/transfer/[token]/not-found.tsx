import React from 'react';

import ErrorState from '@/components/indicators/error-state';

export default function NotFound() {
  return (
    <ErrorState
      variant="404"
      headline="That transfer link is done."
      message="Transfer links only work once, and they expire. Ask the shop owner to send you a new one."
      action={{ label: 'Back to dashboard', href: '/dashboard' }}
    />
  );
}
