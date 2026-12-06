/**
 * An error that already knows the HTTP answer it deserves. Controllers and
 * services throw these; the error middleware turns them into the response, so
 * no handler has to repeat status codes or message shapes.
 */
export type ErrorFormat = "json" | "text";

export class ApiError extends Error {
  readonly status: number;
  /** Extra JSON fields sent next to `message`. */
  readonly extra: Record<string, unknown>;
  /** `text` keeps the plain-text body some endpoints have always sent. */
  readonly format: ErrorFormat;

  constructor(
    status: number,
    message: string,
    options: { extra?: Record<string, unknown>; format?: ErrorFormat } = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.extra = options.extra ?? {};
    this.format = options.format ?? "json";
  }

  static badRequest(message: string, extra?: Record<string, unknown>): ApiError {
    return new ApiError(400, message, { extra });
  }

  static badRequestText(message: string): ApiError {
    return new ApiError(400, message, { format: "text" });
  }

  static unauthorized(message: string): ApiError {
    return new ApiError(401, message);
  }

  static forbidden(message: string): ApiError {
    return new ApiError(403, message);
  }

  static notFound(message: string): ApiError {
    return new ApiError(404, message);
  }

  static internal(message: string): ApiError {
    return new ApiError(500, message);
  }
}

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
