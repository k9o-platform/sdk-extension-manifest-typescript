/**
 * Manifest authoring API
 *
 * `defineManifest` is the typed entry point for extension authors. It accepts
 * a camelCase author input shape (SDK casing rules) and emits
 * the snake_case wire shape the validator + platform consume:
 *
 *   - `surfaces.runtimeApi` → `surfaces.runtime_api` (no `prefix`: the mount is
 *     fixed at `…/extensions/<slug>/api/`)
 *   - `surfaces.backgroundLogic` → `surfaces.background_logic`
 *   - `hooks.<event>` accepts a bare URL string (e.g. `"POST /hooks/enable"`)
 *     and the builder wraps it into the wire-shape `{ url }`
 *   - `manifest_version: 1` is set automatically (v2-launch enum-of-one)
 *   - `publisher` carries `{ name, url }` only: "verified" is derived by the platform from the
 *     signed catalogue release, never authored
 *
 * The builder does no semantic validation; that's the manifest validator's
 * job (`@k9o/extension-platform.validateManifest`). The builder gives
 * authors typed ergonomics; validation happens once, at the platform
 * boundary, against the binding + rules.
 */

import {
  MANIFEST_VERSION_V2_LAUNCH,
  type AttributionDeclaration,
  type CollectionExtractSurface,
  type CollectionIngestSurface,
  type BackgroundLogicSurface,
  type Compatibility,
  type ConsoleSurface,
  type PublicSurface,
  type CredentialRequirement,
  type DependenciesDeclaration,
  type ExternalEndpointAuthKind,
  type ExternalEndpointDeclaration,
  type ScheduleDeclaration,
  type ExternalEndpointMethod,
  type ExternalEndpointMinRole,
  type ExternalEndpointPublicCapability,
  type FeatureFlagDeclaration,
  type HookEvent,
  type HooksDeclaration,
  type ListingDeclaration,
  type LlmDeclaration,
  type Manifest,
  type Permission,
  type PricingDeclaration,
  type RevealRequestDeclaration,
  type RuntimeApiSurface,
  type SchemaDeclaration,
  type Surfaces,
  type WebhookIngressDeclaration,
  type WebhookIngressScheme,
  type AnalyticsReadSurface,
  type AnalyticsWriteSurface,
  type EventBridgeSurface,
  type PersonalDataDeclaration,
  type DependsOnEntry,
  type InstallConfigEntry,
  type MessagingProviderDeclaration,
  type TaskDeclaration,
  type WorkflowTemplateEntry,
  type EventSubscriptionEntry,
  type ErasureHookDeclaration,
} from "./manifest.ts";

/** runtime_api author input — there is no `prefix`; the mount is fixed. */
export type RuntimeApiAuthor = {
  /** Required only when `externalEndpoints` is non-empty. */
  spec?: string;
  /** Name of the `backgroundLogic.functions[]` entry hosting `k9o.bff.dispatch`; see `RuntimeApiSurface.function`. */
  function?: string;
};

/**
 * Console surface author shape. `iframe_origin` was retired and hard-dropped (2026-05-29):
 * iframes load from the CDN class subdomain derived from `static_files` (default
 * `"static"`) + slug — no per-extension origin field. Console authors supply
 * only `routes` + `bundle`.
 */
export type ConsoleSurfaceAuthor = ConsoleSurface;

export type SurfacesAuthor = {
  /** Bridge surfaces: wire-shaped already, passed through. */
  event_bridge?: EventBridgeSurface | null;
  analytics_write?: AnalyticsWriteSurface | null;
  analytics_read?: AnalyticsReadSurface | null;
  collection_ingest?: CollectionIngestSurface | null;
  collection_extract?: CollectionExtractSurface | null;
  console?: ConsoleSurfaceAuthor | null;
  runtimeApi?: RuntimeApiAuthor | null;
  backgroundLogic?: BackgroundLogicSurface | null;
  /** Public-page surface (P2); wire-identical, direct passthrough. */
  public?: PublicSurface;
};

/** Hook events map directly to a URL string; the builder wraps to `{ url }`. */
export type HooksAuthor = Partial<Record<HookEvent, string>>;

/**
 * Author shape for `external_endpoints[]` entries.
 * Mirrors the wire shape with camelCase `versionAttribute`; the builder maps to
 * wire `version_attribute`.
 */
