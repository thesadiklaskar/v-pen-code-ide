# Security posture

## Product defaults

- Product telemetry, error telemetry, crash/error reporting, and product-owned analytics are disabled.
- Product-owned update checks are disabled.
- Extension background update checks and auto-updates default to off.
- The extension registry is Open VSX. Extension installation is still code execution and must be governed by trust/allowlist policy.
- Agentic AI providers, model setup, MCP tools, terminal, debugger, extension host, and language services remain available.

## Workspace and extension safety

Workspace Trust should remain enabled. Do not run untrusted workspace tasks, debug configurations, terminal commands, build scripts, language servers, MCP servers, or extensions on sensitive data.

Extensions and MCP servers execute with the permissions of the user running V-Pen; they are not sandboxed by telemetry settings. Review publishers, package hashes, source, permissions, and network behavior. Maintain an approved extension allowlist for organisational use.

## Confidential and offline workloads

For confidential source code, prefer a local inference server bound to loopback and disable unnecessary remote MCP/extension integrations. Cloud AI providers receive the prompt and code/context intentionally sent to them.

For strict no-outbound operation, use OS-level outbound-deny rules or an air-gapped workstation. The included Windows firewall script blocks outbound traffic machine-wide; this also prevents Marketplace access, cloud AI, updates, Git, and other internet access. Linux/macOS require their own firewall/network configuration.

## Build and release controls

The repository pins the upstream editor source as a submodule. Build on a clean, patched build host with pinned Node.js and locked npm dependencies. Before organisational distribution, generate an SBOM, verify dependencies and licenses, scan the installer, sign it with your organisation's code-signing certificate, and verify the signature on the target device.

## Assurance limitation

V-Pen is a branded modification of an open-source editor, not an independently security-audited product. No claim is made that it is certified for military, classified, or safety-critical workloads. Such deployments require independent code review, threat modelling, extension governance, endpoint controls, operational approval, and formal validation.
