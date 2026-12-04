import useContextStore from '@/features/context/stores/context-store';
import type {
  CheckoutErrorBody,
  CheckoutErrorCode,
  CheckoutProblem,
  CheckoutStatusResponse,
  CheckoutSummary,
  PaymentStartResponse,
  TestPaymentOutcome,
  TestPaymentResponse,
} from '@/features/checkout/types/checkout';

/**
 * Client wrappers for `/api/checkout/*`.
 *
 * Not `@/libs/fetch`: that helper keeps only the error message, and checkout needs the rest of the
 * body — the `code` that picks the UI state and the `problems` that name each unavailable item.
 */
export class CheckoutRequestError extends Error {
  status: number;
  code: CheckoutErrorCode;
  problems: CheckoutProblem[];

  constructor(status: number, body: Partial<CheckoutErrorBody>) {
    super(body.error ?? 'Couldn’t complete checkout. Nothing was charged.');
    this.name = 'CheckoutRequestError';
    this.status = status;
    this.code = body.code ?? 'server_error';
    this.problems = body.problems ?? [];
  }
}

async function request<T>(url: string, method: string, body?: unknown): Promise<T> {
  const { activeContext } = useContextStore.getState();
  const headers: Record<string, string> = {
    'X-Nessi-Context': activeContext.type === 'member' ? 'member' : `shop:${activeContext.shopId}`,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new CheckoutRequestError(res.status, json);
  return json as T;
}

export const getCurrentCheckout = () =>
  request<{ checkout: CheckoutSummary | null }>('/api/checkout', 'GET').then((r) => r.checkout);

/** `null` when every line is collected in person: no address is needed. */
export const startCheckout = (addressId: string | null) =>
  request<{ checkout: CheckoutSummary }>('/api/checkout', 'POST', { addressId }).then(
    (r) => r.checkout,
  );

export const abandonCheckout = (id: string) =>
  request<{ success: boolean }>(`/api/checkout/${id}`, 'DELETE');

export const startPayment = (id: string) =>
  request<PaymentStartResponse>(`/api/checkout/${id}/payment`, 'POST');

export const getCheckoutStatus = (id: string) =>
  request<CheckoutStatusResponse>(`/api/checkout/${id}/status`, 'GET');

/** Only answers when the server runs with test payments on; `startPayment` says when (`mode`). */
export const payWithTestPayment = (id: string, outcome: TestPaymentOutcome) =>
  request<TestPaymentResponse>(`/api/checkout/${id}/test-payment`, 'POST', { outcome });
