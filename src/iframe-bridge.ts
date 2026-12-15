/**
 * Iframe-bridge runtime — extension-iframe side.
 *
 * Console-side bridge is the Console console/Extensions surface; this module is the
 * extension-author runtime that sends + receives `postMessage` events from
 * inside the sandboxed iframe at the manifest's `iframe_origin`.
 *
 * Contract:
 *
 *   - Typed message envelope `{type, payload}` (this module also threads a
 *     `requestId` for request/response correlation).
 *   - Per-message origin validation: only messages whose `event.origin`
 *     matches the configured Console origin are surfaced to handlers; all
 *     others are silently dropped.
 *   - Cross-origin postMessage is the only legitimate communication path
 *     between the iframe and the Console — the CSP `frame-src` /
 *     `script-src` lock down everything else (a compromised iframe cannot
 *     read Console cookies, localStorage, or DOM).
 *
 * Transport is dependency-injected via `IframeMessagingTransport` so tests
 * inject a mock and production wraps `window.addEventListener("message")`
 * + `window.parent.postMessage`. The runtime is browser-host-agnostic for
 * the same reason — a Bun test process doesn't have `window`, but the
 * bridge logic exercises through the mock.
 */

import { createConsoleOriginPin, type ConsoleOriginEnv } from "./console-origin.ts";

export type IframeMessageEnvelope = {
  /** Message type — opaque string; the Console publishes the catalogue. */
  type: string;
  payload?: unknown;
  /** Set on request/response for correlation; `request_id` on the wire. */
  requestId?: string;
};

export type IframeBridgeMessageEvent = {
  data: unknown;
  origin: string;
  /** `MessageEvent.source`; compared against `window.parent` for handshake pinning. */
  source?: unknown;
};

export type IframeMessagingTransport = {
  /**
   * Subscribe to inbound messages. The transport invokes the handler for
   * every message the host receives; the bridge filters by origin + envelope
   * shape before dispatching to the application handlers.
   */
  addMessageListener(handler: (event: IframeBridgeMessageEvent) => void): () => void;
  /** Post a message to the Console; the bridge always supplies a targeted origin. */
  postMessage(message: unknown, targetOrigin: string): void;
};

export type IframeBridgeOptions = {
  /**
   * Console origin, enforced per inbound + outbound message. Omit it (preferred) and the bridge
   * pins the embedding Console's origin at runtime from the actual parent window
   * (see `console-origin.ts`); pass it only to pin an exact origin.
   */
  consoleOrigin?: string | undefined;
  /** Resolution inputs when `consoleOrigin` is omitted; tests inject, production reads `location`. */
  originEnv?: ConsoleOriginEnv | undefined;
  transport: IframeMessagingTransport;
};

export type RequestOptions = {
  /** Defaults to 10 000 ms; rejects with a timeout error past the deadline. */
  timeoutMs?: number;
};

export type Handler = (payload: unknown) => void | Promise<void>;

export type IframeBridge = {
  /** Fire-and-forget message to the Console. */
  send(message: IframeMessageEnvelope): void;
  /**
   * Subscribe to a message type. Returns the unsubscribe function. Multiple
   * handlers per type are supported; handler errors are caught and ignored
   * so one bad handler can't break the bridge.
   */
  onMessage(type: string, handler: Handler): () => void;
  /**
   * Request/response: posts the message with a fresh `requestId`, awaits a
   * matching reply (correlated by `requestId`), times out per options.
   */
  request<T = unknown>(
    message: IframeMessageEnvelope,
    options?: RequestOptions,
  ): Promise<T>;
  /** Tear down the message listener + clear pending state. */
  dispose(): void;
};

/** What `createIframeBridge` returns: the bridge plus the Console origin it has pinned. */
export type PinnedIframeBridge = IframeBridge & {
  /**
   * The pinned Console origin, or `null` until resolved (no usable ancestor and no trusted
   * message yet). Lets a bundle derive its API base (`deriveApiBase`) from the same origin the
   * bridge enforces instead of re-deriving it.
   */
  consoleOrigin(): string | null;
};

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

/** The envelope as it crosses `postMessage`. */
type WireEnvelope = { type: string; payload?: unknown; request_id?: string };

function isValidEnvelope(x: unknown): x is WireEnvelope {
  if (typeof x !== "object" || x === null) return false;
  const r = x as Record<string, unknown>;
  if (typeof r.type !== "string") return false;
  if (
    "request_id" in r &&
    r.request_id !== undefined &&
    typeof r.request_id !== "string"
  ) {
    return false;
  }
  return true;
}

