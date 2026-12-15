/**
 * Format a FastAPI `detail` field (string, validation error array, or object).
 */
function formatDetail(detail: unknown): string {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const loc = Array.isArray(rec['loc']) ? rec['loc'].join('.') : '';
          const msg = typeof rec['msg'] === 'string' ? rec['msg'] : JSON.stringify(item);
          return loc ? `${loc}: ${msg}` : msg;
        }
        return String(item);
      })
      .join('; ');
  }
  if (detail && typeof detail === 'object') {
    return JSON.stringify(detail);
  }
  return String(detail);
}

/**
 * Parse a `Retry-After` HTTP header value into seconds (number), or `undefined` if absent/invalid.
 */
export function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, (dateMs - Date.now()) / 1000);
  }
  return undefined;
}

/**
 * Base class for all Bivia API errors.
 */
export class APIError extends Error {
  /** HTTP status code, if available. */
  readonly status: number | undefined;
  /** Parsed error body, if available. */
  readonly error: Record<string, unknown> | undefined;

  constructor(
    status: number | undefined,
    error: Record<string, unknown> | undefined,
    message: string,
  ) {
    super(message);
    this.name = 'APIError';
    this.status = status;
    this.error = error;
  }

  static async fromResponse(response: Response): Promise<APIError> {
    let body: Record<string, unknown> | undefined;
    let message = `${response.status} ${response.statusText}`;
    try {
      body = (await response.json()) as Record<string, unknown>;
      const detailText =
        body?.detail !== undefined && body.detail !== null ? formatDetail(body.detail).trim() : '';
      const messageText =
        typeof body?.message === 'string' ? body.message.trim() : '';
      if (detailText) {
        message = `${response.status} ${detailText}`;
      } else if (messageText) {
        message = `${response.status} ${messageText}`;
      } else if (body?.error !== undefined && body.error !== null) {
        const rawErr = body.error;
        const errText =
          typeof rawErr === 'object' && rawErr !== null
            ? typeof (rawErr as Record<string, unknown>)['message'] === 'string'
              ? String((rawErr as Record<string, unknown>)['message']).trim()
              : JSON.stringify(rawErr)
            : String(rawErr).trim();
        if (errText) {
          const limitMb = body.limit_mb;
          message =
            limitMb !== undefined && limitMb !== null
              ? `${response.status} ${errText} (limit: ${limitMb} MB)`
              : `${response.status} ${errText}`;
        }
      }
    } catch {
      // Response body was not JSON; use the status text.
    }

    const status = response.status;

    if (status === 400) return new BadRequestError(status, body, message);
    if (status === 401) return new AuthenticationError(status, body, message);
    if (status === 403) return new PermissionDeniedError(status, body, message);
    if (status === 404) return new NotFoundError(status, body, message);
    if (status === 413) return new PayloadTooLargeError(status, body, message);
    if (status === 422) return new UnprocessableEntityError(status, body, message);
    if (status === 429) {
      const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
      return new RateLimitError(status, body, message, retryAfter);
    }
    if (status >= 500) return new InternalServerError(status, body, message);

    return new APIError(status, body, message);
  }
}

/** 400 Bad Request */
export class BadRequestError extends APIError {
  override readonly status: 400 = 400;
  constructor(status: number, error: Record<string, unknown> | undefined, message: string) {
    super(status, error, message);
    this.name = 'BadRequestError';
  }
}

/** 401 Unauthorized */
export class AuthenticationError extends APIError {
  override readonly status: 401 = 401;
  constructor(status: number, error: Record<string, unknown> | undefined, message: string) {
    super(status, error, message);
    this.name = 'AuthenticationError';
  }
}

/** 403 Forbidden */
export class PermissionDeniedError extends APIError {
  override readonly status: 403 = 403;
  constructor(status: number, error: Record<string, unknown> | undefined, message: string) {
    super(status, error, message);
    this.name = 'PermissionDeniedError';
  }
}

/** 404 Not Found */
export class NotFoundError extends APIError {
  override readonly status: 404 = 404;
  constructor(status: number, error: Record<string, unknown> | undefined, message: string) {
    super(status, error, message);
    this.name = 'NotFoundError';
  }
}

/** 413 Payload Too Large */
export class PayloadTooLargeError extends APIError {
  override readonly status: 413 = 413;
  constructor(status: number, error: Record<string, unknown> | undefined, message: string) {
    super(status, error, message);
    this.name = 'PayloadTooLargeError';
  }
}

/** 422 Unprocessable Entity */
export class UnprocessableEntityError extends APIError {
  override readonly status: 422 = 422;
  constructor(status: number, error: Record<string, unknown> | undefined, message: string) {
    super(status, error, message);
    this.name = 'UnprocessableEntityError';
  }
}

/** 429 Too Many Requests */
export class RateLimitError extends APIError {
  override readonly status: 429 = 429;
  /** Seconds to wait before retrying, parsed from the `Retry-After` header if present. */
  readonly retryAfter: number | undefined;

  constructor(
    status: number,
    error: Record<string, unknown> | undefined,
    message: string,
    retryAfter?: number,
  ) {
    super(status, error, message);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

/** 500+ Internal Server Error */
export class InternalServerError extends APIError {
  constructor(status: number, error: Record<string, unknown> | undefined, message: string) {
    super(status, error, message);
    this.name = 'InternalServerError';
  }
}

/** Network or connection error (no HTTP response received). */
export class APIConnectionError extends APIError {
  constructor(message: string, cause?: Error) {
    super(undefined, undefined, message);
    this.name = 'APIConnectionError';
    if (cause) this.cause = cause;
  }
}
