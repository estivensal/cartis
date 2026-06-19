/**
 * Environment-agnostic development flag. Reads `process.env.NODE_ENV` through
 * `globalThis` so core needs no `@types/node` and never throws
 * `process is not defined` in browsers. Bundlers that statically replace
 * `process.env.NODE_ENV` will tree-shake guarded dev-only code from production.
 */
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } })
  .process?.env;

export const isDev: boolean = !env || env.NODE_ENV !== "production";
