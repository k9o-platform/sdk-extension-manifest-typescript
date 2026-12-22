/**
 * Host-theme propagation channel — Console ↔ iframe theme + tokens + intent
 * messaging per the Console Spec console/16 + cement (tri-party
 * design-system gap closure 2026-05-27).
 *
 * Architectural note: the spec cement at console/16 references the
 * SDK helper import as `@k9o/extension-runtime` for author ergonomics. The
 * substance lives in this `@k9o/extension-manifest` module (next to `iframe-bridge.ts`)
 * because iframe-side helpers belong alongside iframe-bridge transport
 * primitives; `@k9o/extension-runtime` re-exports for spec-import-path compliance.
 *
 * SDK contract surfaces:
 *
 *   - `host.theme.onChange(cb)` — subscribe to `host.theme.update` messages
 *     from Console; auto-writes tokens to `document.documentElement.style` +
 *     dispatches `CustomEvent('k9o:theme-changed')`; returns unsubscribe.
 *   - `host.theme.propose(intent)` — iframe-initiated propose of a theme
 *     change (rare; e.g., Paperless preview-mode forces light for
 *     print-match). Console always emits a follow-on `host.theme.update`
 *     synchronously (per spec Console-side commitment). SDK helper
 *     resolves a `ProposeResult` discriminated union contract.
 *
 * Discriminator convention: `kind: 'accepted' | 'rejected'` per cohort-SDK
 * precedent established by `BuildExtensionIframeOutcome` (cycle-17 cement).
 * Cohort-author cognitive uniformity across helpers wins over per-call-site
 * brevity at the 100-extension × 12-SDK scale per
 * `feedback_extensions_ecosystem_strategy.md` target.
 *
 * SDK-internal timeout: 5s per spec "SDK-internal timeout" cement.
 * If Console never emits the follow-on `host.theme.update` (host-side bug
 * or postMessage transport pathology), SDK self-resolves
 * `{ kind: 'rejected', reason: 'host-timeout' }`. Late-arriving update
 * (post-timeout, >5s) flows through the registered `onChange` callback
 * (theme change is real) — the SDK MUST NOT swallow the late update.
 *
 * Document side-effects in `onChange`: writes ALL `payload.tokens` keys to
 * `document.documentElement.style.setProperty`; sets `data-theme="${payload.theme}"`
 * attribute on document root; dispatches `CustomEvent('k9o:theme-changed', { detail: payload })`
 * BEFORE invoking the user callback. The document seam is DI'd via the
 * `documentSink` option so tests inject a fake without touching `document`.
 */

import { createConsoleOriginPin, type ConsoleOriginEnv } from "./console-origin.ts";
import type {
  IframeBridgeMessageEvent,
  IframeMessagingTransport,
} from "./iframe-bridge.ts";

/** Message type emitted by Console (init + live). */
export const HOST_THEME_UPDATE = "host.theme.update" as const;
/** Message type emitted by iframe (propose). */
export const IFRAME_THEME_INTENT = "iframe.theme.intent" as const;

/** 5s default timeout per spec SDK-internal timeout cement. */
export const HOST_THEME_PROPOSE_TIMEOUT_MS = 5_000 as const;

/** Closed enum of reject reasons per spec table. */
export const HOST_THEME_REJECT_REASONS = [
  "user-locked-theme",
  "host-policy",
  "unsupported-intent",
  "host-timeout",
] as const;
export type ThemeRejectReason = (typeof HOST_THEME_REJECT_REASONS)[number];

export type ThemeIntent = "light" | "dark" | "system";

/**
 * `host.theme.update` payload shape per spec
 *
 * Dual-field rationale: `theme` is what to paint (resolved); `themeIntent`
 * is what the iframe's "System" toggle UI should reflect (user intent).
 * Iframes rendering their own theme toggle inside need both.
 */
export type ThemeUpdatePayload = {
  tokens: Readonly<Record<string, string>>;
  theme: "light" | "dark";
  themeIntent: ThemeIntent;
  prefersReducedMotion: boolean;
  tokensetVersion: string;
  /** Present only on rejection follow-on */
  lastProposeRejection?: {
    intent: ThemeIntent;
    reason: Exclude<ThemeRejectReason, "host-timeout">;
  };
};

