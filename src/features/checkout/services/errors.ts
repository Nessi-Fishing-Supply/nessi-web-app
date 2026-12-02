import type {
  CheckoutErrorBody,
  CheckoutErrorCode,
  CheckoutProblem,
} from '@/features/checkout/types/checkout';

/** A checkout failure the API turns into a structured response — never a 500 stack. */
export class CheckoutError extends Error {
  code: CheckoutErrorCode;
  status: number;
  problems?: CheckoutProblem[];

  constructor(
    code: CheckoutErrorCode,
    status: number,
    message: string,
    problems?: CheckoutProblem[],
  ) {
    super(message);
    this.name = 'CheckoutError';
    this.code = code;
    this.status = status;
    this.problems = problems;
  }

  toBody(): CheckoutErrorBody {
    return {
      error: this.message,
      code: this.code,
      ...(this.problems ? { problems: this.problems } : {}),
    };
  }
}