export type ExternalEndpointAuthor = {
  path: string;
  method: ExternalEndpointMethod;
  auth: ExternalEndpointAuthKind;
  versionAttribute?: number;
  /** Required on `operator-jwt` endpoints. */
  minRole?: ExternalEndpointMinRole;
  /** Required on (and only valid on) `anonymous` endpoints. */
  publicCapability?: ExternalEndpointPublicCapability;
  /** Only valid on `extension` endpoints: the extension slugs admitted as callers. */
  allowedCallers?: readonly string[];
  description: string;
};

/** Author shape for `webhookIngress[]` entries: identical to the snake_case wire shape of `webhook_ingress[]`. */
export type WebhookIngressAuthor = WebhookIngressDeclaration;

/**
 * Compatibility author shape. camelCase author keys
 * map to wire snake_case (`tokensetVersionMin` → `tokenset_version_min`;
 * `shadcnVersionMin` → `shadcn_version_min`).
 */
export type CompatibilityAuthor = {
  tokensetVersionMin?: string;
  shadcnVersionMin?: string;
};

export type ManifestAuthor = {
  slug: string;
  name: string;
  version: string;
  publisher: { name: string; url: string };
  description: string;
  permissions: readonly Permission[];
  surfaces: SurfacesAuthor;
  /**
   * Static-files directory name (default `"static"`).
   * Platform CDN-publish reads `<extension>/<staticFiles>/` and uploads to
   * `<orgSlug>.cdn.k9o.io/@<projectSlug>/extensions/<slug>/...`. Iframe
   * bundles convention: `static/iframe/<surface>/index.html`. Builder
   * passes through to wire `static_files`.
   */
  staticFiles?: string;
  /** Vendor credentials this extension needs: role and auth shape only. */
  requires?: readonly CredentialRequirement[];
  schema?: SchemaDeclaration;
  hooks?: HooksAuthor;
  /**
   * The 6 additive declarations. The builder accepts these inline so authors
   * don't need a post-build spread to attach them. All optional; the validator
   * enforces required-when-present rules.
   */
  llm?: LlmDeclaration;
  pricing?: PricingDeclaration;
  attribution?: AttributionDeclaration;
  listing?: ListingDeclaration;
  revealRequest?: RevealRequestDeclaration;
  dependencies?: DependenciesDeclaration;
  /**
   * BFF endpoints. The builder accepts them inline so authors don't need a
   * post-build spread. Validator enforces shape + cap (`EXTERNAL_ENDPOINTS_MAX_PER_EXTENSION`)
   * + path-prefix rules.
   */
  externalEndpoints?: readonly ExternalEndpointAuthor[];
  /** Schedules the platform runs; same shape on the wire. Each names an `auth: "schedule"` endpoint. */
  schedules?: readonly ScheduleDeclaration[];
  /**
   * Webhook ingress declarations. Builder accepts them inline and emits wire `webhook_ingress`;
   * the entries are wire-shaped (snake_case keys).
   */
  webhookIngress?: readonly WebhookIngressAuthor[];
  /**
   * Feature-flag declarations. Builder accepts inline; wire shape is camelCase-already-
   * matching-snake_case (single-word `key + default + description + scope`).
   */
  featureFlags?: readonly FeatureFlagDeclaration[];
  /**
   * Collections the extension writes only by proposal. Author `checkerRole` maps to wire
   * `checker_role`: the project IAM role, by name, that must approve a proposal.
   */
  proposeOnly?: readonly { collection: string; checkerRole: string; when?: "governance_mode" }[];
  /** Personal-data declarations; the wire shape is the same snake_case shape, so entries pass through. */
  personalData?: readonly PersonalDataDeclaration[];
  /** Install settings; the wire shape is the same snake_case shape, so entries pass through (copied). */
  /** Extensions this one needs installed and enabled; wire-shaped entries `{ slug, version_range, reason }`. */
  dependsOn?: readonly DependsOnEntry[];
  /** Ready-made workflows a workflow-template extension ships; wire-shaped entries, copied through verbatim. */
  workflowTemplates?: readonly WorkflowTemplateEntry[];
  installConfig?: readonly InstallConfigEntry[];
  messagingProvider?: MessagingProviderDeclaration;
  tasks?: readonly TaskDeclaration[];
  /** Event subscriptions; same wire shape, entries pass through (copied). Each `invokes` names an `auth: "event"` endpoint. */
  eventSubscriptions?: readonly EventSubscriptionEntry[];
  /** The subject-erasure hook; same wire shape. `invokes` names an `auth: "erasure"` endpoint. */
  erasureHook?: ErasureHookDeclaration;
  /**
   * Compatibility declarations (tokenset versioning + shadcn version pin).
   * Builder maps camelCase
   * `tokensetVersionMin` → wire `tokenset_version_min`; `shadcnVersionMin`
   * → `shadcn_version_min`.
   */
  compatibility?: CompatibilityAuthor;
  /**
   * Extension-owned custom CSS-variable tokens. Keys MUST be
   * `--ext-<own-slug>-*` form (the validator regex enforces). Wire shape is camelCase-already-matching-snake_case (single-
   * word `customTokens` → `custom_tokens`); direct passthrough of the
   * `Record<string, string>` value.
   */
  customTokens?: Readonly<Record<string, string>>;
};

