# Privacy and network behavior

V-Pen disables product-owned telemetry and background update activity by default. This does not make the editor an offline sandbox.

## Disabled by default

- Product usage telemetry, error telemetry, and crash/error reporting are disabled in the product configuration and telemetry gate.
- The product analytics client is replaced with a no-op implementation.
- Product-owned automatic update checks are disabled.
- Background extension update checks and auto-update default to off.
- AI model auto-discovery at startup defaults to off; users can still configure and use providers manually.

## Marketplace and AI network requests

- Extension search and installation use the Open VSX registry at https://open-vsx.org. Search and downloads require network access.
- The upstream agentic AI workflow and provider choices remain available. When a cloud provider is selected, prompts and whatever source-code/context the editor sends to that provider leave the device and are processed under that provider's terms.
- Local inference servers such as Ollama, LM Studio, or vLLM can keep inference local when they are hosted on the same machine and configured to listen only on loopback. A remote or LAN endpoint sends data over the network.
- MCP servers and tools remain available for compatibility with the agentic workflow. An MCP server can run local programs, read files available to the user, and make its own network requests.
- Installed extensions run with the current user's permissions. They can read and write accessible files, start processes, and make network requests. Disabling product telemetry does not control extension-authored traffic.
- Cloning and building V-Pen downloads source code and dependencies from GitHub and package registries.

## Strict offline use

For code that must not leave the workstation:

1. Use a local model hosted on the same computer, or disable AI assistance.
2. Install only reviewed, hash-verified VSIX packages from an offline transfer process before disconnecting.
3. Review and disable extensions and MCP tools that do not need to run.
4. Run scripts/enable-strict-offline-mode.ps1 as Administrator to add a Windows Firewall rule that blocks all outbound network traffic from every application on that Windows machine. This also disables Open VSX, cloud AI, Git, browsers, and all other network applications.
5. To remove only the rule created by V-Pen, run scripts/disable-strict-offline-mode.ps1 as Administrator.

The firewall scripts are Windows-specific. Linux and macOS deployments need equivalent host firewall/network policy. For stronger isolation use an offline machine or a properly configured air-gapped VM/container and validate that extensions, subprocesses, language servers, debuggers, and tools cannot reach the network.

No application preference can guarantee that third-party extensions, MCP servers, terminal programs, or user-configured tools will never transmit data. V-Pen has not been independently security-audited or certified for military, classified, or safety-critical use.
