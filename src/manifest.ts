/**
 * Manifest types
 *
 * The Manifest is the source of truth for an extension's identity, permissions,
 * surfaces, hooks, and version. Validation logic lands in v0.1.2; the types
 * here are the wire shape and the SDK authoring surface.
 *
 * Two binding rules are reflected here:
 *   - `surfaces.background_logic.functions[]` is valid at v2; the field
 *     `runtime_tier?: "wasm" | "container"` selects the extension's own runtime.
 *   - The schema-slug `-` → `_` normalisation is binding; it is surfaced as a
 *     helper in `./slug.ts`, not a wire-format change.
 */

export const MANIFEST_VERSION_V2_LAUNCH = 1 as const;

// --- Permissions vocabulary -------------------------------------

export type DocumentsPermission = {
  domain: "documents";
  /**
   * `propose`: the `/data/<c>[/<id>]/propose` routes only, never a direct write. `cancel_propose`: one route,
   * `POST /data/<c>/propose/cancel`, to cancel this install's own pending proposals; `propose` and `write` do not imply it.
   */
  action: "read" | "write" | "delete" | "propose" | "cancel_propose";
  qualifier: readonly string[] | "*";
};

export type CollectionsPermission = {
  domain: "collections";
  action: "read" | "write";
  qualifier: readonly string[] | "*";
};

export type AttributesPermission = {
  domain: "attributes";
  action: "read" | "write";
  qualifier: readonly string[] | "*";
};

export type UsersPermission = {
  domain: "users";
  action: "read";
  /** Role filter (e.g. "PROJECT_MEMBER") or "*". */
  qualifier: string | "*";
};

export type GroupsPermission = {
  domain: "groups";
  action: "read";
  qualifier: "@caller";
};

export type FilesPermission = {
  domain: "files";
  action: "read" | "write" | "delete";
  qualifier: readonly string[] | "*";
};

export type WebhooksPermission = {
  domain: "webhooks";
  action: "subscribe";
  qualifier: readonly string[];
};

/**
 * Extension-to-extension invocation. The qualifier is a non-empty list of the exact slugs of OTHER extensions this one may
 * call (never `"*"`, never its own slug). The callee must also declare an `auth: "extension"` endpoint for the call to land.
 */
export type ExtensionsPermission = {
  domain: "extensions";
  action: "invoke";
  qualifier: readonly string[];
};

export type FunctionsPermission = {
  domain: "functions";
  action: "invoke";
  qualifier: readonly string[] | "*";
};

export type TablesPermission = {
  domain: "tables";
  action: "create" | "schema" | "read" | "write";
  /** Implicit `_self` at v2 — qualifier reserved for future cross-extension data sharing. */
  qualifier: "_self";
};

/**
 * View entity permission. Required for view-config persistence in
 * iframe-hosted view extensions (workflow-designer authoring integration).
 */
export type ViewsPermission = {
  domain: "views";
  action: "read" | "write";
  qualifier: readonly string[] | "*";
};

/**
 * Identity-record permission. Required for auth-flow authoring and
 * identity-domain management surfaces. Qualifier is a list of identity-domain slugs (e.g.
 * `["customer-tenant", "partner-org"]` per the multi-domain Gate IAK model
 * in ch03) or `"*"` for any domain.
 */
export type IdentitiesPermission = {
  domain: "identities";
  action: "read" | "write" | "delete";
  qualifier: readonly string[] | "*";
};

/**
 * Auth-flow configuration permission.
 * Required for editing per-flow-type auth configurations (sign-in / sign-up
 * / passkey / social / mfa-enforcement / ldap-bridge-).
 * Qualifier is a list of flow-type slugs or `"*"` for all flow types.
 */
export type AuthFlowsPermission = {
  domain: "auth_flows";
  action: "read" | "write";
  qualifier: readonly string[] | "*";
};

/**
 * Vector-store permission. Required for extensions that read from or write
 * to a project's vector collections (for example a context-retrieval
 * extension writing embeddings). Qualifier is a list of
 * vector-collection slugs or `"*"` for all collections.
 */
export type VectorsPermission = {
  domain: "vectors";
  action: "read" | "write";
  qualifier: readonly string[] | "*";
};

/**
 * Compliance-export transparency declaration. Grants no authority by itself — the actual
 * authorization for `exportCredentialAttestation()` is the short-lived
 * delegated token minted from a real operator's own PROJECT_AUDITOR/
 * PROJECT_ADMIN-floor call, never this manifest permission. This exists so
 * an install-time consent dialog can truthfully say "this extension may
 * request a compliance-bundle export." Qualifier is always `"*"` — no
 * narrower scope exists at this declaration layer.
 */
export type ComplianceBundlePermission = {
  domain: "compliance_bundle";
  action: "export";
  qualifier: "*";
};

/**
 * Data Bridge permission. One `databridge` resource with the sub-operation in `action`.
 * `write_analytics` (inbound write into a Pulse Analytics dataset) and `read_analytics`
 * (outbound extraction from one) are the two with a builder; `consume_cdc`/`write_sync`/
 * `read_credentials` are reserved names with nothing built behind them. `write_stream` (ingest) and `read_stream` (sink) are the event-bridge pair, paired with
 * `surfaces.event_bridge` (the gateway union includes them). `ingest_collection` (vendor to collection) and `extract_collection` (collection to vendor)
 * are the OLTP bridge pair, paired with `surfaces.collection_ingest` and `surfaces.collection_extract`; the qualifier is a list of collection slugs or `"*"`, and
 * an operator binding names the one collection.
 * For the two analytics actions the qualifier is a list of dataset slugs, or `"*"`. The grant is
 * necessary but not sufficient: an operator must also bind the extension to the dataset.
 */
export type DatabridgePermission = {
  domain: "databridge";
  action: "consume_cdc" | "write_sync" | "read_credentials" | "write_analytics" | "read_analytics" | "write_stream" | "read_stream" | "ingest_collection" | "extract_collection";
  qualifier: readonly string[] | "*";
};

/**
 * Read the names of the project's protected columns (`GET /@<p>/schema/protected-columns`: `[{collection, column, store, searchable}]`, names only, no values).
 * The qualifier is exactly `["protected_columns"]` and the grant opens that one route.
 */
export type SchemaPermission = {
  domain: "schema";
  action: "read";
  qualifier: readonly ["protected_columns"];
};

/**
 * Outbound network access (`k9o.fetch`). The qualifier is a list of exact `host[:port]` entries and/or
 * registrable-domain suffix patterns (for example `*.amazonaws.com`), or the sentinel `"@binding"` meaning
 * the concrete hosts come entirely from the operator's egress-target binding (for connectors whose hosts
 * are customer-chosen). A bare `"*"` is refused. The grant is an upper bound only: authority also
 * requires an operator binding to an exact host.
 */
export type EgressPermission = {
  domain: "egress";
  action: "fetch";
  qualifier: readonly string[] | "@binding";
};

/**
 * Send a request that the platform signs with one of the extension's own declared credential roles
 * (`POST /@<project>/extensions/<slug>/credentials/<role>/send`). The extension never sees the secret. The qualifier
 * is the role names, or `"*"`.
 */
export type EgressAuthenticatedSendPermission = {
  domain: "egress";
  action: "authenticated_send";
  qualifier: readonly string[] | "*";
};

/**
 * Call one tool on an operator-registered outbound MCP server (`POST /@<project>/mcp/servers/<server>/call`). The qualifier
 * is a non-empty list of server names (`^[a-z0-9-]{1,64}$`): the grant names servers exactly, never `"*"` or a bare string.
 * The gateway applies the same rule, then the server's own `allowedCallers`. The extension names no URL and sees no credential.
 */
export type EgressMcpPermission = {
  domain: "egress";
  action: "mcp";
  qualifier: readonly string[];
};

/**
 * Encrypt / decrypt data under the project's own key (`k9o.kibo`). The extension never names or receives a
 * key. `decrypt` additionally requires the extension to be enabled by the operator with this grant.
 */
export type KiboPermission = {
  domain: "kibo";
  action: "encrypt" | "decrypt";
  qualifier: "*";
};

/**
 * Embed text with the platform's embedding model (`k9o.ai.embed`, `POST /@<project>/ai/embeddings`). The model runs
 * in the project's region; the extension sends no key and names no provider. Qualifier is "*" only.
 * `generate` produces text from a prompt (`k9o.ai.generate`, `POST /@<project>/ai/generate`) with the organisation's
 * language models; same "*" qualifier.
 */
export type AiPermission = {
  domain: "ai";
  action: "embed" | "generate";
  qualifier: "*";
};

/**
 * Read audit events (`k9o.audit.events()`). `"_self"`: the extension's own events
 * (`GET /@<project>/extensions/<slug>/audit/events`). `"project"`: this project's audit events, for first-party
 * compliance extensions only (`…/audit/project-events`); the catalogue refuses to sign it for any other extension and
 * the platform refuses to enable or serve it.
 */
export type AuditPermission =
  | { domain: "audit"; action: "read"; qualifier: "_self" | "project" }
  /**
   * Write the extension's own audit events (`k9o.audit.emit()`, `POST /@<project>/extensions/<slug>/audit/events`).
   * `"_self"` only: the platform stamps the event type with the extension's slug, and the row is marked as the
   * extension's own statement.
   */
  | { domain: "audit"; action: "write"; qualifier: "_self" };

export type Permission =
  | DocumentsPermission
  | CollectionsPermission
  | AttributesPermission
  | UsersPermission
  | GroupsPermission
  | FilesPermission
  | WebhooksPermission
  | FunctionsPermission
  | ExtensionsPermission
  | TablesPermission
  | ViewsPermission
  | IdentitiesPermission
  | AuthFlowsPermission
  | VectorsPermission
  | ComplianceBundlePermission
  | DatabridgePermission
  | SchemaPermission
  | EgressPermission
  | EgressAuthenticatedSendPermission
  | EgressMcpPermission
  | KiboPermission
  | AiPermission
  | AuditPermission
  | MessagingPermission;

