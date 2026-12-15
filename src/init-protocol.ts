/**
 * Shared init-protocol contracts for collection-scoped extensions.
 *
 * Pathfinder extensions that operate on collection data (Lookout, Tarn,
 * Cairn) need the host to supply the bound `collectionId` in the init
 * payload — without it, the extension can't route mutations to the correct
 * collection. The Lookout iframe surfaced this gap when it was falling back
 * to `projectContext.collections[0]`, which is incorrect for multi-collection
 * projects.
 *
 * The fix is a shared type the host (the Console) populates and the per-
 * pathfinder init handler consumes. Standardising it here at the @k9o/extension-manifest
 * layer keeps the contract uniform across all collection-scoped extensions
 * + gives the Console one shape to assemble.
 *
 * **Per-pathfinder protocols** declare their own `<slug>:init` message types
 * (e.g., `lookout:init`, `tarn:init`) — those carry the pathfinder-specific
 * envelope. The `collection` field SHOULD be of type `CollectionContext` for
 * collection-scoped extensions; the field SHOULD be required (not optional)
 * in the per-pathfinder InitPayload type.
 *
 * Example consumer (in `extensions/k9o-lookout/src/sdk/protocol.ts`):
 *
 *     import type { CollectionContext } from "@k9o/extension-manifest";
 *
 *     export type InitPayload = {
 *       viewId: string;
 *       viewType: LookoutViewType;
 *       mode: "viewing" | "authoring";
 *       projectContext: ProjectContext;
 *       displayConfig: LookoutDisplayConfig;
 *       jwtIdentityContext: JwtIdentityContext;
 *       collection: CollectionContext;   // F5: required, was optional collectionId
 *     };
 */

/**
 * Bound collection context supplied by the host on extension init.
 *
 * `id` is the canonical Stripe-style ID (e.g. `coll_abc123…`).
 * `slug` is the collection's human-readable identifier conventions
 * — useful for UI labelling + audit-trail entries; not load-bearing for
 * mutation routing (`id` is). Both populated by the host so the extension
 * doesn't need to round-trip for a name lookup.
 */
export type CollectionContext = {
  id: string;
  slug: string;
};

/**
 * Runtime validator for `CollectionContext` payloads received from the host.
 * Use inside per-pathfinder init handlers to fail fast if the host neglects
 * to populate the field correctly.
 */
export function validateCollectionContext(
  input: unknown,
): { ok: true; value: CollectionContext } | { ok: false; error: string } {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "collection context must be an object" };
  }
  const { id, slug } = input as Record<string, unknown>;
  if (typeof id !== "string" || id.length === 0) {
    return {
      ok: false,
      error: "collection.id must be a non-empty string (e.g. coll_…)",
    };
  }
  if (typeof slug !== "string" || slug.length === 0) {
    return {
      ok: false,
      error: "collection.slug must be a non-empty string",
    };
  }
  return { ok: true, value: { id, slug } };
}
