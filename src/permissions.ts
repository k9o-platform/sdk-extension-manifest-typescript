/**
 * Permission triple builder
 *
 * Authors construct permission grants via the `p` namespace; each call returns
 * a typed `Permission` member of the discriminated union the validator
 * accepts. Wildcard convention: pass `"*"` as the sole argument for a
 * wildcard qualifier; pass one or more slugs for an array qualifier.
 *
 *   p.documents.read("*")                        // wildcard
 *   p.documents.read("orders", "invoices")       // array
 *   p.users.read("PROJECT_MEMBER")               // role filter
 *   p.users.read()                               // wildcard (default)
 *   p.groups.read()                              // "@caller": the groups of the calling principal
 *   p.tables.create()                            // implicit "_self" at v2
 *   p.webhooks.subscribe("document.created")     // event-name list
 */

import type {
  AttributesPermission,
  AuthFlowsPermission,
  CollectionsPermission,
  ComplianceBundlePermission,
  DatabridgePermission,
  SchemaPermission,
  DocumentsPermission,
  EgressPermission,
  ExtensionsPermission,
  EgressAuthenticatedSendPermission,
  EgressMcpPermission,
  FilesPermission,
  FunctionsPermission,
  GroupsPermission,
  IdentitiesPermission,
  KiboPermission,
  AiPermission,
  TablesPermission,
  UsersPermission,
  VectorsPermission,
  ViewsPermission,
  WebhooksPermission,
} from "./manifest.ts";

function listQualifier(args: readonly string[]): readonly string[] | "*" {
  // An empty qualifier matches nothing at runtime, and the platform refuses it (`empty_qualifier`,
  //). Fail here, at authoring time, rather than emit a manifest that cannot register.
  if (args.length === 0) {
    throw new Error('empty qualifier: name the entities, or pass "*" for any (an empty list grants nothing)');
  }
  if (args.length === 1 && args[0] === "*") return "*";
  return [...args];
}

/** Egress takes exact hosts or the `@binding` sentinel only; like every list qualifier it cannot be empty. */
function listQualifierNoWildcard(args: readonly string[]): readonly string[] {
  if (args.length === 0) {
    throw new Error("empty qualifier: name the exact hosts, or pass \"@binding\" (an empty list grants nothing)");
  }
  return [...args];
}

