# V-Pen

V-Pen 0.0.1 (release 0001) is a desktop software-development environment with an integrated, provider-agnostic AI coding assistant. It combines a full code editor, language tooling, debugging, terminal and source-control workflows with configurable AI chat, code editing, autocomplete, agent tools, and Model Context Protocol (MCP) integrations.

It is designed for individual engineers and teams building applications, infrastructure, research software, enterprise systems, security engineering, and AI development where the organisation controls model, extension, and network choices. Potential users include private-sector engineering teams and defence-sector software groups; any regulated or classified deployment requires separate independent security and operational approval.

> **Important — security boundary:** Product telemetry and background update checks are disabled by default. V-Pen is not an operating-system sandbox. Cloud AI providers receive the prompts and code context sent to them. Extensions, MCP servers, terminals, and external tools run with the permissions of the logged-in operating-system user.

## Architecture and ecosystem

V-Pen is based on the open-source **Code - OSS / Visual Studio Code editor platform**, with a V-Pen-specific integrated AI coding layer and product identity. The desktop application is packaged with Electron. The first-party AI layer connects to the configured model providers and MCP servers.

Extension discovery and package delivery are configured for **Open VSX**. This distribution does not use the Microsoft Visual Studio Marketplace.

Material Icon Theme is bundled from its upstream MIT-licensed source and uses local packaged SVG assets. Known file names, extensions, language IDs, and folder names receive their mapped icons; unknown or unrecognised items use the generic fallback. The theme does not inspect arbitrary file contents to guess an icon.

The distribution preserves the applicable upstream and third-party license files and copyright notices. The proprietary V-Pen license applies only to original V-Pen-authored materials; it does not replace the licenses of the editor foundation, libraries, native modules, or other third-party components.

## What V-Pen includes

### Editor and development environment

- Code editing with syntax highlighting, IntelliSense, navigation, search, refactoring, and diagnostics supplied by the editor and installed language tools.
- Integrated terminal, task execution, debugger, and source-control workflows.
- Multi-folder workspaces, themes, keybindings, settings, and extension-based language support.
- Extension discovery through Open VSX and installation from reviewed local VSIX packages.
- Workspace Trust and Restricted Mode for folders that have not been explicitly trusted.
- Built-in Material Icon Theme is selected by default, with bundled file, folder, language, framework, database, and configuration icons; no separate icon extension download is required.

### Integrated AI coding

The AI assistant supports three conversation modes:

- **Agent** — the model can plan a task, inspect project files, request tools, propose code changes, and continue using tool results.
- **Gather** — collect and analyse relevant project context before answering or proposing a change.
- **Normal** — conversational model interaction without the full agent tool loop.

Models can be selected by feature. Chat, Ctrl+K editing, Apply, Autocomplete, and source-control assistance can use their own selected provider and model where supported.

AI-assisted edits are presented through the editor's diff and apply workflow. Fast Apply and Slow Apply are available. Inline suggestions and fill-in-the-middle autocomplete depend on the selected model's capabilities.

### Model and API connections

V-Pen does not require one bundled AI model. Configure an API credential or a compatible endpoint in the provider settings.

**Cloud/API providers present in the codebase:** Anthropic, OpenAI, DeepSeek, OpenRouter, Google Gemini, Groq, xAI, Mistral, Google Vertex AI, Microsoft Azure OpenAI, and AWS Bedrock.

**Local and self-hosted options:** Ollama, vLLM, LM Studio, LiteLLM, and custom OpenAI-compatible endpoints.

Provider authentication, model availability, regions, rate limits, retention, and fees are controlled by the selected provider. Personal, non-commercial use of the V-Pen application is available without a V-Pen usage fee under the license terms. V-Pen does not provide a hosted frontier-model service; external provider usage may incur separate charges.

### Agent tools and MCP

The integrated agent can use built-in tools to:

- Read files, list folders, build directory trees, and search paths or file contents.
- Inspect editor diagnostics and lint errors.
- Create, edit, rewrite, and delete files or folders.
- Run shell commands and manage persistent terminals.
- Connect to configured MCP servers and call their exposed tools.