/** `iframe.theme.intent` message shape per spec */
export type ThemeIntentMessage = {
  intent: ThemeIntent;
  /** Optional ext-supplied human reason (e.g. "preview-mode print-match"). */
  rationale?: string;
};

/**
 * `ProposeResult` discriminated union per spec + cycle-17
 * `BuildExtensionIframeOutcome` precedent.
 */
export type ProposeResult =
  | { kind: "accepted" }
  | { kind: "rejected"; reason: ThemeRejectReason };

/**
 * Minimal document-side seam — DI'd so tests don't need `document`.
 * Production callers omit this; the helper falls back to `globalThis.document`
 * when present.
 */
export type DocumentSink = {
  setStyleProperty(name: string, value: string): void;
  setDataTheme(theme: "light" | "dark"): void;
  dispatchThemeChanged(payload: ThemeUpdatePayload): void;
};

export type HostThemeOptions = {
  /** Console origin; omit to pin the embedding Console at runtime (see `console-origin.ts`). */
  consoleOrigin?: string | undefined;
  originEnv?: ConsoleOriginEnv | undefined;
  transport: IframeMessagingTransport;
  /**
   * Optional document seam for token/theme application. Omit in production
   * (helper falls back to `globalThis.document` if present). Tests inject
   * a fake to verify the side-effect contract.
   */
  documentSink?: DocumentSink;
  /**
   * Optional timeout override (ms). Defaults to `HOST_THEME_PROPOSE_TIMEOUT_MS`
   * (5_000). Test-only seam — production callers do not override.
   */
  proposeTimeoutMs?: number;
};

export type HostTheme = {
  /**
   * Subscribe to `host.theme.update` from Console. Returns unsubscribe.
   * Helper auto-applies tokens to document + dispatches
   * `CustomEvent('k9o:theme-changed')` BEFORE invoking the callback.
   */
  onChange(callback: (payload: ThemeUpdatePayload) => void): () => void;
  /**
   * Propose a theme change to Console. Returns a promise resolving to
   * `ProposeResult`. Per spec Console always emits the follow-on
   * `host.theme.update` synchronously; SDK enforces a 5s defensive timeout
   * for host-side pathologies. Late-arriving updates flow through registered
   * `onChange` callbacks but the already-settled propose-promise no-ops.
   */
  propose(intent: ThemeIntent, rationale?: string): Promise<ProposeResult>;
  /** Tear down the message listener + clear any pending propose. */
  dispose(): void;
};

/** The Console's snake_case payload as the typed payload, or `null` when it is not one. */
function readThemeUpdate(x: unknown): ThemeUpdatePayload | null {
  if (typeof x !== "object" || x === null) return null;
  const r = x as Record<string, unknown>;
  const { tokens, theme, theme_intent, prefers_reduced_motion, tokenset_version, last_propose_rejection } = r;
  if (typeof tokens !== "object" || tokens === null) return null;
  if (theme !== "light" && theme !== "dark") return null;
  if (theme_intent !== "light" && theme_intent !== "dark" && theme_intent !== "system") return null;
  if (typeof prefers_reduced_motion !== "boolean") return null;
  if (typeof tokenset_version !== "string") return null;
  return {
    tokens: tokens as ThemeUpdatePayload["tokens"],
    theme,
    themeIntent: theme_intent,
    prefersReducedMotion: prefers_reduced_motion,
    tokensetVersion: tokenset_version,
    ...(last_propose_rejection !== undefined
      ? { lastProposeRejection: last_propose_rejection as NonNullable<ThemeUpdatePayload["lastProposeRejection"]> }
      : {}),
  };
}

function isEnvelopeWithType<T extends string>(
  data: unknown,
  type: T,
): data is { type: T; payload?: unknown } {
  if (typeof data !== "object" || data === null) return false;
  return (data as Record<string, unknown>).type === type;
}

