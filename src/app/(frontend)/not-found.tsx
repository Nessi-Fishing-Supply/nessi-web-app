import React from 'react';
import AppLink from '@/components/controls/app-link';

export default function NotFound() {
  return (
    <div style={{ padding: 'var(--spacing-800)', textAlign: 'center' }}>
      <h2>Page Not Found</h2>
      <p>The page you&apos;re looking for doesn&apos;t exist.</p>
      <AppLink href="/" underline>
        Go back home
      </AppLink>
    </div>
  );
}
