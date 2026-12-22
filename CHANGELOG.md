# @k9o/extension-manifest — Changelog

## 2.0.3

- No change; released with `@k9o/extension-cli`.

## 2.0.2

- No change; released with `@k9o/extension-validator` and `@k9o/extension-cli`.

## 2.0.1

- `createHostTheme` reads `theme_intent`, `prefers_reduced_motion`, `tokenset_version` and `last_propose_rejection`, as a snake_case Console sends them. 2.0.0 ignored every theme update from such a Console. Your callbacks still receive the camelCase names.

## 2.0.0

### Breaking

- The iframe bridge sends and reads `request_id`, not `requestId`, on the message envelope; a reply carrying `requestId` answers nothing. Your code still writes `requestId`. Use this version only against a Console that speaks snake_case: move your iframe when the Console moves.

### Added

- `attribution.class` ("Trailblazer", "Anchor" or "Circuit", case-sensitive) and `personal_data[].subject_identifier` ("email" or "phone_e164"), both optional.
- `PathmakerActionStep.output` is optional.
- `propose_only[].when: "governance_mode"` (builder: `when`): a collection is propose-only only while the project is in governance mode.

### Changed

The signer now refuses what the gateway refuses at publish, so some manifests that signed before need a change:

- The manifest is checked against the gateway's schema (types, lengths, patterns, required and closed keys; `null` is not "absent"). Among its effects: `capabilities`, function tier `gateway` and the `salesforce-cometd` webhook scheme are refused; a `listing` needs a `tagline`; `surfaces.console`, `runtime_api` and `background_logic` are all present, `null` when unused.
- `groups` `read` takes the qualifier `@caller` only, and `p.groups.read()` returns it. `identities` takes `*` only.
- `surfaces.console.iframe_path` begins `iframe/`. `name`, `description`, `publisher.name`, command and tool summaries and qualifiers refuse control, bidirectional and zero-width characters.
- `requires[]`: an OAuth shape needs `oauth` with a registered provider and allowed scopes, and no other shape takes it; a host shared between tenants needs a path prefix; `aws-s3` needs `destination_path_prefixes` starting with `{bucket}` (the new key, now accepted).
- `personal_data` has an entry for every table in `schema.tables` and every collection the extension writes, and none for anything else. At signing, it is also checked against the tables and columns the bundle's migrations create (`personal_data_mismatch`).
- Sandbox capabilities, attestation URNs, cron fields, pathmaker routes and ids, `workflow_only` and `service_tokens` follow the gateway's rules.
- The remaining camelCase manifest keys are snake_case: `webhook_ingress` and its `signature_scheme`, `signature_header`, `signature_prefix`, `timestamp_header`, `signing_secret_ref` and `replay_protection_window_secs`; `mcp_tools[]` `governed_op_class`, `required_grants`, `requires_attestation`, `advisory_classification` and `idempotency.key_field`; `surfaces.pathmaker.actions[].config_schema`; `listing` `app_icon_url`, `banner_url`, `preview_urls` and `video_url`; and, inside `workflow_templates[]`, `approver_resolver`, `approver_slot`, `resolver_config`, `timeout_seconds_before_auto_fail`, `max_attempts`, `backoff_strategy`, `schedule_expression`, `catchup_policy`, `signature_scheme` and `workflow_name`. The `webhookIngress` builder key is unchanged and emits `webhook_ingress`; the entries it takes, and `listing`, use the new names. MCP `inputSchema` keeps its name.
- The validator refuses every old spelling where the platform defines the key, alone or beside the new one (`retired_manifest_key`; the top-level `webhookIngress` as an unknown key). Field names, JSON schema properties, MCP `inputSchema`, payloads and default values may use these names.
- The validator refuses a `surfaces.pathmaker` action that declares a `config_schema` field name twice (`pathmaker_field_duplicate`), as the gateway does.
- `surfaces.console.iframe_origin` is not a manifest key: the manifest check refuses it, and `k9o extension init` no longer writes it.
- A route parameter name in `external_endpoints[].path` is snake_case (`:[a-z][a-z0-9_]*`, for example `:form_id`). A camelCase name is refused by name.
- A pathmaker config field takes `name`, `type`, `required`, `bindable`, `default` and `summary`; the field types add `number[]`. `summary`, here and on `listing`, is plain text of 1 to 280 characters with no `<`, `>` or control characters.
- `operator-endpoint` `dimensions`, `protocols` and `suggestedModels`, and `feature_flags[].v2xForwardBound`, are refused: the gateway's schema has no such keys.

