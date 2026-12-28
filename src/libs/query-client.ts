'use client';

import { isServer, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { handleContextRevocation } from '@/features/context/utils/handle-context-revocation';
import { isShopAccessRevoked } from '@/libs/fetch-error';
import { wireDashboardSummaryInvalidation } from '@/features/dashboard/utils/summary-invalidation';

function makeQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (isShopAccessRevoked(error)) {
          handleContextRevocation();
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient() {
  if (isServer) {
    return makeQueryClient();
  } else {
    if (!browserQueryClient) {
      browserQueryClient = makeQueryClient();
      // The hub's summary follows every change to the data it is computed from.
      wireDashboardSummaryInvalidation(browserQueryClient);
    }
    return browserQueryClient;
  }
}

export { QueryClientProvider };
