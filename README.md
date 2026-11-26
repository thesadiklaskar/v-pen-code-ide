# V-Pen

![Version](https://img.shields.io/badge/version-v0.0.1-blue) ![Release](https://img.shields.io/badge/release-0001-informational)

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

V-Pen does not bundle or host a frontier model. Connect a provider account or a model server that you control, then choose the model ID exposed by that provider.

#### Main Providers

Open **Settings → Main Providers** to configure hosted APIs and gateways. The current build includes these provider integrations:

| Provider | Model family / connection |
|---|---|
| Anthropic | Claude models |
| OpenAI | GPT and o-series models |
| Google Gemini | Gemini Pro and Flash families |
| DeepSeek | DeepSeek Chat and Reasoner |
| Groq | Models served through Groq, including Llama and Qwen families |
| xAI | Grok models |
| Mistral | Mistral, Codestral, Devstral, and Ministral |
| OpenRouter | Multi-provider model routing; model IDs use the `provider/model` form |
| LiteLLM | OpenAI-compatible model gateway; configure its base URL |
| OpenAI-Compatible | Any compatible endpoint, with optional API key and custom headers |
| Google Vertex AI | Vertex AI models; configure Google Cloud project and region and authenticate with Google Application Default Credentials |
| Microsoft Azure OpenAI | Azure deployment; configure resource, API key, and API version |
| AWS Bedrock | Connect through an OpenAI-compatible LiteLLM proxy or Bedrock Access Gateway |

For the direct API providers, create an API key in the provider's account console and paste it into the matching **API Key** field. Vertex AI uses Google Cloud authentication rather than an API-key field. For Azure, use the resource name and deployment name expected by your Azure resource. For Bedrock, V-Pen expects an OpenAI-compatible proxy: the native Bedrock Runtime endpoint is not used directly by this integration.

Useful provider key pages: [Anthropic](https://console.anthropic.com/settings/keys) · [OpenAI](https://platform.openai.com/api-keys) · [DeepSeek](https://platform.deepseek.com/api_keys) · [OpenRouter](https://openrouter.ai/settings/keys) · [Gemini](https://aistudio.google.com/apikey) · [Groq](https://console.groq.com/keys) · [xAI](https://console.x.ai) · [Mistral](https://console.mistral.ai/api-keys).

#### Local Providers

Open **Settings → Local Providers** for models served on your computer:

| Local provider | Default endpoint |
|---|---|
| Ollama | `http://127.0.0.1:11434` |
| vLLM | `http://localhost:8000` |
| LM Studio | `http://localhost:1234` |

Start the local model server first, keep its endpoint reachable, and let V-Pen detect the model. Ollama models can be installed from a terminal, for example:

```bash
ollama pull qwen2.5-coder:3b
```

V-Pen's local-model discovery refreshes Ollama, vLLM, and LM Studio model lists automatically by default. You can change **Automatically detect local providers and models** in the Models settings. The endpoint must match the server you started. A remote host, LAN server, or proxy is not local-only.

#### Built-in model presets

The following model IDs are prefilled in the current V-Pen source. They are starting presets, not a promise that a provider will continue to offer every ID; availability, account permissions, and model naming are controlled by each provider.

| Provider | Built-in model IDs |
|---|---|
| Anthropic | `claude-opus-4-0`, `claude-sonnet-4-0`, `claude-3-7-sonnet-latest`, `claude-3-5-sonnet-latest`, `claude-3-5-haiku-latest`, `claude-3-opus-latest` |
| OpenAI | `gpt-4.1`, `gpt-4.1-mini`, `gpt-4.1-nano`, `o3`, `o4-mini` |
| Google Gemini | `gemini-2.5-pro-exp-03-25`, `gemini-2.5-flash-preview-04-17`, `gemini-2.0-flash`, `gemini-2.0-flash-lite`, `gemini-2.5-pro-preview-05-06` |
| DeepSeek | `deepseek-chat`, `deepseek-reasoner` |
| xAI | `grok-2`, `grok-3`, `grok-3-mini`, `grok-3-fast`, `grok-3-mini-fast` |
| Mistral | `codestral-latest`, `devstral-small-latest`, `mistral-large-latest`, `mistral-medium-latest`, `ministral-3b-latest`, `ministral-8b-latest` |
| Groq | `qwen-qwq-32b`, `llama-3.3-70b-versatile`, `llama-3.1-8b-instant` |
| OpenRouter | `anthropic/claude-opus-4`, `anthropic/claude-sonnet-4`, `qwen/qwen3-235b-a22b`, `anthropic/claude-3.7-sonnet`, `anthropic/claude-3.5-sonnet`, `deepseek/deepseek-r1`, `deepseek/deepseek-r1-zero:free`, `mistralai/devstral-small:free` |

Ollama, vLLM, LM Studio, LiteLLM, OpenAI-Compatible, Vertex AI, Azure OpenAI, and Bedrock do not have a fixed built-in model list in this preset table. Local providers are detected from their running server; for the other providers, add the exact model or deployment ID supplied by that service.

#### Add or enable a model

1. Open **Settings → Models**.
2. Select **Add a model**, choose the provider, and enter the exact model ID or deployment name accepted by that provider.
3. Enable the model in the list so it appears in the model selector.
4. Choose it for Chat, Quick Edit, Apply, Autocomplete, or the commit-message generator where the model supports that feature.

Cloud model catalogs are not a live guarantee of availability. Check the provider's own model catalogue and account access before entering a model ID. A provider may accept a model for chat but not support every feature, such as fill-in-the-middle autocomplete or native tool calls.

#### Feature Options

Open **Settings → Feature Options** to control the model and behavior used by each feature:

- **Chat** — the model used by the AI conversation.
- **Quick Edit (Ctrl+K)** — the model used for selected-code editing.
- **Apply** — uses the Chat model by default; turn off synchronization to choose a separate model. Fast Apply uses search/replace blocks, while Slow Apply rewrites the target file.
- **Autocomplete** — experimental and requires a model that supports fill-in-the-middle (FIM). Enable it here and select a compatible model.
- **Commit Message Generator (SCM)** — follows the Chat model by default; it can use a separate model when synchronization is disabled.

The same section also provides controls for tool auto-approval, lint-error handling, inline suggestions, and automatic acceptance of AI changes. Review these options before enabling automatic actions.

#### General settings

Open **Settings → General** for the remaining user-facing configuration:

- **One-Click Switch** can transfer supported settings from VS Code, Cursor, or Windsurf.
- **Import/Export** can save or load V-Pen settings and chat history as JSON files.
- **AI Instructions** adds instructions to AI requests. A workspace-root `.voidrules` file can be used for project-specific instructions.
- Built-in settings shortcuts open editor, keyboard, and theme settings.

Provider authentication, model availability, regions, rate limits, retention, and fees are controlled by the selected provider. Personal, non-commercial use of the V-Pen application is available without a V-Pen usage fee under the license terms. External provider usage may incur separate charges.

### Agent tools and MCP

The integrated agent can use built-in tools to:

- Read files, list folders, build directory trees, and search paths or file contents.
- Inspect editor diagnostics and lint errors.
- Create, edit, rewrite, and delete files or folders.
- Run shell commands and manage persistent terminals.
- Connect to configured MCP servers and call their exposed tools.

Tool approvals are grouped around file edits, terminal actions, and MCP tools. Automatic approvals are off by default. Generated changes are not automatically accepted by default. Review proposed diffs and approve only the actions you intend to run.

#### Connect an MCP server (including an npm package)

1. Open **Settings → MCP** and select **Add MCP Server**. V-Pen opens its per-user `mcp.json` configuration file.
2. Add the server under the `mcpServers` object. For a command-line server distributed as an npm package on Windows, use the command and arguments below; replace the placeholder with the actual package name and add any environment variables required by that server.
3. Save `mcp.json`. V-Pen watches the file and reloads the configured servers.
4. Return to **Settings → MCP**, check that the server connects and that its tools are listed, then enable or disable the server as needed. Its enabled tools can be made available to Agent mode.

Example for an npm-based stdio server:

```json
{
  "mcpServers": {
    "my-npm-server": {
      "command": "cmd.exe",
      "args": ["/c", "npx", "-y", "<npm-package-name>"],
      "env": {
        "OPTIONAL_SERVER_SETTING": "value"
      }
    }
  }
}
```

For a server that exposes a remote MCP endpoint, use a URL entry instead:

```json
{
  "mcpServers": {
    "my-remote-server": {
      "url": "https://your-host.example/mcp"
    }
  }
}
```

The MCP config file is stored in the V-Pen user data directory: `%USERPROFILE%\\.v-pen\\mcp.json` on Windows. Command-based servers need their runtime (for example, Node.js/npm for an npm package) available to the V-Pen process. Use the transport and configuration documented by the specific MCP server package.

MCP is an extensibility boundary, not a sandbox. An MCP server can execute local programs, read files available to the user, and make network requests. Review the package, command, environment variables, and server source or publisher before connecting it.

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

### V-Pen preview

![V-Pen application preview](https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/Gemini_Generated_Image_54dw5154dw5154dw.png)

### Windows installer

<table>
  <tbody>
    <tr>
      <td align="center">
        <strong>Installer screen 1</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/Setup%20-%20V-Pen%20(User)%2011_25_2026%208_53_02%20PM.png" alt="V-Pen Windows installer — screen 1" width="100%">
      </td>
      <td align="center">
        <strong>Installer screen 2</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/Setup%20-%20V-Pen%20(User)%2011_25_2026%208_53_08%20PM.png" alt="V-Pen Windows installer — screen 2" width="100%">
      </td>
      <td align="center">
        <strong>Installer screen 3</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/Setup%20-%20V-Pen%20(User)%2011_25_2026%208_53_12%20PM.png" alt="V-Pen Windows installer — screen 3" width="100%">
      </td>
    </tr>
    <tr>
      <td align="center">
        <strong>Installer screen 4</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/Setup%20-%20V-Pen%20(User)%2011_25_2026%208_54_16%20PM.png" alt="V-Pen Windows installer — screen 4" width="100%">
      </td>
      <td></td>
      <td></td>
    </tr>
  </tbody>
</table>

### Branding, settings, and editor

<table>
  <tbody>
    <tr>
      <td align="center">
        <strong>Branding reference</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/%E0%A6%AC%E0%A7%8D%E0%A6%B0%E0%A7%8D%E0%A6%AF%E0%A6%BE%E0%A6%A8%E0%A7%8D%E0%A6%A1%E0%A6%BF%E0%A6%82%20%E0%A6%AA%E0%A6%B0%E0%A6%BF%E0%A6%AC%E0%A6%B0%E0%A7%8D%E0%A6%A4%E0%A6%A8%20%E0%A6%AA%E0%A6%B0%E0%A6%BF%E0%A6%95%E0%A6%B2%E0%A7%8D%E0%A6%AA%E0%A6%A8%E0%A6%BE%20(4)%20-%20Google%20Chrome%2011_26_2026%208_02_03%20PM.png" alt="V-Pen branding reference" width="100%">
      </td>
      <td align="center">
        <strong>Settings — screen 1</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/V-Pen's%20Settings%20-%20monitor_me%20-%20V-Pen%2011_26_2026%208_02_05%20PM.png" alt="V-Pen settings — screen 1" width="100%">
      </td>
      <td align="center">
        <strong>Settings — screen 2</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/V-Pen's%20Settings%20-%20monitor_me%20-%20V-Pen%2011_26_2026%208_02_10%20PM.png" alt="V-Pen settings — screen 2" width="100%">
      </td>
    </tr>
    <tr>
      <td align="center">
        <strong>Settings — screen 3</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/V-Pen's%20Settings%20-%20monitor_me%20-%20V-Pen%2011_26_2026%208_02_12%20PM.png" alt="V-Pen settings — screen 3" width="100%">
      </td>
      <td align="center">
        <strong>Settings — screen 4</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/V-Pen's%20Settings%20-%20monitor_me%20-%20V-Pen%2011_26_2026%208_02_18%20PM.png" alt="V-Pen settings — screen 4" width="100%">
      </td>
      <td align="center">
        <strong>Settings — screen 5</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/V-Pen's%20Settings%20-%20monitor_me%20-%20V-Pen%2011_26_2026%208_02_24%20PM.png" alt="V-Pen settings — screen 5" width="100%">
      </td>
    </tr>
    <tr>
      <td align="center">
        <strong>Editor workspace</strong><br>
        <img src="https://ik.imagekit.io/xvqovhmcyr/v-pen-ide/main.go%20-%20monitor_me%20-%20V-Pen%2011_26_2026%207_57_04%20PM.png" alt="V-Pen editor workspace with a Go source file" width="100%">
      </td>
      <td></td>
      <td></td>
    </tr>
  </tbody>
</table>

## License

V-Pen-authored product materials are source-available under the proprietary license in [LICENSE](LICENSE). This is not an open-source license. Personal, non-commercial use of an unmodified official build is permitted under the license terms. Production, operational, government, defence, enterprise, or other commercial deployment requires a separate written agreement.

Third-party components remain subject to their own licenses, copyright notices, and attribution terms. The V-Pen license does not relicense those components.