### Removed

- `runtime_api.prefix`: the runtime API mount is fixed, `RuntimeApiSurface` no longer has the key, and the validator refuses a manifest that declares it (`runtime_api_prefix_removed`). Omit it.

### Added

- The `ingest_collection` and `extract_collection` actions of the `databridge` permission, with the `p.databridge.ingestCollection(...)` and `p.databridge.extractCollection(...)` builders, and the `collection_ingest` and `collection_extract` surfaces of an OLTP data bridge: `target` is `install-bound`, `source_vendor` or `sink_vendor` is one of `postgres`, `mssql`, `mysql`, `oracle`, `mongodb`, `redis`, and an optional `vendor_types` maps each vendor type name to the collection field types it may map onto (the 19 Postgres base types and their `[]` forms). Exported as `CollectionIngestSurface`, `CollectionExtractSurface`, `CollectionBridgeVendor`, `CollectionFieldType`, `VendorTypes`, `COLLECTION_BRIDGE_VENDORS` and `COLLECTION_FIELD_BASE_TYPES`. The pair is valid only on a `data-bridge` extension and never beside the analytics pair.
- `value_labels` on `install_config[]` entries and on the fields of an `object` setting: the label an installer sees for each allowed value of an `enum` or a closed `list`, keyed by value.
- The `send_message` and `request_approval` workflow action types, and the `messaging_event` workflow trigger type.

### Fixed

- The webhook scheme comments no longer describe `custom` as prohibited on a plan; no scheme is plan-gated.

## 1.7.0

### Added

- The `audit` permission takes `write` with the qualifier `_self`: an extension writes audit events under its own name.
- The `messaging` permission: `send`, qualified by the channels the extension may send on (`chat`, `sms`, `whatsapp`, `email`, `voice`, `push`), and `request_approval`.
- `messaging_provider`, with the `messagingProvider` builder key: the channels an extension serves as a messaging provider, the function that sends, an optional inbound webhook path, and, for `push`, the platforms and push service.

## 1.6.0

### Changed

- `runtime_api.prefix` is optional, and `defineManifest` no longer emits it.
- `allowed_callers` is required on an `extension` endpoint.

### Added

- `personal_data[]`, with its builder key: the personal data an extension stores, including the extension's own `_ext_<slug>.<name>` collections and `reviewed_columns`.
- `schema.user_tables[]` in the manifest types.
- `install_config[]`, `event_subscriptions[]` and `erasure_hook`, with their builder keys. `install_config` has the `email_address` type with the `email_from` sink, a `required` flag, and `verify`, which names a declared `platform` endpoint.
- `depends_on[]` and `workflow_templates[]`, with the `dependsOn` and `workflowTemplates` builder keys; the `wait` and `start_workflow` workflow action types.
- Endpoint auth `extension`, which takes `allowed_callers`, and the `extensions` `invoke` permission; endpoint auth `platform`, for requests the platform makes for a named purpose.
- `requires[].shapes` for operator-endpoint roles.

## 1.5.0

### Changed

- The package is renamed from `@k9o/plugin-sdk` to `@k9o/extension-manifest`, so its name says its job: describing an extension in a manifest. The runtime package for writing an extension is `@k9o/extension-runtime`.
- Versions start again at 1.5.0 under the new name.
- README rewritten to describe what the package contains.
