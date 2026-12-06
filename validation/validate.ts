import type { ValidationResult } from "joi";
import { ApiError } from "../domain/errors";

type JoiResult = ValidationResult<unknown>;

/**
 * Turns a Joi result into a value or a 400 the error middleware understands.
 * `format: "text"` keeps the plain-text body older endpoints have always sent.
 */
export const validate = <T = Record<string, unknown>>(
  result: JoiResult,
  format: "json" | "text" = "json",
  options: { includeField?: boolean } = {}
): T => {
  if (!result.error) return (result.value ?? {}) as T;

  const { message, path } = result.error.details[0];
  if (format === "text") throw ApiError.badRequestText(message);
  if (options.includeField) throw ApiError.badRequest(message, { field: path[0] });
  throw ApiError.badRequest(message);
};
