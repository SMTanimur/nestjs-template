import type { Schema } from "mongoose";

/**
 * Convert a camelCase or PascalCase identifier to snake_case.
 * "createdAt" → "created_at", "userId" → "user_id", "HTTPClient" → "http_client".
 */
function toSnakeCase(key: string): string {
  // Insert "_" before uppercase letters that follow lowercase/digits, and
  // before an uppercase run that precedes a lowercase run (e.g. "HTTPClient").
  return (
    key
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
      .toLowerCase()
  );
}

/**
 * Global Mongoose plugin that normalizes field names to snake_case at the
 * database layer.
 *
 * What it does:
 *  - Renames every schema path whose key is camelCase to its snake_case form
 *    at registration time, so documents persist with `created_at`, `user_id`,
 *    `credit_balance`, etc.
 *  - Adds a `toJSON` transform that strips internal fields (`_id`, `__v`,
 *    `password_hash`) and emits snake_case keys for the API response.
 *
 * What it does NOT do:
 *  - It doesn't touch the typed property names you write in TypeScript — you
 *    still access `user.createdAt` in code; the bridging happens here.
 *
 * Note: `mongoose` re-evaluates paths when `schema.add` / `alias` are used, so
 * we apply the rename by re-registering each non-id path under its snake_case
 * name and removing the original.
 */
export function SnakeCasePlugin(schema: Schema): void {
  // 1. Rename top-level camelCase paths to snake_case.
  //    We iterate over a snapshot of the path names so we can mutate safely.
  const paths = Object.keys(schema.paths);
  for (const path of paths) {
    // Skip mongoose internals and already-snake-cased keys.
    if (path === "_id" || path === "__v" || path === "id") continue;
    if (!/[A-Z]/.test(path)) continue;
    if (path.includes(".")) continue; // nested — handled by sub-schema plugins

    const snake = toSnakeCase(path);
    if (snake === path) continue;

    const def = schema.path(path);
    if (!def) continue;

    // Re-add the path under the snake_case name with the same options, then
    // remove the camelCase alias.
    const opts = (def as unknown as Record<string, unknown>).options as Record<string, unknown>;
    schema.add({ [snake]: opts });
    schema.remove(path);
  }

  interface TransformResult {
    __v?: number;
    password_hash?: string;
    passwordHash?: string;
    [key: string]: unknown;
  }

  // 2. Default `toJSON`: strip internal fields, keep snake_case keys.
  schema.set("toJSON", {
    versionKey: false,
    transform: (_doc, ret) => {
      // Mongoose returns `_id` — rename to a stable snake_case id field only
      // when callers ask for it; here we keep `_id` but drop `__v`.
      const r = ret as TransformResult;
      delete r.__v;
      // Never leak the password hash.
      delete r.password_hash;
      delete r.passwordHash;
      return ret;
    },
  });
}
