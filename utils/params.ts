import type { Request } from "express";

/** A route parameter as a plain string, whatever the router handed us. */
export const param = (req: Request, name: string): string => {
  const value = req.params[name];
  return Array.isArray(value) ? String(value[0]) : String(value ?? "");
};

/** A query parameter as a plain string, or undefined when absent. */
export const query = (req: Request, name: string): string | undefined => {
  const value = req.query[name];
  if (value === undefined) return undefined;
  return Array.isArray(value) ? String(value[0]) : String(value);
};