export const p = {
  documents: {
    read: (...q: string[]): DocumentsPermission => ({
      domain: "documents",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): DocumentsPermission => ({
      domain: "documents",
      action: "write",
      qualifier: listQualifier(q),
    }),
    delete: (...q: string[]): DocumentsPermission => ({
      domain: "documents",
      action: "delete",
      qualifier: listQualifier(q),
    }),
    /** Propose writes for a person to approve; never a direct write. A `write` grant also covers proposing. */
    propose: (...q: string[]): DocumentsPermission => ({
      domain: "documents",
      action: "propose",
      qualifier: listQualifier(q),
    }),
  },
  collections: {
    read: (...q: string[]): CollectionsPermission => ({
      domain: "collections",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): CollectionsPermission => ({
      domain: "collections",
      action: "write",
      qualifier: listQualifier(q),
    }),
  },
  attributes: {
    read: (...q: string[]): AttributesPermission => ({
      domain: "attributes",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): AttributesPermission => ({
      domain: "attributes",
      action: "write",
      qualifier: listQualifier(q),
    }),
  },
  users: {
    /**
     * Qualifier is `"*"` (default — covers every project user) or a role
     * filter string (e.g., `"PROJECT_MEMBER"`).
     */
    read: (qualifier: string = "*"): UsersPermission => ({
      domain: "users",
      action: "read",
      qualifier,
    }),
  },
  groups: {
    /** The only groups grant: `"@caller"`, the groups of the principal calling the extension now. */
    read: (): GroupsPermission => ({
      domain: "groups",
      action: "read",
      qualifier: "@caller",
    }),
  },
  files: {
    read: (...q: string[]): FilesPermission => ({
      domain: "files",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): FilesPermission => ({
      domain: "files",
      action: "write",
      qualifier: listQualifier(q),
    }),
    delete: (...q: string[]): FilesPermission => ({
      domain: "files",
      action: "delete",
      qualifier: listQualifier(q),
    }),
  },
  webhooks: {
    /** Qualifier is a non-empty event-name array */
    subscribe: (...events: string[]): WebhooksPermission => ({
      domain: "webhooks",
      action: "subscribe",
      qualifier: [...events],
    }),
  },
  extensions: {
    /** Call other extensions: the exact slugs of the callees (never `"*"`, never this extension's own slug). */
    invoke: (...slugs: string[]): ExtensionsPermission => {
      if (slugs.length === 0) {
        throw new Error("empty qualifier: name the extensions to call (an empty list grants nothing)");
      }
      if (slugs.includes("*")) {
        throw new Error('the extensions domain names exact slugs; "*" is not accepted');
      }
      return { domain: "extensions", action: "invoke", qualifier: [...slugs] };
    },
  },
  functions: {
    invoke: (...q: string[]): FunctionsPermission => ({
      domain: "functions",
      action: "invoke",
      qualifier: listQualifier(q),
    }),
  },
  tables: {
    /** Implicit `_self` at v2 */
    create: (): TablesPermission => ({
      domain: "tables",
      action: "create",
      qualifier: "_self",
    }),
    /** Implicit `_self` at v2 */
    schema: (): TablesPermission => ({
      domain: "tables",
      action: "schema",
      qualifier: "_self",
    }),
    /** Read the extension's own tables (`k9o.tables.query`; the gateway's (tables, read, "_self")). */
    read: (): TablesPermission => ({
      domain: "tables",
      action: "read",
      qualifier: "_self",
    }),
    /** Write the extension's own tables (`k9o.tables.upsert|insert|update|delete`; (tables, write, "_self")). */
    write: (): TablesPermission => ({
      domain: "tables",
      action: "write",
      qualifier: "_self",
    }),
  },
  views: {
    /**
     * View entity read. Required for view-config
     * persistence in iframe-hosted view extensions (Pathmaker authoring path).
     */
    read: (...q: string[]): ViewsPermission => ({
      domain: "views",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): ViewsPermission => ({
      domain: "views",
      action: "write",
      qualifier: listQualifier(q),
    }),
  },
  identities: {
    /**
     * Identity-record permission.
     * Qualifier is identity-domain slug list (e.g. `"customer-tenant"`,
     * `"partner-org"`) or `"*"` for any.
     */
    read: (...q: string[]): IdentitiesPermission => ({
      domain: "identities",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): IdentitiesPermission => ({
      domain: "identities",
      action: "write",
      qualifier: listQualifier(q),
    }),
    delete: (...q: string[]): IdentitiesPermission => ({
      domain: "identities",
      action: "delete",
      qualifier: listQualifier(q),
    }),
  },
  authFlows: {
    /**
     * Auth-flow config permission.
     * Qualifier is flow-type slug list (`"sign_in"` / `"sign_up"` /
     * `"passkey"` / `"social"` / `"mfa_enforcement"` / `"ldap_bridge"`)
     *-, or `"*"` for any.
     */
    read: (...q: string[]): AuthFlowsPermission => ({
      domain: "auth_flows",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): AuthFlowsPermission => ({
      domain: "auth_flows",
      action: "write",
      qualifier: listQualifier(q),
    }),
  },
  vectors: {
    /**
     * Vector-store permission. Required for extensions that read or write
     * project vector collections (for example a context-retrieval extension
     * writing embeddings). Qualifier is a vector-collection
     * slug list or `"*"` for all collections.
     */
    read: (...q: string[]): VectorsPermission => ({
      domain: "vectors",
      action: "read",
      qualifier: listQualifier(q),
    }),
    write: (...q: string[]): VectorsPermission => ({
      domain: "vectors",
      action: "write",
      qualifier: listQualifier(q),
    }),
  },
  complianceBundle: {
    /**
     * Transparency-only declaration — grants no
     * authority by itself. See `ComplianceBundlePermission` for the actual
     * authorization mechanism (the delegated operator token).
     */
    export: (): ComplianceBundlePermission => ({
      domain: "compliance_bundle",
      action: "export",
      qualifier: "*",
    }),
  },
  databridge: {
    /**
     * A Data Bridge's inbound write into Pulse Analytics dataset(s). Slugs list the datasets;
     * `"*"` is every dataset. The grant alone authorizes nothing: an operator binding is also required.
     */
    writeAnalytics: (...datasetSlugs: string[]): DatabridgePermission => ({
      domain: "databridge",
      action: "write_analytics",
      qualifier: listQualifier(datasetSlugs),
    }),
    /** A Data Bridge's outbound extraction from Pulse Analytics dataset(s); same qualifier rules as `writeAnalytics`. */
    readAnalytics: (...datasetSlugs: string[]): DatabridgePermission => ({
      domain: "databridge",
      action: "read_analytics",
      qualifier: listQualifier(datasetSlugs),
    }),
    /** An OLTP Data Bridge's ingest from its vendor into collection(s). Slugs list the collections; `"*"` is every collection. The operator binding names the one collection. */
    ingestCollection: (...collectionSlugs: string[]): DatabridgePermission => ({
      domain: "databridge",
      action: "ingest_collection",
      qualifier: listQualifier(collectionSlugs),
    }),
    /** An OLTP Data Bridge's extraction from collection(s) to its vendor; same qualifier rules as `ingestCollection`. */
    extractCollection: (...collectionSlugs: string[]): DatabridgePermission => ({
      domain: "databridge",
      action: "extract_collection",
      qualifier: listQualifier(collectionSlugs),
    }),
  },
  schema: {
    /** Read the names of the project's protected columns (collection, column, store, searchable). Names only, never values. */
    readProtectedColumns: (): SchemaPermission => ({
      domain: "schema",
      action: "read",
      qualifier: ["protected_columns"],
    }),
  },
  egress: {
    /**
     * Outbound network access. Pass exact hosts (`"api.example.com"`, `"host:8443"`), or the single sentinel
     * `"@binding"` when the concrete hosts are chosen by the operator's binding. Wildcards of any form
     * (`"*"`, `"*.example.com"`) are refused by manifest validation. The grant alone
     * authorizes nothing: an operator binding to an exact host is also required.
     */
    fetch: (...hosts: string[]): EgressPermission => ({
      domain: "egress",
      action: "fetch",
      qualifier: hosts.length === 1 && hosts[0] === "@binding" ? "@binding" : listQualifierNoWildcard(hosts),
    }),
    /**
     * Have the platform sign and send a request with one of this extension's own declared credential roles
     * (`"openai"`, `"aws-s3"`). Pass role names, or no argument for every role. The extension never sees the secret.
     */
    authenticatedSend: (...roles: string[]): EgressAuthenticatedSendPermission => ({
      domain: "egress",
      action: "authenticated_send",
      qualifier: roles.length === 0 ? "*" : roles,
    }),
    /**
     * Call tools on operator-registered outbound MCP servers, named exactly (`"github-mcp"`). At least one name; there is
     * no wildcard. The server's own `allowedCallers` still applies; the extension names no URL.
     */
    mcp: (first: string, ...rest: string[]): EgressMcpPermission => {
      const servers = [first, ...rest];
      for (const s of servers) {
        if (typeof s !== "string" || !/^[a-z0-9-]{1,64}$/.test(s)) {
          throw new Error(`"${String(s)}" is not an MCP server name (lowercase letters, digits and hyphens, up to 64; no wildcard)`);
        }
      }
      return { domain: "egress", action: "mcp", qualifier: servers };
    },
  },
  kibo: {
    /** Encrypt data under the project's key. The extension never sees a key. */
    encrypt: (): KiboPermission => ({ domain: "kibo", action: "encrypt", qualifier: "*" }),
    /** Decrypt this extension's own ciphertext. Also requires the extension to be enabled with this grant. */
    decrypt: (): KiboPermission => ({ domain: "kibo", action: "decrypt", qualifier: "*" }),
  },
  ai: {
    /** Embed text with the platform's embedding model (`k9o.ai.embed`). No key, no provider. */
    embed: (): AiPermission => ({ domain: "ai", action: "embed", qualifier: "*" }),
    /** Generate text from a prompt (`k9o.ai.generate`). No key, no provider. */
    generate: (): AiPermission => ({ domain: "ai", action: "generate", qualifier: "*" }),
  },
} as const;
