# Security posture

## Defaults in this build

- Application telemetry, crash reporting, and product-owned analytics are disabled.
- The editor's product update path and automatic update checks are disabled.
- Extension auto-updates are disabled by default; approved updates should be installed from a separately reviewed source.
- No public extension marketplace is configured. Extensions can be installed from reviewed local VSIX packages or an organisation-managed registry.
- Existing extension-host, language-server, debugger, terminal, and editor execution behavior is retained for compatibility.

## Extension and workspace safety

Workspace Trust should remain enabled. Do not run untrusted workspace tasks, debug configurations, terminals, build scripts, language servers, or extensions on sensitive data. Extensions execute code with the permissions of the user running the editor; they are not sandboxed by the telemetry or privacy settings.

For high-assurance environments, maintain an internal extension allowlist and mirror, verify package hashes and publisher identity, scan VSIX archives, and restrict extension installation to approved packages.

## Build and release controls

The repository pins the upstream source commit as a submodule. Build on a clean, patched Windows build host with the pinned Node.js version and locked npm dependencies. Before distribution, add an SBOM, verify the dependency/license inventory, scan the installer, sign the executable with your organisation's code-signing certificate, and verify the signature on the target device.

## Reporting

Do not publish exploit details, credentials, private keys, customer data, or classified material in public issues. Use GitHub's private vulnerability reporting from the repository Security tab when available, or contact the repository maintainers through a verified private channel.

## Assurance limitation

Telemetry is disabled in the product build, but that is not equivalent to a network sandbox or a formal security certification. No claim is made that this editor is currently certified for military, classified, or safety-critical workloads. Those deployments require independent code review, threat modelling, extension governance, endpoint controls, and operational approval.
