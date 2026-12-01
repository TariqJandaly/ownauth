/**
 * Process-wide singletons.
 *
 * Module-level `let` is NOT safe here: the bundler emits separate chunks for
 * the auth handler, the health route, and SSR, so a plain module variable can be
 * initialised once per chunk (observed: two auth instances, two warnings, two
 * pools). globalThis is the only shared scope inside the server process.
 */
export interface OwnAuthState {
  config?: unknown;
  pool?: unknown;
  auth?: unknown;
  ready?: unknown;
}

const globalKey = "__ownauth_state__";

export function state(): OwnAuthState {
  const target = globalThis as unknown as Record<string, OwnAuthState | undefined>;
  target[globalKey] ??= {};
  return target[globalKey] as OwnAuthState;
}