/** The channels a messaging grant or provider names. Closed. */
export const MESSAGING_CHANNELS = ["chat", "sms", "whatsapp", "email", "voice", "push"] as const;
export type MessagingChannel = (typeof MESSAGING_CHANNELS)[number];

/**
 * Messaging. `send` is qualified by the channels the extension may send on (one, or a list), never `"*"`.
 * `request_approval` asks a person to approve something and takes `"*"`.
 */
export type MessagingPermission =
  | { domain: "messaging"; action: "send"; qualifier: MessagingChannel | readonly MessagingChannel[] }
  | { domain: "messaging"; action: "request_approval"; qualifier: "*" };

export type PermissionDomain = Permission["domain"];

// --- Surfaces ---------------------------------------------------

export type ConsoleSurface = {
  routes: readonly string[];
  bundle: string;
  /**
   * The iframe entry document, relative to the bundle's unpacked root (e.g. `"iframe/editor/index.html"`).
   * The gateway prefers it over the root `console.html` / `index.html` convention, which is only a fallback:
   * a bundle with a nested layout and no root entry cannot publish without it (1 to 512 characters, relative,
   * no `..`).
   */
  iframe_path?: string;
};

/**
 * Public surface (P2, RULED 2026-10-04): the static page served on a publication's
 * `/_p/<pubId>`. A capability template (an `anonymous` + `create_only` `external_endpoints[]` entry)
 * needs no handler; the gateway performs the insert.
 */
export type PublicSurface = {
  /**
   * Path of the HTML document inside `static_files`, relative, ending `.html`
   * (e.g. `"public/index.html"`). Sibling of `surfaces.console.iframe_path`.
   */
  page_path: string;
};

export type RuntimeApiSurface = {
  /** Path within the shipped bundle to the OpenAPI spec; spec-as-documentation Required only when `external_endpoints[]` is non-empty. */
  spec?: string;
  /**
   * The `name` of the one `background_logic.functions[]` entry that hosts `k9o.bff.dispatch`
   * Required whenever `external_endpoints[]`, `hooks` or `webhook_ingress[]` is non-empty;
   * the function must be sandbox tier. One per extension, not per route.
   */
  function?: string;
};

/**
 * Function descriptor matching fields (`name`, `runtime`, `tier`,
 * `entry_point`, optional `description`). At v2 launch the manifest validator
 * routes each entry through ch07 validation; runtime label set is bound by
 * (the 13 canonical labels).
 */
export type FunctionDescriptor = {
  name: string;
  runtime: string;
  tier: "gateway" | "sandbox";
  entry_point: string;
  description?: string;
};

/**
 * Background-logic surface.
 *
 * Two extension-runtime paths:
 *
 *   - `runtime_tier` (Path A) — extension's own running process. Both
 *     `"wasm"` (Bun + WebAssembly host) and `"container"` (Firecracker, OCI to
 *     ext4 images) are first-class at v2 launch. `null` / absent = partner-hosted
 *     legacy path.
 *   - `functions[]` (Path B) — extension-deployed functions consuming the
 *     full 13-runtime catalog; the platform hosts them entirely, and this
 *     package's role is THIN (manifest validation + `source: "extension:<slug>"` tag).
 *
 * Mixed-mode extensions can declare both surfaces.
 */
export type BackgroundLogicSurface = {
  functions?: readonly FunctionDescriptor[];
  runtime_tier?: "wasm" | "container";
};

/**
 * Dynamic extension-owned route mounted by the platform gateway at
 * `<orgSlug>.api.k9o.io/@<projectSlug>/extensions/<slug>/<path>`
 * Replaces the retired `surfaces.runtime_api.{prefix,spec}` shape.
 */
export type RuntimeRoute = {
  /** Path relative to the per-extension prefix. May include `:param` segments. */
  path: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Exported function name in the extension bundle that handles this route. */
  handler: string;
  /** References a permission declared in `permissions[]`. */
  permission_scope: string;
};

/**
 * Single CLI argument descriptor for a `surfaces.cli[]` verb.
 *
 * Arg→request binding rule: by name. Binds to a path param when the invoked route
 * `path` declares `:<name>`; else to the request body on mutating routes
 * (`POST`/`PUT`/`PATCH`) or the query string on read routes (`GET`/`DELETE`).
 * An explicit `bind` overrides.
 */
export type SurfaceCliArg = {
  name: string;
  summary: string;
  position: "positional" | "flag";
  type: "string" | "number" | "boolean" | "json";
  required?: boolean;
  /** Explicit wire-binding override; derivable from route + method when absent. */
  bind?: "path" | "query" | "body";
};

/**
 * CLI verb descriptor for `surfaces.cli[]`.
 *
 * `invokes` is a reference to one of the extension's own `surfaces.runtime_routes[]`
 * entries — identified by `"<METHOD>:<path>"` (e.g., `"POST:/submissions"`). The verb
 * is a thin client over that route, inheriting its `method`, `path`, and
 * `permission_scope` (no re-declaration required).
 */
export type SurfaceCliVerb = {
  verb: string;
  summary: string;
  /** `"<METHOD>:<path>"` referencing one of this extension's `surfaces.runtime_routes[]` entries. */
  invokes: string;
  args?: readonly SurfaceCliArg[];
};

/**
 * Pathmaker WorkflowDesigner action-step surface.
 *
 * Extensions that register Pathmaker action-steps declare each step here.
 * The WorkflowDesigner host renders the static config form; runtime
 * execution resolves via the extension's gateway-mediated ops (no authoring-WASM).
 *
 * `id` MUST be slug-prefixed: `<extensionSlug>:<action>` (e.g. `context:search`).
 * `kind` is closed at v2: `"action-step"` only.
 * `config_schema[].type` is closed: `string | number | boolean | string[] | object`.
 */
export const PATHMAKER_ACTION_KIND_VALUES = ["action-step"] as const;
export type PathmakerActionKind = (typeof PATHMAKER_ACTION_KIND_VALUES)[number];

export const PATHMAKER_CONFIG_FIELD_TYPE_VALUES = [
  "string",
  "number",
  "boolean",
  "object",
  "string[]",
  "number[]",
] as const;
export type PathmakerConfigFieldType =
  (typeof PATHMAKER_CONFIG_FIELD_TYPE_VALUES)[number];

export type PathmakerConfigField = {
  name: string;
  type: PathmakerConfigFieldType;
  required?: boolean;
  /** Whether WorkflowDesigner can bind this field to an upstream step output. */
  bindable?: boolean;
  default?: unknown;
  /** A label for the field: plain text, 1 to 280 characters, with no `<`, `>` or control characters. */
  summary?: string;
};

export type PathmakerActionStep = {
  /**
   * Namespaced id: `<extensionSlug>:<action>` (e.g. `"context:search"`).
   * Validator enforces the slug-prefix; bare verbs are rejected.
   */
  id: string;
  /** Closed enum at v2; extended only by a spec amendment in a future minor. */
  kind: PathmakerActionKind;
  /** Static config fields the WorkflowDesigner renders at authoring time. */
  config_schema: readonly PathmakerConfigField[];
  /** Output-shape descriptor bound to a downstream workflow variable. Optional: an action may declare none. */
  output?: Record<string, unknown>;
};

export type PathmakerSurface = {
  /** One or more action-step declarations (≥1 required). */
  actions: readonly PathmakerActionStep[];
};

/**
 * `surfaces.event_bridge`: the Pulse Stream and external event-system connector. `protocol` is spelled exactly as the binding's
 * `target_kind`. Kept in step with the gateway's `EVENT_BRIDGE_PROTOCOLS` (`extensions/manifest.ts`): change both together.
 */
export const EVENT_BRIDGE_PROTOCOLS = [
  "kafka", "amqp", "amqp091", "mqtt", "nats", "salesforce", "kinesis", "pubsub", "webhook",
  "sqs", "sns", "pulsar", "eventbridge", "redis-streams",
] as const;
export type EventBridgeProtocol = (typeof EVENT_BRIDGE_PROTOCOLS)[number];
export type EventBridgeSurface = {
  direction: "ingest" | "sink" | "both";
  protocol: EventBridgeProtocol;
  serialization?: "json";
  /** Accepted by the shape so the business rule can refuse it with its reason: every protocol is hosted by the bridge runtime. */
  entry_point?: string;
};

/**
 * `surfaces.analytics_write` (ingest, inbound) and `surfaces.analytics_read` (extraction, outbound). The vendor field is spelled exactly as the
 * binding's `target_kind`. For the six dataset kinds a platform driver runs the bridge, so `entry_point` and `idempotency` are absent.
 */
export const DATASET_TARGET_KINDS = ["snowflake", "bigquery", "databricks", "s3", "gcs", "azure-blob", "redshift", "postgres", "mysql", "mssql", "oracle", "mongodb", "redis", "elasticsearch"] as const;
// Every vendor is a platform-driver kind: none takes an entry_point or an idempotency.
export const ANALYTICS_VENDORS = DATASET_TARGET_KINDS;
export type AnalyticsVendor = (typeof ANALYTICS_VENDORS)[number];
export type AnalyticsTarget = "declared" | "install-bound";
export type AnalyticsWriteSurface = {
  target: AnalyticsTarget;
  datasets?: readonly string[];
  infer_on_first_write?: boolean;
  source_vendor?: AnalyticsVendor;
  idempotency?: "idempotency-key" | "source-idempotent";
  entry_point?: string;
};
export type AnalyticsReadSurface = {
  target: AnalyticsTarget;
  datasets?: readonly string[];
  sink_vendor: AnalyticsVendor;
  sink_idempotency?: "sink-natural-key" | "page-identity";
  entry_point?: string;
};

/**
 * ch09 section 3.4 `surfaces.collection_ingest` / `surfaces.collection_extract`: the collection side of an OLTP Data Bridge. One per side,
 * install-bound: the operator's collection binding names the collection, the target and the mapping. The vendor is declared here.
 * `vendor_types` is the vendor's type table: each vendor type name a mapping may use, mapped to the collection field types it may map onto.
 */