Tool approvals are grouped around file edits, terminal actions, and MCP tools. Automatic approvals are off by default. Generated changes are not automatically accepted by default. Review proposed diffs and approve only the actions you intend to run.

MCP servers are configured in the MCP section of Settings. Add only reviewed server definitions, enable a server deliberately, and inspect the tools it exposes before allowing the agent to call them.

MCP is an extensibility boundary, not a sandbox. An MCP server can execute local programs, read files available to the user, and make network requests. Configure only servers that have been reviewed and approved.

## Install and start using V-Pen

1. Run the official V-Pen installer for Windows x64 and review the license terms shown by the installer.
2. Launch V-Pen and open a project folder. Keep an unfamiliar folder in Restricted Mode until its contents, tasks, and extensions have been reviewed.
3. Open AI settings and choose a provider. Add the required API key or endpoint, then add or select a model.
4. Select a model for Chat, Apply, Ctrl+K, Autocomplete, or another supported feature.
5. Start with Normal or Gather mode. Choose Agent mode when you want the assistant to inspect files or request tools.
6. Review each proposed edit and every terminal or MCP action before approving it.
7. Open the Extensions view to search Open VSX, or install a reviewed VSIX package from a local file.

For local inference, configure the endpoint used by your local server. Common defaults include 127.0.0.1:11434 for Ollama, localhost:8000 for vLLM, and localhost:1234 for LM Studio. A remote host, LAN server, or proxy is not local-only.

## Privacy and network behavior

- Product usage telemetry, error telemetry, crash reporting, and product-owned analytics are disabled in the default build.
- Product-owned update checks are disabled. Extension background update checks and automatic updates default to off.
- Automatic model discovery at startup defaults to off.
- AI provider settings, including API credentials, are encrypted through the operating-system credential storage service. Linux requires a supported Secret Service or KWallet backend; basic/plain-text credential storage is disabled.
- Cloud AI requests, extension downloads, configured MCP services, installed extensions, and external tools can still make network requests.

Read [PRIVACY.md](PRIVACY.md) for data flows and [SECURITY.md](SECURITY.md) for the security boundary, firewall controls, and deployment guidance.

## Technology and packaging

The current Windows x64 packaging pipeline uses Electron 34.3.2, Node.js 20.18.2, React 19, TypeScript, Gulp 4, npm 11.21.2, and node-gyp 12.4.0. Native Windows modules are built with the Visual Studio 2022 v143 toolchain and Python. The installer is packaged with Inno Setup.

The maintained installer pipeline currently targets Windows x64. The underlying editor source contains platform-specific components, but V-Pen Linux and macOS installers have not been validated by this packaging pipeline.

**Security release status:** Electron 34 reached end of support on 23 June 2025, and the Node.js 20 line used by this build reached end of life on 30 April 2026. The packaged runtime must be upgraded to a supported Electron/Chromium/Node line, with native modules and agentic workflows retested, before the product is considered for production, defence, or high-assurance deployment.

## What distinguishes V-Pen

V-Pen's primary design choice is provider flexibility: teams can connect hosted frontier models, local inference servers, or OpenAI-compatible endpoints while retaining the same editor and agent-tool workflow. It also exposes MCP integrations and explicit approval controls for write, terminal, and MCP actions, with product telemetry disabled by default.

V-Pen does not claim benchmark superiority over another commercial editor. Model quality, latency, cost, and coding results depend on the provider, model, configuration, project, and extension set.

## Product screenshots

<!-- DEMO IMAGE PLACEHOLDER 1: Main editor workspace -->
<!-- DEMO IMAGE PLACEHOLDER 2: AI chat and agent workflow -->
<!-- DEMO IMAGE PLACEHOLDER 3: Provider and model settings -->
<!-- DEMO IMAGE PLACEHOLDER 4: Extensions view -->
<!-- DEMO IMAGE PLACEHOLDER 5: Installer and Welcome screen -->

## License

V-Pen-authored product materials are source-available under the proprietary license in [LICENSE](LICENSE). This is not an open-source license. Personal, non-commercial use of an unmodified official build is permitted under the license terms. Production, operational, government, defence, enterprise, or other commercial deployment requires a separate written agreement.

Third-party components remain subject to their own licenses, copyright notices, and attribution terms. The V-Pen license does not relicense those components.
