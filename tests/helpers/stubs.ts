import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

/**
 * The services call a repository through the module object, so replacing one
 * function here replaces it for the code under test. Each stub hands back a
 * restore function; the tests that use it register it with `restoreAll`.
 */
const restores: (() => void)[] = [];

export const stub = (module: object, name: string, value: unknown): (() => void) => {
  const record = module as Record<string, unknown>;
  const original = record[name];
  record[name] = value;
  const restore = () => {
    record[name] = original;
  };
  restores.push(restore);
  return restore;
};

export const restoreAll = (): void => {
  while (restores.length) restores.pop()?.();
};

afterEach(restoreAll);

/** A stand-in for a value a test does not care about but the code reads. */
export const objectId = (suffix: string): string => `64b7f0c2f1a2b3c4d5e6f7${suffix}`;

export const assertRejectsWith = async (
  work: () => Promise<unknown>,
  expected: { status: number; message?: string | RegExp; format?: string }
): Promise<void> => {
  await assert.rejects(work, (error: unknown) => {
    const apiError = error as { status?: number; message?: string; format?: string };
    assert.equal(apiError.status, expected.status, `expected status ${expected.status}, got ${apiError.status}: ${apiError.message}`);
    if (expected.message instanceof RegExp) assert.match(String(apiError.message), expected.message);
    else if (expected.message) assert.equal(apiError.message, expected.message);
    if (expected.format) assert.equal(apiError.format, expected.format);
    return true;
  });
};