export const COLLECTION_BRIDGE_VENDORS = ["postgres", "mssql", "mysql", "oracle", "mongodb", "redis"] as const;
export type CollectionBridgeVendor = (typeof COLLECTION_BRIDGE_VENDORS)[number];
/** The base Postgres types a collection field has, as `format_type` renders them with the typmod stripped. */
export const COLLECTION_FIELD_BASE_TYPES = [
  "text", "character varying", "citext", "uuid", "boolean",
  "smallint", "integer", "bigint", "numeric", "real", "double precision",
  "date", "time without time zone", "timestamp without time zone", "timestamp with time zone", "interval",
  "json", "jsonb", "bytea",
] as const;
export type CollectionFieldBaseType = (typeof COLLECTION_FIELD_BASE_TYPES)[number];
/** A collection field type: a base type, or its array form (`integer[]`). */
export type CollectionFieldType = CollectionFieldBaseType | `${CollectionFieldBaseType}[]`;
/** A vendor type name: words of letters, digits and underscores, single spaces between, at most 64 characters. */
export const VENDOR_TYPE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]*(?: [A-Za-z0-9_]+)*$/;
export const VENDOR_TYPE_NAME_MAX_LENGTH = 64;
export type VendorTypes = { [vendorType: string]: readonly CollectionFieldType[] };
export type CollectionIngestSurface = {
  target: "install-bound";
  source_vendor: CollectionBridgeVendor;
  vendor_types?: VendorTypes;
};
export type CollectionExtractSurface = {
  target: "install-bound";
  sink_vendor: CollectionBridgeVendor;
  vendor_types?: VendorTypes;
};

export type Surfaces = {
  console: ConsoleSurface | null;
  runtime_api: RuntimeApiSurface | null;
  background_logic: BackgroundLogicSurface | null;
  /**
   * Declarative extension-owned routes + Replaces the retired
   * `runtime_api.{prefix,spec}` shape. When declared, each route is mounted by the
   * platform gateway at `<orgSlug>.api.k9o.io/@<projectSlug>/extensions/<slug>/<path>`.
   */
  runtime_routes?: readonly RuntimeRoute[];
  /**
   * CLI verb declarations (`42cdcaea`). Each entry becomes a
   * `k9o ext <slug> <verb>` command, dispatched dynamically from the installed
   * extension's cached manifest — no `k9o` binary update required.
   * Each verb must reference one of this extension's own `runtime_routes[]` entries
   * via `invokes`; cannot reference external or platform routes.
   */
  cli?: readonly SurfaceCliVerb[];
  /**
   * Pathmaker WorkflowDesigner action-step declarations. Optional. Extension registers the static config form for
   * each action-step; runtime execution is gateway-mediated.
   */
  pathmaker?: PathmakerSurface;
  /** Public-page surface (P2). Optional. */
  public?: PublicSurface;
  /** Event-bridge surface. Optional; satisfies the at-least-one-surface rule. */
  event_bridge?: EventBridgeSurface | null;
  /** Data-bridge ingest surface. Optional; satisfies the at-least-one-surface rule. */
  analytics_write?: AnalyticsWriteSurface | null;
  /** Data-bridge extraction surface. Optional; satisfies the at-least-one-surface rule. */
  analytics_read?: AnalyticsReadSurface | null;
  /** Data-bridge collection ingest surface: vendor to collection. Satisfies the at-least-one-surface rule. */
  collection_ingest?: CollectionIngestSurface | null;
  /** Data-bridge collection extract surface: collection to vendor. Satisfies the at-least-one-surface rule. */
  collection_extract?: CollectionExtractSurface | null;
};

// --- Schema declaration -----------------------------------------

export type SchemaDeclaration = {
  /**
   * Table names within the per-project per-extension schema. Snake_case per
   * conventions. Cross-schema ddl is forbidden — extension-owned
   * data lives only in `k9o_<proj_id>_ext_<schema_slug>`.
   */
  tables: readonly string[];
  /**
   * Path (relative to the shipped bundle) to a directory of forward + backward
   * migration files (`<timestamp>_<description>.up.sql` / `.down.sql`) per
   * conventions.
   */
  migrations: string;
  /**
   * Tables a signed-in operator may read and write through the gateway's
   * user-facing tables route (, provisional), one entry per table.
   * A table not named here is unreachable by users. Each entry's table must be
   * in `tables`, appear once, and have a `personal_data[]` entry that declares
   * `created_by` as class `identifier`. At most `USER_TABLES_MAX_PER_EXTENSION`.
   */
  user_tables?: readonly UserTableDeclaration[];
};

/** `schema.user_tables[]` entry. One `min_role` per table, for reads and writes. */
export type UserTableDeclaration = {
  table: string;
  min_role: UserTableMinRole;
};

/** Closed sets of project roles, not a ladder. */
export const USER_TABLE_MIN_ROLES = [
  "PROJECT_VIEWER",
  "PROJECT_MEMBER",
  "PROJECT_ANALYST",
  "PROJECT_EDITOR",
  "PROJECT_ADMIN",
] as const;
export type UserTableMinRole = (typeof USER_TABLE_MIN_ROLES)[number];
export const USER_TABLES_MAX_PER_EXTENSION = 25;

// --- Hooks declaration (+) -----------------------------------

/**
 * Seven lifecycle events (a closed enum at v2 launch).
 *
 * - `enable` — first enable per project (POST handler)
 * - `configure` — Console-driven configuration update (POST handler)
 * - `activate` — extension activation post-enable + on-resume (POST handler)
 * - `deactivate` — extension deactivation (POST handler)
 * - `purge` — fired after purge confirmation, before the schema drop or preservation (POST handler)
 * - `monitor` — platform-cadenced liveness/health (GET handler; default 60s
 *   cadence per (project, extension), configurable per tier; emits
 *   `extensions-admin.<slug>.monitor_failed` audit event on HTTP non-2xx OR
 *   timeout OR `healthy:false` return; 3 consecutive failures within 5-min
 *   window flag extension degraded in per-enable status; platform DOES NOT
 *   auto-disable — forensic visibility, not a kill-switch). Opt-in by declaring `hooks.monitor`.
 * - `data_export` — partner-initiated data export (POST handler; normative)
 * - `call_decided` — a call the Warden held for approval has ended (POST handler; opt-in). Sent only to the install
 *   that made the call; served by `k9o.hooks.onCallDecided`. Undeclared, the extension reads
 *   `GET /@<project>/mcp/calls/:callId` instead.
 */
export type HookEvent =
  | "enable"
  | "purge"
  | "configure"
  | "activate"
  | "deactivate"
  | "monitor"
  | "data_export"
  | "call_decided";

export type HookSpec = {
  /** "POST /hooks/enable" pattern; relative to the extension's runtime API prefix. */
  url: string;
};

export type HooksDeclaration = Partial<Record<HookEvent, HookSpec>>;

// --- Publisher --------------------------------------------------

export type Publisher = {
  name: string;
  url: string;
  // No `verified` field: "verified" is a platform-derived fact read
  // from the signed catalogue release or the registry, never authored. An authored value is refused.
};

// --- LLM declaration (Wave 1 + type-(b) AI agent) -------

/**
 * Curated open-source LLM library at v2 launch. Hosted on
 * the platform's CPU-backed inference path (no GPU at v2). Tier-gating is policy at
 * the gateway; the manifest only declares model identifiers it accepts.
 */
export const CURATED_LLM_MODELS = ["phi-3-mini", "mistral-7b"] as const;
export type CuratedLlmModel = (typeof CURATED_LLM_MODELS)[number];

export type LlmDeclaration = {
  /** Models the extension's runtime accepts; `default` must be a member. */
  compatibility: readonly CuratedLlmModel[];
  default: CuratedLlmModel;
};

// --- Pricing (Wave 1 + revenue-model spec) ------------------------

export type PricingModel = "consumption_reward" | "flat_rate" | "hybrid";

/**
 * Closed enum of consumption-attribution dimensions metered against the
 * `originating_extension_id` (ch09 section 3.2). Eight tokens (platform inference is metered input and output separately); an empty list is valid. A meter that is not billed is not
 * attributable, so `api_requests`, `data_writes`, `audit_ledger_writes` and `data_reads_1k` were removed on 2026-10-08,
 * with no alias, and `kibo_operations` is now `vault_operations`. `embedding_tokens` is not billable until the rating
 * service rates it.
 */
export const CONSUMPTION_ATTRIBUTION_DIMENSIONS = [
  "vault_operations",
  "egress_gb",
  "storage_gb_hours",
  "cpu_ms",
  "fuel_units",
  "embedding_tokens",
  "inference_input_tokens",
  "inference_output_tokens",
] as const;
export type ConsumptionAttributionDimension =
  (typeof CONSUMPTION_ATTRIBUTION_DIMENSIONS)[number];

export type FlatRateConfig = {
  /** USD-denominated; settlement currencies converted at payout per spec. */
  amount_usd: number;
  period: "month" | "year";
  per_unit: "project" | "seat" | "usage";
};

export type PricingDeclaration = {
  model: PricingModel;
  /** Required when `model` is `"flat_rate"` or `"hybrid"`. */
  flat_rate?: FlatRateConfig;
  /** Required when `model` is `"consumption_reward"` or `"hybrid"`. */
  consumption_attribution?: readonly ConsumptionAttributionDimension[];
};

// --- Tier gating (Wave 1) -----------------------------------------

export type CloudTier = "base_camp" | "ascent" | "ridge" | "summit";
export type EnterpriseTier = "sovereign_control" | "private_perimeter";

export type TierGatingDeclaration = {
  min_cloud_tier?: CloudTier;
  min_enterprise_tier?: EnterpriseTier;
  /** Per-tier feature caps; sub-shape reserved for a future refinement. */
  features_by_tier?: Readonly<Record<string, unknown>>;
};

// --- Attribution (Wave 1) -----------------------------------------