function defaultDocumentSink(): DocumentSink | undefined {
  const doc: unknown = (globalThis as { document?: unknown }).document;
  if (!doc || typeof doc !== "object") return undefined;
  const d = doc as {
    documentElement?: {
      style?: { setProperty(name: string, value: string): void };
      setAttribute?(name: string, value: string): void;
    };
    dispatchEvent?(event: unknown): boolean;
  };
  const el = d.documentElement;
  if (!el || !el.style || !el.setAttribute || !d.dispatchEvent) return undefined;
  return {
    setStyleProperty(name: string, value: string): void {
      el.style!.setProperty(name, value);
    },
    setDataTheme(theme: "light" | "dark"): void {
      el.setAttribute!("data-theme", theme);
    },
    dispatchThemeChanged(payload: ThemeUpdatePayload): void {
      const CustomEventCtor = (
        globalThis as { CustomEvent?: new (type: string, init?: unknown) => unknown }
      ).CustomEvent;
      if (typeof CustomEventCtor !== "function") return;
      d.dispatchEvent!(new CustomEventCtor("k9o:theme-changed", { detail: payload }));
    },
  };
}

export function createHostTheme(options: HostThemeOptions): HostTheme {
  const origin = createConsoleOriginPin(options.consoleOrigin, options.originEnv);
  const callbacks = new Set<(payload: ThemeUpdatePayload) => void>();
  const documentSink = options.documentSink ?? defaultDocumentSink();
  const timeoutMs = options.proposeTimeoutMs ?? HOST_THEME_PROPOSE_TIMEOUT_MS;

  // One pending propose at a time (rare-call-path; iframe doesn't queue rapid
  // proposes). If a second propose arrives while pending, the prior promise
  // is left for the timeout — the SDK does NOT cancel mid-flight.
  let pending: {
    intent: ThemeIntent;
    resolve: (r: ProposeResult) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  function applyPayload(payload: ThemeUpdatePayload): void {
    if (documentSink) {
      for (const [k, v] of Object.entries(payload.tokens)) {
        documentSink.setStyleProperty(k, v);
      }
      documentSink.setDataTheme(payload.theme);
      documentSink.dispatchThemeChanged(payload);
    }
  }

  const offTransport = options.transport.addMessageListener(
    (event: IframeBridgeMessageEvent) => {
      if (!origin.accept(event)) return;
      if (!isEnvelopeWithType(event.data, HOST_THEME_UPDATE)) return;
      const payload = readThemeUpdate(event.data.payload);
      if (payload === null) return;

      // Side-effects first per spec consumer-behaviour: write tokens +
      // set data-theme + dispatch CustomEvent BEFORE invoking callbacks.
      applyPayload(payload);

      // Pending propose resolution: if the update carries
      // `lastProposeRejection` matching our pending intent → rejected;
      // otherwise → accepted. Either way the late-arriving-but-already-
      // settled case: pending is already null, so no resolution occurs
      // (the update still flows through onChange callbacks per spec).
      if (pending !== null) {
        const rej = payload.lastProposeRejection;
        const settled = pending;
        clearTimeout(settled.timer);
        pending = null;
        if (rej !== undefined && rej.intent === settled.intent) {
          settled.resolve({ kind: "rejected", reason: rej.reason });
        } else {
          settled.resolve({ kind: "accepted" });
        }
      }

      // Fan-out to subscribers — handler errors swallowed per iframe-bridge
      // precedent so one bad handler can't break the channel.
      for (const cb of callbacks) {
        try {
          cb(payload);
        } catch {
          /* swallow */
        }
      }
    },
  );

  return {
    onChange(callback): () => void {
      callbacks.add(callback);
      return () => {
        callbacks.delete(callback);
      };
    },
    propose(intent, rationale): Promise<ProposeResult> {
      return new Promise<ProposeResult>((resolve) => {
        const timer = setTimeout(() => {
          if (pending !== null && pending.timer === timer) {
            pending = null;
          }
          resolve({ kind: "rejected", reason: "host-timeout" });
        }, timeoutMs);
        pending = { intent, resolve, timer };
        const message: { type: typeof IFRAME_THEME_INTENT; payload: ThemeIntentMessage } = {
          type: IFRAME_THEME_INTENT,
          payload: rationale !== undefined ? { intent, rationale } : { intent },
        };
        const target = origin.target();
        if (target === null) {
          clearTimeout(timer);
          pending = null;
          resolve({ kind: "rejected", reason: "host-timeout" });
          return;
        }
        options.transport.postMessage(message, target);
      });
    },
    dispose(): void {
      offTransport();
      callbacks.clear();
      if (pending !== null) {
        clearTimeout(pending.timer);
        pending.resolve({ kind: "rejected", reason: "host-timeout" });
        pending = null;
      }
    },
  };
}
