# @k9o/extension-manifest

Official manifest and permission toolkit for [Kilimanjaro](#62-about-kilimanjaro) extensions.

An extension declares what it is and what it may do in a manifest. This package gives you the typed manifest builder and the permission grants, and the platform validates the same shapes when you register the extension.

## Contents

**A. Get started**

1. [Links](#1-links)
2. [Install](#2-install)
3. [Choose the right package](#3-choose-the-right-package)
4. [Quick start](#4-quick-start)

**B. Use the manifest builder**

5. [Permissions](#5-permissions)

**C. Reference**

6. [Appendix](#6-appendix)
   - 6.1 [Requirements](#61-requirements)
   - 6.2 [About Kilimanjaro](#62-about-kilimanjaro)
7. [License](#7-license)

## A. Get started

### 1. Links

- Website: <https://kilimanjaro.dev>
- Documentation / Developer Hub: <https://docs.kilimanjaro.dev>
- API: <https://api.k9o.io>
- Console: <https://console.k9o.io>
- Open source
  - Platform: <https://github.com/k9o-platform>
  - Community: <https://github.com/k9o-community>

### 2. Install

```bash
npm install @k9o/extension-manifest
```

```bash
bun add @k9o/extension-manifest
```

```bash
pnpm add @k9o/extension-manifest
```

The package ships TypeScript source and needs Bun 1.1 or later to run. It is a development dependency of an extension.

### 3. Choose the right package

| Package | Use it when you are… | Registry | Source |
| --- | --- | --- | --- |
| `@k9o/core` | Building a backend service that uses the platform's data, compute, governance and control features. | [npm](https://www.npmjs.com/package/@k9o/core) | [sdk-typescript](https://github.com/k9o-platform/sdk-typescript) |
| `@k9o/gate` | Implementing sign-up, sign-in, sessions, federation and end-user identity, or verifying a Gate token. | [npm](https://www.npmjs.com/package/@k9o/gate) | [sdk-gate-typescript](https://github.com/k9o-platform/sdk-gate-typescript) |
| `@k9o/extension-client` | Calling an extension installed in your project, by its slug, through typed bindings. To write an extension, use the extension runtime package instead. | [npm](https://www.npmjs.com/package/@k9o/extension-client) | [sdk-extension-client-typescript](https://github.com/k9o-platform/sdk-extension-client-typescript) |
| `@k9o/extension-runtime` | Writing an extension: reading and writing data, generating text and embeddings, and calling the platform services the extension's manifest grants. | [npm](https://www.npmjs.com/package/@k9o/extension-runtime) | [sdk-extension-runtime-typescript](https://github.com/k9o-platform/sdk-extension-runtime-typescript) |
| `@k9o/extension-manifest` | Declaring an extension's manifest: its permissions, surfaces and endpoints, checked the way the platform checks them at registration. | [npm](https://www.npmjs.com/package/@k9o/extension-manifest) | [sdk-extension-manifest-typescript](https://github.com/k9o-platform/sdk-extension-manifest-typescript) |
| `@k9o/kibo` | Keeping secrets in the vault, or encrypting and decrypting with a key you hold. | [npm](https://www.npmjs.com/package/@k9o/kibo) | [sdk-kibo-typescript](https://github.com/k9o-platform/sdk-kibo-typescript) |
| `@k9o/barbican` | Checking model input and redacting model output on your own machine, with no account. | [npm](https://www.npmjs.com/package/@k9o/barbican) | [sdk-barbican-typescript](https://github.com/k9o-platform/sdk-barbican-typescript) |
| `@k9o/cli` | Operating projects from a terminal or CI: migrations, functions, sign-in providers and secrets. | [npm](https://www.npmjs.com/package/@k9o/cli) | [k9o-cli](https://github.com/k9o-platform/k9o-cli) |

### 4. Quick start

```ts
import { defineManifest, p } from "@k9o/extension-manifest";

const manifest = defineManifest({
  slug: "order-summaries",
  name: "Order summaries",
  version: "1.0.0",
  description: "Summarises new orders.",
  publisher: { name: "Your Company", url: "https://example.com" },
  permissions: [p.ai.generate()],
  surfaces: {},
});

console.log(`Output: ${manifest.slug} asks for ${manifest.permissions.length} permission`);
```

```text
Output: order-summaries asks for 1 permission
```

## B. Use the manifest builder

### 5. Permissions

Build grants with `p`. Each grant is a `{ domain, action, qualifier }` triple, and the manifest is rejected at registration if a grant is not one the platform offers.

```ts
import { p } from "@k9o/extension-manifest";

console.log(`Output: ${JSON.stringify(p.ai.embed())}`);
console.log(`Output: ${JSON.stringify(p.ai.generate())}`);
```

```text
Output: {"domain":"ai","action":"embed","qualifier":"*"}
Output: {"domain":"ai","action":"generate","qualifier":"*"}
```

To call the platform from your extension's code, use [`@k9o/extension-runtime`](https://www.npmjs.com/package/@k9o/extension-runtime).

## C. Reference

### 6. Appendix

#### 6.1 Requirements

| Requirement | Version |
| --- | --- |
| Bun | 1.1 or newer |

#### 6.2 About Kilimanjaro

Kilimanjaro is a modular developer platform for building secure enterprise applications. You define AI agents, functions and data pipelines
on the platform. The SDKs let you deploy and invoke them, read and write your data, publish to and subscribe to streams, sign users in, and
encrypt with keys you hold.

It provides four building blocks:

- **Keep**: AI security and governance. Guardrails and policy for the agents you run.
- **Pulse**: data intelligence and real-time stream processing. Streams, analytics and live feeds.
- **Gate**: customer identity and access management. Sign-in and sessions, and automatic data scoping so a signed-in user reaches only their own data.
- **Kibo**: cryptographic keys and secrets management. Client-side encryption with keys you hold, and a secrets vault.

### 7. License

Apache-2.0 © Formelo Inc. See `LICENSE` and `NOTICE`.