/**
 * Closed 16-value function-category taxonomy (a functional category, not a
 * class).
 *
 * Extending the enumeration requires a spec amendment (closed-taxonomy rule). The
 * `"data-bridge"` value composes with `surfaces.cdc_consumer` / `surfaces.sync_writer`
 * + `bridge.*` permission scopes (Data Bridge extensions only).
 */
export const ATTRIBUTION_FUNCTION_CATEGORIES = [
  "data-enrichment",
  "ai-agent",
  "workflow-template",
  "observability-monitoring",
  "compliance-governance",
  "notification-messaging",
  "analytics-bi",
  "content-search-storage",
  "payment-commerce",
  "data-bridge",
  "event-bridge",
  "developer-tool",
  "crm-support",
  "data-migration",
  "ai-tool",
  "other",
] as const;
/** `attribution.class`: the extension's class, case-sensitive. Kept in step with the gateway's `MANIFEST_EXTENSION_CLASSES`. */
export const ATTRIBUTION_CLASSES = ["Trailblazer", "Anchor", "Circuit"] as const;
export type AttributionClass = (typeof ATTRIBUTION_CLASSES)[number];

/** `personal_data[].subject_identifier`: how a subject is looked up. */
export const PERSONAL_DATA_SUBJECT_IDENTIFIERS = ["email", "phone_e164"] as const;
export type PersonalDataSubjectIdentifier = (typeof PERSONAL_DATA_SUBJECT_IDENTIFIERS)[number];

export type AttributionFunctionCategory =
  (typeof ATTRIBUTION_FUNCTION_CATEGORIES)[number];

export type AttributionDeclaration = {
  built_by: string;
  partnership_tier?: 1 | 2 | 3;
  featured?: boolean;
  /**
   * Platform-assigned only — partner-supplied `trailblazer: true` is rejected
   * by the validator. Trailblazer status flips during Warden review.
   *
   * Renamed from `pathfinder` (a developer-facing breaking change). The slug-reservation list
   * `PATHFINDER_RESERVED_SLUGS` keeps its name — only the attribution field
   * was renamed.
   */
  trailblazer?: boolean;
  /**
   * Function-category taxonomy label (16-value closed
   * enumeration `ATTRIBUTION_FUNCTION_CATEGORIES`). Partner-declared (NOT
   * platform-assigned — unlike `featured` / `trailblazer`); surfaces in the
   * Hub catalogue facet + drives Bridge-surface composition validation
   * (`"data-bridge"` gates `surfaces.cdc_consumer` / `surfaces.sync_writer`).
   */
  function_category?: AttributionFunctionCategory;
  /** The extension's class: "Trailblazer", "Anchor" or "Circuit" (case-sensitive). */
  class?: AttributionClass;
};

// --- Listing (Wave 1 marketplace metadata) ------------------------
//
// Field mapping from the older manifest shape:
//   long_description  → description   (was stale in SDK)
//   hero_image        → banner_url    (canonical; was stale)
//   screenshots       → preview_urls  (canonical; was stale)
//   (absent)          → app_icon_url  (NEW — required)
//   (absent)          → video_url?    (NEW optional)
//   tagline / documentation_url / categories_secondary / keywords: already aligned
//
// NOTE: `shortDescription` placement (manifest vs Hub-only) is undecided;
// it is not added here until that is settled.

/**
 * Reveal-gate transparency declaration. Advisory only — names no columns (that's
 * per-project, customer-opted) and grants nothing; the gateway's fail-closed
 * extension-reveal gate is the actual authority. An extension
 * with no `reveal_request` cannot be admitted to any reveal gate: the
 * Console will not offer the grant, and the fail-closed default excludes it.
 */
export type RevealRequestDeclaration = {
  /** Recorded in the reveal-grant event when the customer admits this extension. */
  purpose: string;
};

export type ListingDeclaration = {
  /** A one-line label: plain text, 1 to 280 characters, with no `<`, `>` or control characters. */
  summary?: string;
  /**
   * Short headline (≤ 80 chars). Required when `listing` is
   * declared; validator enforces. Replaces the old manifest-side `summary`
   * field (renamed per v2.0.439).
   */
  tagline?: string;
  /**
   * Markdown-formatted description (≤ 2048 chars).
   * Renamed from `long_description`.
   */
  description?: string;
  /**
   * App icon URL. Added to the SDK — previously
   * absent despite being present in extension manifests. HTTPS URL required.
   */
  app_icon_url?: string;
  /**
   * Banner/hero image URL.
   * Renamed from `hero_image`. HTTPS URL required.
   */
  banner_url?: string;
  /**
   * Preview screenshot URLs.
   * Renamed from `screenshots`. Non-empty strings (HTTPS URLs).
   */
  preview_urls?: readonly string[];
  /** Optional promotional video URL (HTTPS). optional field. */
  video_url?: string;
  /** Link to extension documentation. HTTPS URL required. */
  documentation_url?: string;
  categories_secondary?: readonly string[];
  keywords?: readonly string[];
};

// --- Dependencies (Wave 1) ----------------------------------------

export type DependenciesDeclaration = {
  /** NPM module → semver range. Curated allowlist enforcement is Warden-side. */
  npm?: Readonly<Record<string, string>>;
  /** WASM module → semver range. */
  wasm?: Readonly<Record<string, string>>;
};

// --- External endpoints (BFF pattern; forward-amendment) -

/**
 * BFF (Backend-For-Frontend) endpoint method enum. Standard
 * HTTP verbs; gateway-side routing.
 */
export const EXTERNAL_ENDPOINT_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
] as const;
export type ExternalEndpointMethod = (typeof EXTERNAL_ENDPOINT_METHODS)[number];

/**
 * Project-role ladder `min_role` may name, lowest first. `PROJECT_AUTHOR` is a
 * Studio-access grant off the ladder and is deliberately not a value. Byte-identical to the gateway's
 * `EXTERNAL_ENDPOINT_MIN_ROLES`.
 */
export const EXTERNAL_ENDPOINT_MIN_ROLES = [
  "PROJECT_VIEWER",
  "PROJECT_MEMBER",
  "PROJECT_EDITOR",
  "PROJECT_ADMIN",
] as const;
export type ExternalEndpointMinRole = (typeof EXTERNAL_ENDPOINT_MIN_ROLES)[number];

/** Capability class of an `anonymous` endpoint. */
export const EXTERNAL_ENDPOINT_PUBLIC_CAPABILITIES = ["create_only"] as const;
export type ExternalEndpointPublicCapability = (typeof EXTERNAL_ENDPOINT_PUBLIC_CAPABILITIES)[number];

/**
 * BFF endpoint auth-surface enum.
 * - `operator-jwt`: Gate-issued operator-identity JWT (canonical Paperless /
 *   mobile-client / web-embed case)
 * - `anonymous`: no auth required (rate-limited at gateway; reserved for
 *   genuinely public surfaces; subject to abuse controls)
 * - `plugin-token`: internal extension-to-extension calls only (NOT externally
 *   reachable from the BFF mount-point — gateway returns
 *   `EXTENSION_INVOCATION_DENIED` for external requests)
 * - `schedule`: called only by the platform's scheduler, for one of the extension's
 *   `schedules`. Every other caller gets the 404 an undeclared path gets. Takes no `min_role`.
 * - `event`: called only by the platform's event drain, delivering one of the extension's `event_subscriptions`. Takes no `min_role`.
 * - `erasure`: called only by the platform's subject-erasure saga, for the extension's `erasure_hook`. Takes no `min_role`.
 * - `extension`: reachable only by another extension holding `(extensions, invoke, [<this slug>])`; an operator cannot
 *   reach it. `min_role` is optional, and `allowed_callers` is required: the slugs of the extensions admitted as callers.
 * - `platform`: called only by a request the platform builds for a named purpose: the breached-password range lookup, or an
 *   install setting's `verify`. Takes no `min_role`; the caller arrives as `{ kind: "platform", purpose }`.
 */
export const EXTERNAL_ENDPOINT_AUTH_KINDS = [
  "operator-jwt",
  "anonymous",
  "plugin-token",
  "schedule",
  "event",
  "erasure",
  "extension",
  "platform",
] as const;
export type ExternalEndpointAuthKind =
  (typeof EXTERNAL_ENDPOINT_AUTH_KINDS)[number];

/** Cap on `schedules` per extension. */
export const SCHEDULES_MAX_PER_EXTENSION = 4;
/** A schedule's name: unique within the extension. */
export const SCHEDULE_NAME_PATTERN = /^[a-z0-9-]{1,64}$/;
/** The cron aliases a schedule may use; each fires at most once an hour. */
export const SCHEDULE_CRON_ALIASES = ["@hourly", "@daily", "@midnight", "@weekly", "@monthly", "@yearly", "@annually"] as const;

/**
 * A schedule the platform runs for the extension. On `cron` (UTC, at most once an hour) the scheduler calls
 * `invokes`, a declared `auth: "schedule"` endpoint given as `"<METHOD>:<path>"`, with an empty JSON body. The
 * handler's request carries `caller: { kind: "schedule", name }` and `origin: { kind: "system" }`, and the call runs
 * with the extension's own grants only. A failed run is not retried; the next one is the retry. Operators can't
 * pause, edit or delete a schedule; disabling or uninstalling the extension stops it.
 */
export type ScheduleDeclaration = {
  name: string;
  /** Five-field cron or an alias from `SCHEDULE_CRON_ALIASES`. The minute field must be a single value. */
  cron: string;
  invokes: string;
};

/**
 * Cap on `externalEndpoints` per extension at v2 launch (25); enforced at
 * manifest validation. Bounds the BFF surface area per extension.
 */
export const EXTERNAL_ENDPOINTS_MAX_PER_EXTENSION = 25;

