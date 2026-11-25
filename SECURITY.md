# Security

## Security posture

V-Pen is a configurable development tool, not a certified security boundary. It can support controlled development environments when deployed with approved models, extensions, tools, operating-system controls, and network policy.

**V-Pen has not been independently security-audited or certified for military, classified, safety-critical, or regulated operational use. Do not treat this document as an accreditation or certification.**

## Controls implemented in the product build

- Product usage telemetry, error telemetry, crash reporting, and product-owned analytics are disabled.
- Product-owned update checks are disabled. Extension auto-update and background extension update checks default to off.
- Automatic AI model discovery at startup defaults to off.
- Workspace Trust remains enabled. Its enablement check fails closed: missing or non-boolean setting values are treated as enabled.
- A regression test covers malformed grouped Workspace Trust settings.
- Agentic AI providers, MCP support, and built-in tools remain available. File-edit, terminal, and MCP auto-approval are off by default. AI-generated changes are not auto-accepted by default.
- Provider settings and API credentials are encrypted through the platform credential-storage service.
- Material Icon Theme is bundled as a built-in MIT-licensed extension with local SVG assets and is the default file/folder icon theme; rendering those icons does not require a marketplace request.

### Workspace Trust security fix

**Runtime support release blocker:** the packaged baseline uses Electron 34.3.2 (Chromium 132 and Node.js 20.18.3). Electron 34 reached end of support on 23 June 2025. Node.js 20 reached end of life on 30 April 2026. These runtimes no longer receive normal upstream security fixes. The Windows build toolchain also uses Node.js 20.18.2. Until the Electron/Node runtime, Chromium, native modules, and pinned editor dependencies are migrated to supported releases and regression-tested, V-Pen must be treated as an evaluation build—not a production-ready secure or military product.

The pinned editor baseline predates the fix for CVE-2026-121663 (GHSA-x5cm-xmvw-73rv), a high-severity Workspace Trust bypass disclosed on 10 November 2026. The issue allowed a malformed workspace setting to hide the Workspace Trust enablement setting and cause a workspace to be treated as trusted; workspace-configured MCP servers could then start without a trust prompt. V-Pen backports the fail-closed check from the upstream fix and adds a regression test.

This targeted backport is not equivalent to updating the entire editor platform. The pinned baseline is old and must receive a complete dependency, security-advisory, and platform update review before any high-assurance deployment.

## AI, MCP, extensions, and workspace execution

Agent mode can read project content, search files, create or modify files, delete files, run shell commands, and call MCP tools. These capabilities are intentional parts of the development workflow.

- Review every model-generated diff before applying it.
- Keep automatic approval disabled unless a specific workflow has been assessed and authorised.
- Treat terminal commands as code execution. Review commands, arguments, working directories, and output.
- Treat MCP servers as executable integrations. Review source, package integrity, publisher identity, configuration, permissions, and outbound network behavior.
- Install only approved extensions. Extensions run with the permissions of the logged-in operating-system user and may read accessible files, start processes, and make network requests.
- Keep Workspace Trust enabled. Leave unfamiliar workspaces in Restricted Mode until reviewed.

A cloud AI provider receives the prompt and code/context intentionally sent to it. A local model remains local only when the inference endpoint and supporting services are genuinely local. A remote host, LAN server, MCP server, extension, or proxy can move data outside the workstation.

## Credential storage

On Windows, provider credentials use the platform's DPAPI-backed secure storage. On macOS, they use Keychain. On Linux, V-Pen accepts supported GNOME Keyring/libsecret or KWallet backends. The build rejects the basic/plain-text backend and refuses to save or decrypt provider settings when a secure Linux keyring cannot be verified.

This protects stored credentials at rest using the operating system's credential service. It does not protect secrets from malware, a compromised operating-system user context, a privileged administrator, or a process already running as that user. Existing credentials saved by a prior basic-text Linux backend may need to be entered again after upgrading.

## Windows application firewall

V-Pen includes an application-scoped Windows Firewall rule set. Run PowerShell as Administrator and provide the installed V-Pen directory:

    .\scripts\enable-vpen-firewall.ps1 -InstallPath "C:\Program Files\V-Pen"

To remove only the rules created by that script:

    .\scripts\disable-vpen-firewall.ps1

The rules block non-loopback IPv4 and IPv6 outbound traffic for V-Pen executables discovered inside the selected installation directory. Loopback endpoints such as 127.0.0.1 and ::1 remain reachable. Cloud AI, Open VSX, and other internet services used by those executables are blocked while the rules are active.

**Important limitation:** These are executable-path firewall rules, not a complete parent-process sandbox. A globally installed Node.js or Python runtime, an external language server, or an MCP process started outside the V-Pen installation directory may not be covered. The optional AdditionalExecutablePath parameter can add a dedicated executable path, but the firewall will then block network traffic for every use of that executable. Use it only for a runtime reserved for V-Pen.

The separate strict-offline scripts create a machine-wide outbound block. That mode affects every application on the Windows computer, including browsers, email, operating-system services, updates, and other development tools. It is not an application-only firewall. If Group Policy disables locally managed firewall rules, the application firewall script stops and requires the rules to be deployed through central endpoint policy.

## Linux and macOS

The application-scoped firewall automation provided here is Windows-specific. Linux and macOS deployments require host firewall or managed endpoint policy appropriate to the platform. For reliable isolation, use a dedicated restricted operating-system user context, managed application allowlists, or a properly configured VM/container with outbound-deny policy. Test child processes, extensions, language servers, debuggers, and MCP tools inside the same boundary.

## High-assurance deployment guidance

For confidential or regulated development environments:

1. Use a dedicated, patched workstation or isolated VM with full-disk encryption, secure boot, endpoint protection, least-privilege user contexts, and managed device policy.
2. Prefer a local inference server bound to loopback. Disable cloud providers when source code must not leave the workstation.
3. Maintain an allowlist of reviewed extensions and MCP servers. Verify package hashes and publisher identity before installation.
4. Apply OS-level outbound-deny or destination-allowlist policy to the application and all child processes. Test DNS, IPv4, IPv6, proxy, local-network, and tunnel paths.
5. Keep source-control credentials, signing keys, API keys, and production secrets outside untrusted workspaces. Rotate credentials after suspected exposure.
6. Maintain a patch process for the editor core, Electron, Node.js, native modules, extensions, and model-serving infrastructure.
7. Generate an SBOM, scan dependencies and release binaries, sign installers, verify signatures, and retain build provenance.
8. Perform independent code review, threat modelling, penetration testing, and operational approval before using the product with sensitive workloads.

No application preference can guarantee that third-party extensions, MCP servers, external tools, or operating-system processes will never transmit data. Network isolation must be enforced and verified outside the editor.
