# Privacy Policy

## Overview

V-Pen disables product-owned analytics and telemetry in its default build. It does not operate a cloud relay for AI prompts. AI requests are sent by the desktop application to the provider and endpoint selected by the user.

This policy describes the V-Pen product build. It does not replace the privacy policies or contractual terms of a model provider, extension publisher, MCP service, operating-system vendor, or network operator.

## Information V-Pen does not collect by default

- Product usage analytics and product telemetry.
- Product error telemetry and crash-report telemetry.
- Product-owned background update-check telemetry.
- Automatic AI model discovery at startup.

The product analytics service is a no-op in the default build, and the telemetry gate returns the disabled telemetry level. Product-owned update checks are disabled. Extension background update checks and auto-update default to off.

## Information stored on the device

Provider configuration, model selections, feature settings, and related AI preferences are stored in the local application profile. Provider settings, including API credentials, are encrypted through the operating-system credential storage service.

On Windows, this uses DPAPI-backed secure storage. On macOS, it uses Keychain. On Linux, the build requires a supported GNOME Keyring/libsecret or KWallet backend and rejects basic/plain-text credential storage.

Local project files, editor state, terminal history, extension data, MCP configuration, logs, and caches may also be written to local storage during normal editor operation. These files remain subject to the permissions and encryption policy of the host operating system and logged-in user context.

Encryption at rest does not protect data from malware, a compromised operating-system user context, privileged administrators, or a process already running with the user's permissions. Use operating-system login/session protection and endpoint controls.

## When information leaves the device

### Cloud AI providers

When a cloud provider is selected, V-Pen sends the prompt and context required for the selected operation to that provider. Context can include selected text, open-file content, search results, code snippets, tool outputs, and other project information used by the agent.

The provider processes that information under its own terms, retention settings, and privacy policy. V-Pen cannot control whether a provider stores, reviews, or uses submitted content. Do not send confidential code to a hosted provider unless your organisation has approved that provider and its contract.

### Local and self-hosted models

A model hosted on the same workstation can keep inference traffic on the device when V-Pen connects only to a loopback endpoint such as 127.0.0.1 or ::1. A model hosted on another computer, a LAN server, a proxy, or a remote endpoint receives data over that network and is not local-only.

### Extension registry and installed extensions

Extension search, metadata retrieval, and package installation use the Open VSX registry. These actions require network access and disclose the requests needed to search for and download the selected extension.

Installed extensions run with the current user's permissions. They may read or modify accessible files, start subprocesses, collect information, and make network requests. Product telemetry settings do not control extension-authored traffic. V-Pen does not certify every extension published in the registry.

The built-in Material Icon Theme is packaged with local SVG assets and its default file/folder icon rendering does not require a registry lookup or external icon download. Its activation/configuration code uses the editor configuration and local packaged assets.

### MCP servers and external tools

MCP servers are configured integrations. V-Pen starts or connects to configured servers and passes tool requests and results between the agent and those servers. An MCP server may execute local commands, access files available to the user, contact remote systems, or send data to services of its own.

Review each server and its configuration before enabling it. Tool results may also be included in subsequent AI-provider requests.

### Network and build infrastructure

Operating-system update services, DNS, proxies, endpoint protection, extension services, model endpoints, and package registries may generate their own network traffic. These are outside the application telemetry controls.

## User and administrator choices

- Configure a local inference server when source code must remain on the workstation.
- Do not configure cloud credentials for projects that prohibit external processing.
- Install extensions and MCP servers only from approved sources.
- Use the Windows application firewall scripts described in SECURITY.md when application-path egress blocking is required.
- Use host firewall or managed endpoint policy on Linux and macOS.
- For strict offline operation, use an air-gapped machine or a validated VM/container policy that also controls child processes.

The machine-wide strict-offline firewall option blocks outbound network traffic for all applications on the Windows computer. It also blocks Open VSX, cloud AI, updates, browsers, and other internet-connected software.

## Retention and deletion

V-Pen does not receive or retain AI prompts through a product telemetry backend in the default build. Local settings and project data remain on the device until removed by the user or the operating system. Providers, extensions, MCP servers, and external tools apply their own retention and deletion rules to data they receive.

## Policy scope and updates

This policy applies to the V-Pen product build and its default configuration. It cannot guarantee the behavior of third-party components, installed extensions, configured providers, or external processes. Any future change to telemetry, analytics, update services, or default network behavior should be reflected here before release.