/** Cap on `propose_only` entries per extension. */
export const PROPOSE_ONLY_MAX_PER_EXTENSION = 50;
/** A propose-only collection name: a letter, then letters, digits or `_`; no leading `_` (platform-reserved). */
export const PROPOSE_ONLY_COLLECTION_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,62}$/;
/** Longest `checker_role`. */
export const PROPOSE_ONLY_CHECKER_ROLE_MAX_LENGTH = 128;
/** Bounds on `webhook_ingress[].replay_protection_window_secs`, in seconds. */
export const WEBHOOK_REPLAY_WINDOW_MIN_SECS = 60;
export const WEBHOOK_REPLAY_WINDOW_MAX_SECS = 900;

/** A collection the extension may write only by proposal, and the project role that must approve the proposal. */
export type ProposeOnlyDeclaration = {
  collection: string;
  checker_role: string;
  /**
   * `"governance_mode"`: propose-only only while the project is in governance mode; outside it a plain write is admitted. Absent: always
   * propose-only. Adding it to an installed marking loosens it and needs re-authorisation.
   */
  when?: "governance_mode";
};

/** Cap on `personal_data` entries per extension. */
export const PERSONAL_DATA_MAX_PER_EXTENSION = 500;
/** Who a table or collection's personal data is about; decides which erasure path reaches it. */
export const PERSONAL_DATA_SUBJECT_KINDS = ["end_user", "member", "contact", "external"] as const;
export type PersonalDataSubjectKind = (typeof PERSONAL_DATA_SUBJECT_KINDS)[number];
/** What a column holds. */
export const PERSONAL_DATA_COLUMN_CLASSES = ["contact", "content", "identifier", "health", "financial"] as const;
export type PersonalDataColumnClass = (typeof PERSONAL_DATA_COLUMN_CLASSES)[number];
/** A table, collection, subject-column or column name. */
export const PERSONAL_DATA_IDENTIFIER_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
export const PERSONAL_DATA_IDENTIFIER_MAX_LENGTH = 63;
export const PERSONAL_DATA_COLUMNS_MAX_PER_ENTRY = 200;
export const PERSONAL_DATA_ERASE_ROUTE_MAX_LENGTH = 256;
/** `reviewed_columns` on a table entry: at most this many, each with a reason of 1 to the second constant's length. */
export const PERSONAL_DATA_REVIEWED_COLUMNS_MAX_PER_ENTRY = 200;
export const PERSONAL_DATA_REVIEWED_REASON_MAX_LENGTH = 200;

/**
 * One table or collection's personal-data declaration (; the gateway's `ManifestPersonalDataEntry`).
 * Name exactly one of `table` and `collection`. Either `no_personal_data: true` alone, or a subject kind with its columns:
 * `subject_column` is required for `end_user`, `member` and `contact`. An `external` entry is erased through the manifest's
 * `erasure_hook`, which it then requires; `erase_route` is retired and refused.
 */
export type PersonalDataDeclaration = {
  table?: string;
  collection?: string;
  no_personal_data?: true;
  subject_kind?: PersonalDataSubjectKind;
  columns?: readonly { name: string; class: PersonalDataColumnClass }[];
  subject_column?: string;
  /** How a subject is looked up: "email" or "phone_e164". */
  subject_identifier?: PersonalDataSubjectIdentifier;
  /** Retired: an `external` entry is erased through `erasure_hook`. The signer refuses it (`erase_route_retired`). */
  erase_route?: string;
  /**
   * On a table entry only: columns of a type the platform treats as personal-data-bearing (email, phone, json, network address, money) that
   * hold no data about a subject, each with the reason. A covered-type column must be in `columns` or here, or the bundle is refused at upload.
   * Allowed beside `no_personal_data`.
   */
  reviewed_columns?: readonly { name: string; reason: string }[];
};

/**
 * BFF endpoint declaration.
 *
 * Wire shape (snake_case sub-fields, e.g. `iframe_origin`,
 * `tier_gating`, `entry_point`). Author input via the SDK builder
 * uses camelCase `versionAttribute`; the
 * builder maps to wire `version_attribute`.
 */
export type ExternalEndpointDeclaration = {
  /**
   * Sub-path under the extension's gateway-mounted external prefix
   * `/v2/projects/<id>/ext/<slug>/...`. Validator rejects paths starting with
   * `/v2/projects/` or `/ext/` — the prefix is gateway-mounted, not authored.
   */
  path: string;
  method: ExternalEndpointMethod;
  auth: ExternalEndpointAuthKind;
  /**
   * Integer; gateway injects this as a top-level `version` field on the JSON
   * response envelope Allows the same client binary to handle
   * v1↔v2 transitions by dispatching on the response `version` field. Must
   * be a non-negative integer.
   */
  version_attribute?: number;
  /** Required on every `operator-jwt` endpoint; the gateway forwarder enforces it before dispatch. */
  min_role?: ExternalEndpointMinRole;
  /** Required on (and only valid on) an `anonymous` endpoint. */
  public_capability?: ExternalEndpointPublicCapability;
  /**
   * Required on an `extension` endpoint and valid on no other: the slugs of the extensions admitted as callers (1 to 25, no repeats,
   * never this extension's own slug). A caller outside the list is refused even when it holds the `extensions` `invoke` grant.
   */
  allowed_callers?: readonly string[];
  /** Human-readable, 1-280 chars; surfaces in Console extension-inspector + Hub listing. */
  description: string;
};

// --- Webhook ingress -------------------------------------------------------

/**
 * Webhook signature-verification scheme enum
 * (21-value registry: 20 first-class schemes + `"custom"` escape hatch).
 * Gateway-side signature verification picks up the scheme declaration at
 * runtime + applies the appropriate verification routine per provider's
 * signed-payload convention.
 *
 * Schemes:
 * - `stripe-v1` — Stripe webhook signature (`Stripe-Signature` header, HMAC-SHA256)
 * - `slack-v0` — Slack request signing (`X-Slack-Signature` header, HMAC-SHA256 + timestamp)
 * - `github-hmac-sha256` — GitHub HMAC-SHA256 (`X-Hub-Signature-256` header)
 * - `sendgrid-v3-ed25519` — SendGrid Event Webhook (Ed25519 signature)
 * - `twilio` — Twilio request validation (`X-Twilio-Signature` HMAC-SHA1)
 * - `shopify` — Shopify HMAC-SHA256 (`X-Shopify-Hmac-SHA256` header)
 * - `linear` — Linear webhook (HMAC-SHA256)
 * - `notion` — Notion verification token
 * - `discord` — Discord interactions (Ed25519)
 * - `ms-teams` — Microsoft Teams bot framework (Bearer JWT)
 * - `atlassian-jwt` — Atlassian Connect JWT (Jira / Confluence)
 * - `generic-hmac-sha256` — Generic HMAC-SHA256 fallback for custom providers
 *
 * 5 vendor schemes with non-uniform algorithms:
 * - `gitlab-token` — plain secret-token equality; X-Gitlab-Token
 * - `intercom-hmac-sha1` — HMAC-SHA1 hex; X-Hub-Signature
 * - `vercel-hmac-sha1` — HMAC-SHA1 hex; x-vercel-signature
 * - `webflow-hmac-sha256` — HMAC-SHA256 over timestamp-concat; replay-protection
 * - `woocommerce-hmac-sha256` — base64-encoded HMAC-SHA256; X-WC-Webhook-Signature
 *
 * Additional first-class schemes:
 * - `figma` — passcode equality in JSON body; gateway extracts `payload.passcode`
 * - `azure-event-grid` — AAD JWT (`Authorization: Bearer`) + SubscriptionValidationEvent handshake
 *
 * Escape hatch:
 * - `custom` — gateway skips signature verification; extension handles extension-side
 *   via `k9o.kibo.getSecret`. Subject to Warden review + Console install-flow
 *   disclosure.
 */
export const WEBHOOK_INGRESS_SCHEMES = [
  "stripe-v1",
  "slack-v0",
  "github-hmac-sha256",
  "sendgrid-v3-ed25519",
  "twilio",
  "shopify",
  "linear",
  "notion",
  "discord",
  "ms-teams",
  "atlassian-jwt",
  "generic-hmac-sha256",
  /** CometD streaming push (13th scheme). */
  "salesforce-cometd",
  /**
   * 5 additional vendor schemes (non-uniform algorithms; each needs a
   * gateway adapter).
   *
   * - gitlab-token: plain secret-token equality (NOT HMAC); X-Gitlab-Token
   * - intercom-hmac-sha1: HMAC-SHA1 hex; X-Hub-Signature (sha1=<sig>)
   * - vercel-hmac-sha1: HMAC-SHA1 hex; x-vercel-signature
   * - webflow-hmac-sha256: HMAC-SHA256 over timestamp-concat; replay-protection
   * - woocommerce-hmac-sha256: base64-encoded HMAC-SHA256; X-WC-Webhook-Signature
   */
  "gitlab-token",
  "intercom-hmac-sha1",
  "vercel-hmac-sha1",
  "webflow-hmac-sha256",
  "woocommerce-hmac-sha256",
  /**
   * Figma passcode-based verification. Gateway extracts `payload.passcode` from JSON body +
   * constant-time compares against `signing_secret_ref`. No replay-protection.
   * First-class, so no extension needs `"custom"` (and its review and disclosure) for it.
   */
  "figma",
  /**
   * Azure Event Grid AAD JWT + SubscriptionValidationEvent handshake.
   * Gateway: AAD JWT in `Authorization: Bearer` (Microsoft JWKS; aud/iss validation)
   * + one-time handshake on first delivery (gateway echoes `validationCode`; state
   * in `_ext_<slug>.webhook_secrets`). Amortises across Azure-Event-Grid-class
   * extensions (Service Bus / Functions Event Grid triggers / custom-topic notifications).
   */
  "azure-event-grid",
  /**
   * Zendesk webhooks: base64 HMAC-SHA256 over the timestamp concatenated
   * directly with the raw body; headers `X-Zendesk-Webhook-Signature` and
   * `X-Zendesk-Webhook-Signature-Timestamp`; replay window honoured. First-class because it fails
   * the test for `generic-hmac-sha256` (timestamp inside the signed message, base64 digest).
   */
  "zendesk-hmac-sha256",
  /**
   * Escape hatch.
   * Gateway skips signature verification; extension fetches secret via
   * `k9o.kibo.getSecret` + handles verification extension-side. Subject to:
   * Warden review + Console install-flow disclosure.
   */
  "custom",
] as const;
export type WebhookIngressScheme = (typeof WEBHOOK_INGRESS_SCHEMES)[number];

