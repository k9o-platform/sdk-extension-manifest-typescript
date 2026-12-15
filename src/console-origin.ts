/**
 * Console-origin resolution for extension iframes.
 *
 * An extension bundle is built once and served into whichever Console embeds it
 * (any deployment domain: SaaS, an air-gapped internal apex, localhost). It
 * therefore cannot bake a Console domain in, and this module carries NO list or
 * pattern of domain names.
 *
 * Why that is safe: the gateway serves each extension iframe with the CSP
 * `frame-ancestors <the install's own org Console origin>`, so the browser
 * refuses to render the iframe in any other parent. The iframe can trust the
 * origin of its actual parent window.
 *
 * Rule (when the caller passes no explicit `consoleOrigin`):
 *   1. `location.ancestorOrigins[0]` (the embedding window) pins the origin.
 *   2. Otherwise the origin of the first `message` event whose
 *      `event.source === window.parent` and which carries the host handshake
 *      (`k9o:host:context`) pins it.
 *   3. Until one of those happens nothing is sent (never a `"*"` target) and
 *      nothing is accepted.
 * Once pinned the origin never changes. Messages are accepted only from the
 * pinned origin and from `window.parent`.
 *
 * Scheme rule: `https:` for every origin; `http:` only for loopback hosts
 * (`localhost`, `127.0.0.1`, `[::1]`) for local development.
 *
 * An explicit `consoleOrigin` keeps exact-equality behaviour.
 */

/** Host handshake message type; the first one from `window.parent` may pin the origin. */
export const HOST_CONTEXT_TYPE = "k9o:host:context";

const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type ConsoleOriginEnv = {
  /** Mirrors `location.ancestorOrigins`; injected by tests, read from `globalThis.location` otherwise. */
  ancestorOrigins?: readonly string[] | undefined;
  /**
   * The embedding window (`window.parent`). Injected by tests; read from `globalThis.parent`
   * otherwise (undefined when not framed). Handshake pinning requires it.
   */
  parent?: unknown;
  /** Message types that count as the host handshake. Defaults to `[HOST_CONTEXT_TYPE]`. */
  handshakeTypes?: readonly string[] | undefined;
};

export type ConsoleOriginEvent = {
  origin: string;
  data?: unknown;
  /** `MessageEvent.source`. */
  source?: unknown;
};

export type ConsoleOriginPin = {
  /**
   * True when the event comes from the pinned Console origin (and from `window.parent` when it is
   * known). While unpinned, a handshake message from `window.parent` with an allowed origin pins it.
   */
  accept(event: ConsoleOriginEvent): boolean;
  /** The pinned origin, or `null` before resolution. Use as the `postMessage` target. */
  target(): string | null;
};

/**
 * True for a bare origin (no path, no trailing slash) that is `https:`, or `http:` on a loopback
 * host. No domain-name matching.
 */
export function isTrustedConsoleOrigin(origin: string): boolean {
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return false;
  }
  if (u.origin !== origin) return false;
  if (u.protocol === "https:") return true;
  return u.protocol === "http:" && LOOPBACK_HOSTS.has(u.hostname);
}

function readAncestorOrigins(env: ConsoleOriginEnv): readonly string[] {
  if (env.ancestorOrigins !== undefined) return env.ancestorOrigins;
  const loc = (globalThis as { location?: { ancestorOrigins?: ArrayLike<string> } }).location;
  const list = loc?.ancestorOrigins;
  return list ? Array.from(list) : [];
}

function readParent(env: ConsoleOriginEnv): unknown {
  if ("parent" in env) return env.parent ?? undefined;
  const g = globalThis as { parent?: unknown };
  return g.parent !== undefined && g.parent !== globalThis ? g.parent : undefined;
}

function isHandshake(data: unknown, types: readonly string[]): boolean {
  if (typeof data !== "object" || data === null) return false;
  const t = (data as { type?: unknown }).type;
  return typeof t === "string" && types.includes(t);
}

export function createConsoleOriginPin(
  configured: string | undefined,
  env: ConsoleOriginEnv = {},
): ConsoleOriginPin {
  const parent = readParent(env);
  const handshakeTypes = env.handshakeTypes ?? [HOST_CONTEXT_TYPE];
  const fromParentOk = (e: ConsoleOriginEvent): boolean => parent === undefined || e.source === parent;

  if (configured !== undefined) {
    return { accept: (e) => e.origin === configured && fromParentOk(e), target: () => configured };
  }
  const first = readAncestorOrigins(env)[0];
  let pinned: string | null = first !== undefined && isTrustedConsoleOrigin(first) ? first : null;
  return {
    accept(e) {
      if (pinned !== null) return e.origin === pinned && fromParentOk(e);
      // Handshake pinning needs the real parent window to compare against.
      if (parent === undefined || e.source !== parent) return false;
      if (!isHandshake(e.data, handshakeTypes)) return false;
      if (!isTrustedConsoleOrigin(e.origin)) return false;
      pinned = e.origin;
      return true;
    },
    target: () => pinned,
  };
}

/** Gate API base for a pinned Console origin: the Console proxies the gateway under `/api`. */
export function deriveApiBase(consoleOrigin: string): string {
  return `${consoleOrigin}/api`;
}