function toWire({ requestId, ...rest }: IframeMessageEnvelope): WireEnvelope {
  return requestId === undefined ? rest : { ...rest, request_id: requestId };
}

function randomRequestId(): string {
  // crypto.randomUUID is available in Bun, modern browsers, and Node 19+.
  return `bridge-req_${crypto.randomUUID()}`;
}

export function createIframeBridge(options: IframeBridgeOptions): PinnedIframeBridge {
  const origin = createConsoleOriginPin(options.consoleOrigin, options.originEnv);
  const handlers = new Map<string, Set<Handler>>();
  const pending = new Map<
    string,
    { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }
  >();

  const offTransport = options.transport.addMessageListener((event) => {
    // Per-message origin validation — silently drop anything else.
    if (!origin.accept(event)) return;
    if (!isValidEnvelope(event.data)) return;

    const env = event.data;

    // Response correlation: if request_id exists and matches a pending
    // request, resolve and return without dispatching to subscribers.
    if (typeof env.request_id === "string" && pending.has(env.request_id)) {
      const entry = pending.get(env.request_id)!;
      pending.delete(env.request_id);
      clearTimeout(entry.timer);
      entry.resolve(env.payload);
      return;
    }

    const set = handlers.get(env.type);
    if (!set) return;
    for (const h of set) {
      try {
        const r = h(env.payload);
        if (r instanceof Promise) {
          r.catch(() => {
            /* swallow handler errors — bridge stays alive */
          });
        }
      } catch {
        /* swallow */
      }
    }
  });

  function requireTarget(): string {
    const t = origin.target();
    if (t === null) throw new Error("console origin not yet resolved");
    return t;
  }

  return {
    consoleOrigin: () => origin.target(),
    send(message) {
      options.transport.postMessage(toWire(message), requireTarget());
    },
    onMessage(type, handler) {
      let set = handlers.get(type);
      if (!set) {
        set = new Set();
        handlers.set(type, set);
      }
      set.add(handler);
      return () => {
        const s = handlers.get(type);
        if (s) s.delete(handler);
      };
    },
    request(message, opts) {
      const requestId = message.requestId ?? randomRequestId();
      const timeoutMs = opts?.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(requestId);
          reject(new Error("iframe bridge request timed out"));
        }, timeoutMs);
        pending.set(requestId, {
          resolve: resolve as (v: unknown) => void,
          reject,
          timer,
        });
        try {
          options.transport.postMessage(toWire({ ...message, requestId }), requireTarget());
        } catch (e) {
          pending.delete(requestId);
          clearTimeout(timer);
          reject(e as Error);
        }
      });
    },
    dispose() {
      offTransport();
      handlers.clear();
      for (const entry of pending.values()) {
        clearTimeout(entry.timer);
        entry.reject(new Error("iframe bridge disposed"));
      }
      pending.clear();
    },
  };
}

/**
 * Minimal browser-host shape the bridge consumes. Captures only the
 * message-passing surface; the iframe-bridge runtime works against this
 * interface without requiring a full DOM lib in the consumer's tsconfig.
 *
 * In production: the receiving window is `window` (the iframe's own
 * window) and the target window is `window.parent` (the Console window).
 * Tests + headless environments inject mock objects that satisfy the
 * same shape.
 */
export type BrowserWindowLike = {
  addEventListener(
    type: "message",
    listener: (event: { data: unknown; origin: string; source?: unknown }) => void,
  ): void;
  removeEventListener(
    type: "message",
    listener: (event: { data: unknown; origin: string; source?: unknown }) => void,
  ): void;
  postMessage(message: unknown, targetOrigin: string): void;
};

/**
 * Browser transport. Listens on `receivingWindow` (typically the iframe's
 * own `window`) and posts to `targetWindow` (typically `window.parent`).
 * Both arguments are explicit so callers cross-compile against the
 * `BrowserWindowLike` shape rather than reaching into a DOM global.
 */
export function browserTransport(
  receivingWindow: BrowserWindowLike,
  targetWindow: BrowserWindowLike,
): IframeMessagingTransport {
  return {
    addMessageListener(
      handler: (event: IframeBridgeMessageEvent) => void,
    ): () => void {
      const listener = (event: { data: unknown; origin: string; source?: unknown }): void => {
        handler({ data: event.data, origin: event.origin, source: event.source });
      };
      receivingWindow.addEventListener("message", listener);
      return () => receivingWindow.removeEventListener("message", listener);
    },
    postMessage(message: unknown, targetOrigin: string): void {
      targetWindow.postMessage(message, targetOrigin);
    },
  };
}