/**
 * Webhook ingress declaration, exactly the `WebhookIngressDeclaration`.
 *
 * The key (`webhook_ingress`) and every nested field are snake_case on the wire.
 */
export type WebhookIngressDeclaration = {
  /** Sub-path under the gateway-mounted `/api/<slug>/webhooks/...` prefix. */
  path: string;
  /** Signature-verification scheme per the `WEBHOOK_INGRESS_SCHEMES` enum. */
  signature_scheme: WebhookIngressScheme;
  /** Request header carrying the signature, e.g. `Stripe-Signature`. */
  /** Required for every scheme except `figma` and `salesforce-cometd`, where no header carries the signature and it must be omitted. */
  signature_header?: string;
  /**
   * `generic-hmac-sha256` only: a literal prefix the sender puts before the hex digest,
   * e.g. `"sha256="` for Jira admin webhooks and Bitbucket Cloud (`X-Hub-Signature: sha256=<hex>`). A delivery
   * without it is refused. 1 to 32 characters, no whitespace. Refused on every other scheme (fixed header format).
   */
  signature_prefix?: string;
  /** Header carrying the delivery timestamp, for replay-protection schemes. */
  timestamp_header?: string;
  /**
   * Vestigial: optional, holds no secret, and nothing resolves it; the receive route verifies against
   * the per-path webhook secret. Still bounded (1 to 256 characters) when present.
   */
  signing_secret_ref?: string;
  /**
   * Replay window in seconds, 60 to 900; default 300. Enforced where the signature scheme signs a timestamp
   * (a vendor timestamp header, `stripe-v1`, `atlassian-jwt`, or `generic-hmac-sha256` with `timestamp_header`).
   */
  replay_protection_window_secs?: number;
  /** Per-project gating; the customer toggles it in Console. */
  enabled: boolean;
  /**
   * Required iff `signature_scheme === "salesforce-cometd"`: the Streaming API path,
   * `/event/<PlatformEventName>` or `/data/<ChangeEventChannel>`. Refused for every other
   * scheme. One channel per entry; declare several entries for several channels.
   */
  channel?: string;
};

// --- Feature flags ---------------------------------------------------------

/**
 * Feature-flag scope.
 *
 * - `project` — flag value per project (operator can toggle per install)
 * - `extension` — flag value per extension (partner-author default; not
 *   project-overridable; useful for partner-side capability gating)
 * - `runtime` — flag value at runtime (computed per invocation; useful for
 *   experimental cohorting via project-substrate evaluation)
 */
export const FEATURE_FLAG_SCOPES = ["project", "extension", "runtime"] as const;
export type FeatureFlagScope = (typeof FEATURE_FLAG_SCOPES)[number];

/**
 * Feature-flag declaration.
 *
 * Enables install-time validation of feature-flag declarations + Console UI
 * surfacing of the flag-config surface (operators toggle declared flags).
 * Extensions can read flags at runtime via `config.featureFlags.<key>`
 * regardless; declaration is the manifest-level commitment.
 *
 * **v2-launch:** `default` is `boolean` only (validator enforces). The
 * `v2xForwardBound` marker is an authoring annotation for flags the partner
 * intends to upgrade to non-boolean shapes (enum / numeric / string) in
 * v2.x via a future amendment; the marker is preserved
 * through validation but carries no runtime semantics at v2-launch.
 *
 * **Authoring ergonomics:** use `defineFeatureFlags([...])` helper (in
 * `builder.ts`) for const-assertion preserving exact tuple type — enables
 * downstream type-level extraction of declared keys (e.g. for typed
 * `config.featureFlags.<exact-key>` access surfaces).
 */
export type FeatureFlagDeclaration = {
  /** Flag key (snake_case identifier conventions). */
  key: string;
  /** Default value applied when no per-project / per-extension override exists. */
  default: boolean;
  /** Human-readable description; surfaces in Console flag-config UI. */
  description: string;
  /** Scope at which the flag is evaluated. */
  scope: FeatureFlagScope;
  /**
   * v2.x forward-binding marker (optional). Set `true` when the partner
   * intends to upgrade this flag to a non-boolean shape (enum / numeric /
   * string) in v2.x via a future amendment. The validator
   * preserves the marker without semantic interpretation at v2-launch;
   * `default` remains `boolean` until the amendment lands.
   */
  v2xForwardBound?: boolean;
};

// --- MCP tool registry -----------------------------------------------------

/**
 * A single MCP tool declared inline with an extension manifest.
 * One shape for both extension-owned
 * tools and first-party platform tools. The platform owns the gate-API runtime;
 * this type is the manifest-declaration surface only.
 *
 * Three hard rules:
 * 1. `required_grants` = byte-identical/ (resource, action, qualifier)
 *    triples; validated against the closed vocabulary.
 * 2. `governed_op_class` is an optional capability declaration, never the emitted
 *    class: the gateway derives that at the gate and ignores this field there.
 * 3. Agent scope bounds (sub:U ceiling + scopeConstraints) are enforced
 *    by the gateway, not here.
 */
export type McpToolManifestEntry = {
  /** MCP tool name — snake_case identifier. */
  name: string;
  /** Human-readable description surfaced in Console + billing UI. */
  description: string;
  /**
   * JSON Schema object describing the tool's input.
   * Validated as a non-null object at manifest-registration time; deep
   * JSON Schema conformance is the responsibility of the gate-API runtime.
   */
  inputSchema: Record<string, unknown>;
  /**
   * Optional capability declaration ("brokered" = brokerage-eligible). Never the
   * emitted class: the gateway derives that at the gate and never reads this.
   */
  governed_op_class?: "standard" | "semantic" | "brokered";
  /**
   * (resource, action, qualifier) grant triples required by this tool.
   * Byte-identical to the/ Permission shape; validated against
   * the closed vocabulary. Empty array = no additional grants beyond
   * the extension's top-level permissions.
   */
  required_grants: readonly Permission[];
  /** Whether every call is held for attestation before it runs. */
  requires_attestation: boolean;
  /** Opt into advisory classification on invoke. Advisory only: it never gates. */
  advisory_classification?: boolean;
  /** Idempotency contract for this tool. */
  idempotency?: {
    /** Whether callers MUST supply an idempotency key. */
    required: boolean;
    /** The input field carrying the idempotency key. */
    key_field: string;
  };
};

/** Maximum MCP tools per extension. */
export const MCP_TOOLS_MAX_PER_EXTENSION = 50;

// --- Compatibility ---------------------------------------------------------

/**
 * Compatibility declarations: Console tokenset versioning and a shadcn
 * version pin.
 *
 * Extensions assert minimum platform-side versions they're authored against.
 * Console reads its own shipped versions at iframe-init time + folds into the
 * init envelope so iframes can self-degrade. Banner-with-mount UX at
 * version-mismatch — Console NEVER hard-refuses.
 *
 * Forward-compatible object — opens for `runtimeVersionMin` / `gateVersionMin`
 * etc. later without manifest-schema thrash.
 *
 * **Wire shape:** snake_case sub-fields. Author input via
 * builder uses camelCase `compatibility.tokensetVersionMin`; builder maps
 * to wire `compatibility.tokenset_version_min`.
 */
export type Compatibility = {
  /**
   * Minimum Console tokenset version (semver) the extension targets.
   * Console reads its own shipped `tokensetVersion` constant (initial
   * `"2.0.0"`) + Banner-with-mount when Console version
   * is below this. Iframe receives `tokensetVersion` in init envelope for
   * self-degradation.
   */
  tokenset_version_min?: string;
  /**
   * Minimum Shadcn/ui version (semver) the extension's bundled components
   * target. Console reads its own shipped Shadcn version + Banner-with-mount
   * when below. Version-pin at v2; shared
   * `@k9o/ui` package banked for v2.x (partner-developed 3rd-party
   * extensions live outside the monorepo; sovereign-registry distribution
   * is v2.x scope).
   */
  shadcn_version_min?: string;
};

// --- Manifest (+) --------------------------------------------

/**
 * A vendor credential the extension needs. The extension names a logical `role` and the auth
 * `shape` (a scheme name from the platform's in-boundary vocabulary: `bearer`, `http_basic`, ...); the
 * operator binds a credential at enable, the Core injects it, and the extension never holds the value.
 * Names only: a manifest carries no value, default or URL for it.
 */
export type CredentialRequirement = {
  /** `[a-z0-9-]+`, 1 to 64 chars, scoped to the extension. Never a concrete `sec_` id. */
  role: string;
  /** An in-boundary auth scheme name; validated against the platform vocabulary at registration. */
  shape: string;
  /**
   * Whose credential this role holds. `install` (default when
   * absent): one credential for the install, bound by the operator. `per_user`: each end user connects their own
   * (`403 K9O_CONSENT_REQUIRED` until they do).
   */
  credential_source?: "install" | "per_user";
  /**
   * present iff `shape` is an OAuth shape (the gateway checks that pairing). Names a provider in the
   * platform registry and the scopes needed; never a URL.
   */
  oauth?: { provider: string; scopes: readonly string[] };
  /** the issuer-registry key this role is for; one role, one entry. */
  issuer?: string;
  /** starts with `/`, no `..`, no query; applies to every host of the role. */
  destination_path_prefix?: string;
  /** Path patterns for an issuer whose paths start with a variable the operator binds, e.g. `["/{bucket}/"]` for `aws-s3`. Not with `destination_path_prefix`. */
  destination_path_prefixes?: string[];
  /** `issuer: "operator-endpoint"` only (custody model item 8). */
  purpose?: string;
  /**
   * `issuer: "operator-endpoint"` only: the shapes the operator may pick when binding the role, 1 to 8 distinct launch shapes with `shape`
   * among them. The binding records the one the operator chose.
   */
  shapes?: readonly string[];
  dimensions?: readonly number[];
  protocols?: readonly string[];
  suggestedModels?: readonly { id: string; version: string; widths: readonly number[]; matryoshka?: boolean }[];
  /**
   * the vendor hosts this role is for. Exact hostnames (https, default port), or `{account}.<host>` where the
   * vendor is per account. The extension cannot add a host at runtime; the operator binds one of these at install.
   */
  destination_hosts?: readonly string[];
};