export function defineManifest(input: ManifestAuthor): Manifest {
  const runtimeApi: RuntimeApiSurface | null =
    input.surfaces.runtimeApi
      ? {
          ...(input.surfaces.runtimeApi.spec !== undefined
            ? { spec: input.surfaces.runtimeApi.spec }
            : {}),
          ...(input.surfaces.runtimeApi.function !== undefined
            ? { function: input.surfaces.runtimeApi.function }
            : {}),
        }
      : null;

  // Console wire surface carries routes + bundle. `iframe_origin` hard-dropped
  // (2026-05-29) — iframes load from CDN class subdomain derived
  // from `static_files` (default `"static"`) + slug.
  const consoleSurface: ConsoleSurface | null = input.surfaces.console ?? null;

  const surfaces: Surfaces = {
    console: consoleSurface,
    runtime_api: runtimeApi,
    background_logic: input.surfaces.backgroundLogic ?? null,
    ...(input.surfaces.public !== undefined
      ? { public: { ...input.surfaces.public } }
      : {}),
    ...(input.surfaces.event_bridge != null ? { event_bridge: { ...input.surfaces.event_bridge } } : {}),
    ...(input.surfaces.analytics_write != null ? { analytics_write: { ...input.surfaces.analytics_write } } : {}),
    ...(input.surfaces.analytics_read != null ? { analytics_read: { ...input.surfaces.analytics_read } } : {}),
    ...(input.surfaces.collection_ingest != null ? { collection_ingest: { ...input.surfaces.collection_ingest } } : {}),
    ...(input.surfaces.collection_extract != null ? { collection_extract: { ...input.surfaces.collection_extract } } : {}),
  };

  let hooks: HooksDeclaration | undefined;
  if (input.hooks !== undefined) {
    const out: { -readonly [K in HookEvent]?: { url: string } } = {};
    for (const [event, url] of Object.entries(input.hooks)) {
      if (typeof url === "string") {
        out[event as HookEvent] = { url };
      }
    }
    hooks = out;
  }

  return {
    manifest_version: MANIFEST_VERSION_V2_LAUNCH,
    slug: input.slug,
    name: input.name,
    version: input.version,
    publisher: {
      name: input.publisher.name,
      url: input.publisher.url,
    },
    description: input.description,
    permissions: input.permissions,
    surfaces,
    ...(input.staticFiles !== undefined
      ? { static_files: input.staticFiles }
      : {}),
    ...(input.requires !== undefined ? { requires: input.requires } : {}),
    ...(input.schema !== undefined ? { schema: input.schema } : {}),
    ...(hooks !== undefined ? { hooks } : {}),
    ...(input.llm !== undefined ? { llm: input.llm } : {}),
    ...(input.pricing !== undefined ? { pricing: input.pricing } : {}),
    ...(input.attribution !== undefined ? { attribution: input.attribution } : {}),
    ...(input.listing !== undefined ? { listing: input.listing } : {}),
    ...(input.revealRequest !== undefined
      ? { reveal_request: input.revealRequest }
      : {}),
    ...(input.dependencies !== undefined
      ? { dependencies: input.dependencies }
      : {}),
    // BFF endpoints. Author
    // camelCase `externalEndpoints[].{versionAttribute,minRole,publicCapability,allowedCallers}` map to wire snake_case
    // `external_endpoints[].{version_attribute,min_role,public_capability,allowed_callers}`.
    ...(input.externalEndpoints !== undefined
      ? {
          external_endpoints: input.externalEndpoints.map(
            (e): ExternalEndpointDeclaration => ({
              path: e.path,
              method: e.method,
              auth: e.auth,
              ...(e.versionAttribute !== undefined
                ? { version_attribute: e.versionAttribute }
                : {}),
              ...(e.minRole !== undefined ? { min_role: e.minRole } : {}),
              ...(e.publicCapability !== undefined
                ? { public_capability: e.publicCapability }
                : {}),
              ...(e.allowedCallers !== undefined ? { allowed_callers: [...e.allowedCallers] } : {}),
              description: e.description,
            }),
          ),
        }
      : {}),
    ...(input.schedules !== undefined ? { schedules: input.schedules.map((s) => ({ ...s })) } : {}),
    // Webhook ingress: author `webhookIngress` maps to wire `webhook_ingress`; entries are the same shape.
    ...(input.webhookIngress !== undefined
      ? { webhook_ingress: input.webhookIngress.map((w) => ({ ...w })) }
      : {}),
    // Feature-flag declarations. Wire shape is camelCase-already-matching-snake_case (all
    // single-word fields); direct passthrough.
    ...(input.featureFlags !== undefined
      ? { feature_flags: input.featureFlags }
      : {}),
    ...(input.proposeOnly !== undefined
      ? { propose_only: input.proposeOnly.map((d) => ({ collection: d.collection, checker_role: d.checkerRole, ...(d.when !== undefined ? { when: d.when } : {}) })) }
      : {}),
    ...(input.personalData !== undefined
      ? { personal_data: input.personalData.map((d) => ({ ...d, ...(d.columns ? { columns: d.columns.map((c) => ({ ...c })) } : {}) })) }
      : {}),
    ...(input.dependsOn !== undefined ? { depends_on: input.dependsOn.map((d) => structuredClone(d)) } : {}),
    ...(input.workflowTemplates !== undefined ? { workflow_templates: input.workflowTemplates.map((t) => structuredClone(t)) } : {}),
    ...(input.tasks !== undefined ? { tasks: input.tasks.map((t) => structuredClone(t)) } : {}),
    ...(input.messagingProvider !== undefined ? { messaging_provider: structuredClone(input.messagingProvider) } : {}),
    ...(input.installConfig !== undefined ? { install_config: input.installConfig.map((d) => structuredClone(d)) } : {}),
    ...(input.eventSubscriptions !== undefined ? { event_subscriptions: input.eventSubscriptions.map((d) => structuredClone(d)) } : {}),
    ...(input.erasureHook !== undefined ? { erasure_hook: { ...input.erasureHook } } : {}),
    // Design-system declarations. Author camelCase `compatibility.tokensetVersionMin` / `shadcnVersionMin`
    // map to wire snake_case `compatibility.tokenset_version_min` /
    // `shadcn_version_min`. `customTokens` is single-word camelCase-already-
    // matching-snake_case; direct passthrough.
    ...(input.compatibility !== undefined
      ? {
          compatibility: ((): Compatibility => {
            const c: { -readonly [K in keyof Compatibility]?: Compatibility[K] } = {};
            if (input.compatibility.tokensetVersionMin !== undefined) {
              c.tokenset_version_min = input.compatibility.tokensetVersionMin;
            }
            if (input.compatibility.shadcnVersionMin !== undefined) {
              c.shadcn_version_min = input.compatibility.shadcnVersionMin;
            }
            return c;
          })(),
        }
      : {}),
    ...(input.customTokens !== undefined
      ? { custom_tokens: input.customTokens }
      : {}),
  };
}

/**
 * Ergonomic helper for declaring `feature_flags[]`.
 *
 * The const-assertion (`as const`) preserves the exact tuple type so
 * downstream consumers can do type-level extraction of declared flag keys
 * (e.g. `(typeof flags)[number]["key"]`), enabling typed
 * `config.featureFlags.<exact-key>` access surfaces in future SDK runtime
 * helpers.
 *
 * @example
 *   import { defineFeatureFlags, defineManifest } from "@k9o/extension-manifest";
 *
 *   const flags = defineFeatureFlags([
 *     { key: "enable_streaming", default: true, description: "Enable streaming responses", scope: "project" },
 *     { key: "experimental_inference_v2", default: false, description: "Experimental v2 inference path", scope: "extension", v2xForwardBound: true },
 *   ]);
 *
 *   export default defineManifest({
 *     // ...
 *     featureFlags: flags,
 *   });
 *
 *   // Type-level extraction (forward-compatible with v2.x typed config surface):
 *   type FlagKeys = (typeof flags)[number]["key"];
 *   //   ^? "enable_streaming" | "experimental_inference_v2"
 */
export function defineFeatureFlags<
  const T extends readonly FeatureFlagDeclaration[],
>(flags: T): T {
  return flags;
}
