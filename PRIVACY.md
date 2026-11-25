# Privacy and network behavior

Voidpen is configured to avoid product-owned analytics and background network activity by default.

## Disabled in the product build

- Product usage telemetry, error telemetry, and crash telemetry are disabled at the product level and at the telemetry gate.
- The upstream analytics client is replaced with a no-op implementation. Its machine identifiers are not generated for analytics, and its periodic heartbeat is removed.
- The upstream automatic update checker is disabled.
- Standard application update checks and background extension update checks default to off.
- Extension recommendations default to hidden.
- No public extension marketplace is configured. The application does not contact the Microsoft marketplace or a public registry to search for extensions.

## Network activity that can still happen

This is not an offline sandbox, and the editor cannot guarantee that no code will ever make a network request.

- Installing an approved local `.vsix` package does not require a marketplace request. A private extension registry can be configured in `brand.config.json` when an organisation operates one.
- Installed extensions run with the current user's permissions. An extension can read and write files available to that user, start processes, and make network requests. Product telemetry settings cannot prevent extension-authored traffic.
- A remote AI provider receives prompts and any context sent to that provider. Do not configure cloud AI credentials for confidential projects. Use a local inference server, such as a loopback-only model endpoint, when local-only processing is required.
- Cloning the source and running the build downloads source and npm dependencies from GitHub and the npm registry. These are build-time requests, not product telemetry.

## Strictly isolated deployments

For sensitive or regulated work:

1. Install only approved VSIX packages from an offline transfer process, or configure a reviewed internal registry.
2. Do not configure remote AI providers. Use only a locally hosted model endpoint or disable AI features.
3. Apply an operating-system or network-level outbound deny/allow policy to the full application environment, including extension-host and child processes. An application preference is not a security boundary.
4. Use a dedicated, restricted OS account or isolated VM. Review every extension and external tool before it is allowed to execute.
5. For an air-gapped deployment, build and stage all dependencies and extensions before disconnecting the machine.

No software-only branding change can guarantee that third-party extensions, external tools, or user-configured services will never transmit data. Voidpen has not been independently audited or certified for military, classified, or safety-critical use.