/** One handler class: the name of a function the manifest declares. Nothing else is allowed in the object. */
export type HandlerCapability = { function: string };

export type CapabilitiesDeclaration = {
  emailHandler?: HandlerCapability;
  smsHandler?: HandlerCapability;
  pushHandler?: HandlerCapability;
};

export type Manifest = {
  manifest_version: typeof MANIFEST_VERSION_V2_LAUNCH;
  slug: string;
  name: string;
  /** Semver `major.minor.patch` */
  version: string;
  publisher: Publisher;
  description: string;
  permissions: readonly Permission[];
  /** Vendor credentials this extension needs. Not permissions: names only. */
  requires?: readonly CredentialRequirement[];
  surfaces: Surfaces;
  schema?: SchemaDeclaration;
  hooks?: HooksDeclaration;
  // `iframe_origin` was removed (2026-05-29). Iframes
  // load from the CDN class subdomain
  // (`<orgSlug>.cdn.k9o.io/@<projectSlug>/extensions/<slug>/...`) derived from
  // `static_files` (default `"static"`) + slug.
  /**
   * Directory name (relative to extension root) containing static assets
   * (iframe bundles + CSS + images) that the platform publishes to the CDN
   * class subdomain at install time. Default `'static'`.
   * Resolved by `resolveStaticFilesDir(manifest)`; the CDN publish pipeline reads the
   * directory contents + uploads to `<orgSlug>.cdn.k9o.io/@<projectSlug>/extensions/<slug>/...`.
   * Iframe bundles convention: `static/iframe/<surface>/index.html` +
   * bundled assets per surface.
   */
  static_files?: string;
  /** Type-(b) AI agent runtime contract. */
  llm?: LlmDeclaration;
  /** Two-tier revenue-model declaration per the launch revenue-model spec. */
  pricing?: PricingDeclaration;
  /** Per-tier feature/cap gating. */
  tier_gating?: TierGatingDeclaration;
  /**
   * Partnership-tier + Featured + Trailblazer attribution. Some fields are
   * platform-set during Warden review (`trailblazer` always; `featured`
   * elevation per editorial decision).
   */
  attribution?: AttributionDeclaration;
  /** Marketplace listing metadata for the Hub catalogue. */
  listing?: ListingDeclaration;
  /** Reveal-gate transparency declaration. */
  reveal_request?: RevealRequestDeclaration;
  /** Declared dependency surfaces; subject to dependency-CVE scan in Warden. */
  dependencies?: DependenciesDeclaration;
  /**
   * BFF endpoints exposed at gateway-mounted external mount-point
   * `/v2/projects/<id>/ext/<slug>/...`. Up to `EXTERNAL_ENDPOINTS_MAX_PER_EXTENSION` per
   * extension at v2 launch.
   */
  external_endpoints?: readonly ExternalEndpointDeclaration[];
  /** Schedules the platform runs, each calling a declared `auth: "schedule"` endpoint. Up to `SCHEDULES_MAX_PER_EXTENSION`. */
  schedules?: readonly ScheduleDeclaration[];
  /**
   * Propose-only collections: the extension may write each named collection only through the
   * `/propose` routes; an approval by a holder of `checker_role` (a project IAM role, by name) applies it.
   */
  propose_only?: readonly ProposeOnlyDeclaration[];
  /**
   * Personal-data declarations: one entry per table and per written collection, naming whose data it holds
   * and which columns carry it, or `no_personal_data`. Up to `PERSONAL_DATA_MAX_PER_EXTENSION`.
   */
  personal_data?: readonly PersonalDataDeclaration[];
  /**
   * Extensions this one needs installed and enabled, each at a version in range. At most `DEPENDS_ON_MAX_PER_EXTENSION`, never the
   * extension itself, no duplicate slug. The gateway declares and validates it; its install-time check is a later item there.
   */
  depends_on?: readonly DependsOnEntry[];
  /**
   * Ready-made workflows a `workflow-template` extension ships (provisional): each a seed for one `_sys.workflows` row, data and never code.
   * Allowed only when `attribution.function_category` is `workflow-template`. At most `WORKFLOW_TEMPLATES_MAX_PER_EXTENSION`.
   */
  workflow_templates?: readonly WorkflowTemplateEntry[];
  /**
   * Install settings: non-secret values an installer provides, each with a closed type, a bound and a required default.
   * Never a host, a URL or a secret. At most `INSTALL_CONFIG_MAX_KEYS`.
   */
  install_config?: readonly InstallConfigEntry[];
  /**
   * The channels this extension serves as a messaging provider. `send_function` names a sandbox-tier function the manifest
   * declares and `inbound_path` a declared `webhook_ingress` path. A push provider also names `platforms` and `push_service`.
   */
  messaging_provider?: MessagingProviderDeclaration;
  /**
   * An agent's tasks: each billable unit of work with its price, in the signed manifest. Only an `ai-agent` extension declares it, and
   * not together with a flat-rate or hybrid `pricing`. At most `TASKS_MAX_PER_EXTENSION`.
   */
  tasks?: readonly TaskDeclaration[];
  /**
   * Event subscriptions: the platform delivers each matching record or object event to `invokes`, a declared
   * `auth: "event"` endpoint. At most `EVENT_SUBSCRIPTIONS_MAX_PER_EXTENSION`.
   */
  event_subscriptions?: readonly EventSubscriptionEntry[];
  /**
   * The subject-erasure hook: `invokes` names a declared `auth: "erasure"` endpoint the platform calls when a subject is
   * erased. Required when any `personal_data` entry is `external`.
   */
  erasure_hook?: ErasureHookDeclaration;
  /**
   * Webhook ingress declarations. 21-value scheme registry
   * (20 first-class + `"custom"` escape) per `WEBHOOK_INGRESS_SCHEMES`.
   */
  webhook_ingress?: readonly WebhookIngressDeclaration[];
  /**
   * Identity-flow handler classes the extension serves. A class is declared by naming
   * a function the manifest itself declares in `surfaces.background_logic.functions[]`; `true` is not valid. Declaring
   * `emailHandler` makes the extension the project's email handler once it is active, so declare it only in a release
   * that can deliver.
   */
  capabilities?: CapabilitiesDeclaration;
  /**
   * Feature-flag declarations. Enables install-time validation of declared flags + Console UI
   * surfacing of the flag-config surface. Runtime read pattern unchanged
   * (`config.featureFlags.<key>`); declaration is the manifest-level commitment.
   */
  feature_flags?: readonly FeatureFlagDeclaration[];
  /**
   * Compatibility declarations (tokenset versioning + shadcn version pin).
   * Forward-compatible object grouping.
   */
  compatibility?: Compatibility;
  /**
   * Extension-owned custom CSS-variable design tokens. Keys MUST be
   * `--ext-<own-slug>-*` form (`validate.ts` regex-enforces). Console echoes these into the
   * iframe-init envelope as `customTokensDefaults` so the iframe boots with
   * declared values without an extra round-trip. Console NEVER reads
   * `--ext-*` tokens + NEVER swaps them on theme-change — extensions own
   * their own theme variants via `[data-theme="dark"]` selectors against
   * their own token names inside the iframe document.
   */
  custom_tokens?: Readonly<Record<string, string>>;
  /**
   * MCP tools declared inline.
   * Extension-owned tools authored here; first-party platform tools use the
   * same shape. Gate-API runtime wiring belongs to the platform; this field is the
   * manifest-declaration surface only. Cap: `MCP_TOOLS_MAX_PER_EXTENSION`.
   */
  mcp_tools?: readonly McpToolManifestEntry[];
};

/** One `depends_on[]` entry: another extension this one needs, at a version in range. */
export type DependsOnEntry = {
  /** The other extension's catalogue slug; never this extension's own. 2 to 63 characters. */
  slug: string;
  /** A semver range in the npm form, such as `^2.1.0`. 1 to 64 characters. */
  version_range: string;
  /** Why the extension needs it, shown to the installer. 1 to 200 characters. */
  reason: string;
};

export const DEPENDS_ON_MAX_PER_EXTENSION = 20;
export const WORKFLOW_TEMPLATES_MAX_PER_EXTENSION = 20;
/** The longest chain a template may carry: the workflow routes' own step cap. */
export const WORKFLOW_TEMPLATE_MAX_STEPS = 100;
export const WORKFLOW_TEMPLATE_KEY_PATTERN = /^[a-z][a-z0-9_]{0,62}$/;
/** What a template's trigger may be: the other two trigger types need ids of one project. */
export const WORKFLOW_TEMPLATE_TRIGGER_TYPES = ["manual", "scheduled", "webhook"] as const;
/** A template's approval step resolves by role only; a group or named users are ids of one project. */
export const WORKFLOW_TEMPLATE_APPROVER_RESOLVERS = ["role"] as const;
/** The `approval_step.config` key that declares an approver slot, `{ key, label }`, which the operator maps to a role. */
export const WORKFLOW_TEMPLATE_APPROVER_SLOT_CONFIG_KEY = "approver_slot";
export const WORKFLOW_TEMPLATE_APPROVER_SLOT_KEY_PATTERN = /^[a-z][a-z0-9_]{0,62}$/;
export const WORKFLOW_TEMPLATE_APPROVER_SLOT_LABEL_MAX = 120;
/** Keys that name a credential: anywhere in a template they are refused. */
export const WORKFLOW_TEMPLATE_CREDENTIAL_KEYS = ["credentialRef", "credential_ref", "credentialRole", "credential_role"] as const;
/** A template holds literal defaults: a string that contains this reference form is refused. */
export const WORKFLOW_TEMPLATE_SETTINGS_REFERENCE = "${settings.";
/** The most steps at the top level of a template, and how deep its branches nest. */
export const WORKFLOW_TEMPLATE_MAX_TOP_LEVEL_STEPS = 50;
export const WORKFLOW_TEMPLATE_MAX_BRANCH_DEPTH = 3;
/** An `invoke_extension` step's `config.action`: `<extension slug>:<action name>`. */
export const WORKFLOW_TEMPLATE_EXTENSION_ACTION_PATTERN = /^[a-z][a-z0-9-]*:[a-z][a-z0-9_-]*$/;
export const WORKFLOW_TRIGGER_TYPES = ["view_row_event", "form_submission", "scheduled", "manual", "webhook", "messaging_event"] as const;
export const WORKFLOW_ACTION_TYPES = [
  "write_collection",
  "read_collection",
  "invoke_function",
  "invoke_extension",
  "llm_inference",
  "send_notification",
  "http_request",
  "approval_step",
  "branch",
  "wait",
  "start_workflow",
  "send_message",
  "request_approval",
] as const;

/** One step of a workflow template: an action type and its config. */
export type WorkflowTemplateStep = {
  action_type: string;
  config?: Record<string, unknown>;
  retry?: unknown;
  condition?: unknown;
  parallel?: boolean;
};

/** One `workflow_templates[]` entry: a seed for one workflow row in the installing project. */
export type WorkflowTemplateEntry = {
  /** The template's identity across versions, `^[a-z][a-z0-9_]{0,62}$`, unique within the extension. */
  key: string;
  name: string;
  description: string;
  /** A template uses one of `WORKFLOW_TEMPLATE_TRIGGER_TYPES`; the other trigger types need ids of one project. */
  trigger_type: (typeof WORKFLOW_TRIGGER_TYPES)[number];
  trigger_config: Record<string, unknown>;
  actions: readonly WorkflowTemplateStep[];
  rbac_binding?: Record<string, unknown>;
  /** Slugs of the extensions the actions call; each must also be in `depends_on`. */
  requires_extensions?: readonly string[];
};

/** At most this many `install_config[]` entries. */
export const INSTALL_CONFIG_MAX_KEYS = 64;
/** At most this many bytes of stored values per install (key plus JSON value, UTF-8), checked on the declared maxima at publish. */
export const INSTALL_CONFIG_MAX_STORED_BYTES = 64 * 1024;
/** A setting's name, and an object field's name. */
export const INSTALL_CONFIG_KEY_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;
export const INSTALL_CONFIG_TYPES = ["boolean", "integer", "enum", "string", "list", "object", "email_address"] as const;
export type InstallConfigType = (typeof INSTALL_CONFIG_TYPES)[number];
/** A `string` setting is at most this many characters. */
export const INSTALL_CONFIG_MAX_STRING_LENGTH = 1024;
/** A `list` setting holds at most this many items. */
export const INSTALL_CONFIG_MAX_LIST_ITEMS = 100;
/** An open `list` (one with `item_pattern`) holds items of at most this many characters. */
export const INSTALL_CONFIG_MAX_OPEN_ITEM_LENGTH = 255;
/** The longest `pattern` or `item_pattern`. */
export const INSTALL_CONFIG_MAX_PATTERN_LENGTH = 512;
/**
 * Where the platform may use a setting's value. `header_value`: each item of an open list goes into a request header value, never a URL,
 * host or path. `email_from`: an `email_address` setting's only sink, the sender of an email sent through this provider.
 */
export const INSTALL_CONFIG_SINKS = ["header_value", "email_from"] as const;
/** An `email_address` setting's only sink. */
export const INSTALL_CONFIG_EMAIL_FROM_SINK = "email_from";
/** The longest address an `email_address` value may be. */
export const INSTALL_CONFIG_EMAIL_ADDRESS_MAX_LENGTH = 254;

/** One field of an `object` setting: a scalar form with no label, default, fields or rules of its own. */
export type InstallConfigObjectField = {
  type: "boolean" | "integer" | "enum" | "string";
  min?: number;
  max?: number;
  sentinels?: readonly number[];
  values?: readonly string[];
  /** `enum`: the label the installer sees for each allowed value, keyed by value; exactly the keys of `values`. Display text only. */
  value_labels?: Readonly<Record<string, string>>;
  max_length?: number;
  /** An anchored regular expression (`^...$`) every value must match. */
  pattern?: string;
};

/**
 * One `install_config[]` entry. `integer` needs `min` and `max`; `enum` needs `values`; `string` needs `max_length` and an anchored
 * `pattern`; `list` needs `max_items` and either a closed `values` set or an open `item_pattern` with `item_max_length` and `sink`; `object` needs
 * `fields`, scalar forms only, and may carry `sum_equals` rules.
 */
export type InstallConfigEntry = {
  /** `^[a-z][a-z0-9_]{0,63}$`, unique within the extension. */
  key: string;
  label: string;
  description: string;
  type: InstallConfigType;
  /** The value an install reads until an admin sets one. It must satisfy the entry's own type and bounds. */
  default: unknown;
  min?: number;
  max?: number;
  sentinels?: readonly number[];
  values?: readonly string[];
  /** `enum` and a closed `list`: the label the installer sees for each allowed value, keyed by value; exactly the keys of `values`. Display text only: never stored, audited or read by an extension. */
  value_labels?: Readonly<Record<string, string>>;
  max_items?: number;
  max_length?: number;
  pattern?: string;
  fields?: Readonly<Record<string, InstallConfigObjectField>>;
  rules?: readonly { rule: "sum_equals"; keys: readonly string[]; value: number }[];
  item_pattern?: string;
  item_max_length?: number;
  sink?: (typeof INSTALL_CONFIG_SINKS)[number];
  /** True when a change to the setting needs a fresh step-up, because it guards a control. */
  protected?: boolean;
  /** True when an admin must write a value at install: the install is refused without one, and a later write cannot clear it. The `default` does not satisfy it. */
  required?: boolean;
  /**
   * The extension's own check of this setting's value, run only when an admin presses Verify: `"<METHOD>:<path>"`, exactly a declared
   * `external_endpoints` entry with `auth: "platform"`. The platform calls it with `{ value, installId }` and nothing else; it answers
   * `{ "result": "verified" }` or `{ "result": "not_verified" }`. The value reads as verified only after a Verify that answers `verified`
   * for the value now stored.
   */
  verify?: string;
};

/** At most this many `event_subscriptions[]` entries. */
export const EVENT_SUBSCRIPTIONS_MAX_PER_EXTENSION = 8;
/** A subscription names at most this many targets. */
export const EVENT_SUBSCRIPTION_TARGETS_MAX = 25;
/** The record events a `collections` subscription may name. */
export const SUBSCRIPTION_COLLECTION_EVENTS = ["insert", "update", "delete", "upsert"] as const;
/** The object events a `buckets` subscription may name. */
export const SUBSCRIPTION_BUCKET_EVENTS = ["object.created", "object.deleted", "object.expired"] as const;
/** A system bucket's name prefix: only the platform writes one, so nothing may subscribe to it. */
export const SYSTEM_BUCKET_PREFIX = "k9o-";

/** One `event_subscriptions[]` entry. */
export type EventSubscriptionEntry = {
  /** 1 to 64 characters of `[a-z0-9-]`, unique within the extension. */
  name: string;
  source: "collections" | "buckets";
  /** `granted`: every collection in the install's `documents read` grant (or every bucket in its `files read` grant). Else 1 to 25 names, each inside the extension's own read grant. */
  targets: "granted" | readonly string[];
  /** The source's events: one to seven, no repeats. */
  events: readonly string[];
  /** A record filter for `collections`; `pathPrefix`, `contentType` and `sizeBytes` for `buckets`. */
  filter?: unknown;
  /** `"<METHOD>:<path>"`, exactly a declared `auth: "event"` endpoint's method and literal path. */
  invokes: string;
};

/** The `erasure_hook` declaration. */
export type ErasureHookDeclaration = {
  /** `"<METHOD>:<path>"`, exactly a declared `auth: "erasure"` endpoint's method and literal path. */
  invokes: string;
};

/** `messaging_provider`: the channels an extension serves as a messaging provider. */
export type MessagingProviderDeclaration = {
  channels: readonly MessagingChannel[];
  /** Required with `push`, refused otherwise. */
  platforms?: readonly ("ios" | "android")[];
  /** Required with `push`, refused otherwise. `apns` reaches ios only. */
  push_service?: "apns" | "fcm";
  /** A sandbox-tier `surfaces.background_logic.functions[]` entry. */
  send_function: string;
  /** A declared `webhook_ingress` path. */
  inbound_path?: string;
  limits?: { templates?: boolean; read_receipts?: boolean; max_recipients?: number };
};

/** At most this many `tasks[]` entries. */
export const TASKS_MAX_PER_EXTENSION = 64;
/** `tasks[].id`. */
export const TASK_ID_PATTERN = /^[a-z][a-z0-9_]{0,47}$/;
/** `tasks[].name` is at most this many code points; `unit` at most `TASK_UNIT_MAX_LENGTH`. */
export const TASK_NAME_MAX_LENGTH = 80;
export const TASK_UNIT_MAX_LENGTH = 200;
/** The currencies a task price is declared in. */
export const TASK_CURRENCIES = ["USD"] as const;

/** One agent task. The price is whole minor units of `currency` (cents for USD), never a float. A zero-rated task shows on the bill at 0 and declares `price_minor: 0`. */
export type TaskDeclaration = {
  id: string;
  name: string;
  /** One sentence defining the unit of work. */
  unit: string;
  price_minor: number;
  currency: (typeof TASK_CURRENCIES)[number];
  zero_rated: boolean;
};
