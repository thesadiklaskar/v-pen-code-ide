import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'upstream', 'void');
const config = JSON.parse(await fs.readFile(path.join(root, 'brand.config.json'), 'utf8'));

const displayName = String(config.displayName ?? '').trim();
const slug = String(config.slug ?? '').trim().toLowerCase();
const publisher = String(config.publisher ?? displayName).trim();
const website = String(config.website ?? '').trim().replace(/\/$/, '');
const downloadsUrl = String(config.downloadsUrl ?? 'https://github.com/WorkRCS/Voidpen/actions').trim();
const version = String(config.version ?? '');
const release = String(config.release ?? '0001');

if (!displayName || !publisher || !website) {
  throw new Error('Set displayName, publisher, and website in brand.config.json.');
}
if (!/^[\p{L}\p{N}][\p{L}\p{N} .&+()_-]*$/u.test(displayName)) {
  throw new Error('displayName may contain letters, numbers, spaces, periods, &, +, parentheses, hyphens, and underscores.');
}
for (const [label, value] of [['website', website], ['downloadsUrl', downloadsUrl]]) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`brand.config.json: ${label} must be a valid HTTP(S) URL.`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`brand.config.json: ${label} must be a valid HTTP(S) URL.`);
  }
}
if (!/^[a-z0-9-]+$/.test(slug)) {
  throw new Error('brand.config.json: slug must contain only lowercase letters, digits, and hyphens.');
}
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error('brand.config.json: version must use semantic versioning (for example, 0.0.1).');
}
if (!/^\d{4}$/.test(release)) {
  throw new Error('brand.config.json: release must be a four-digit identifier (for example, 0001).');
}

const iconPath = path.join(root, 'assets', 'brand.ico');
const pngPath = path.join(root, 'assets', 'brand.png');
for (const file of [iconPath, pngPath]) {
  try {
    await fs.access(file);
  } catch {
    throw new Error(`Missing required brand asset: ${path.relative(root, file)}`);
  }
}

const productPath = path.join(source, 'product.json');
const packagePath = path.join(source, 'package.json');
const lockPath = path.join(source, 'package-lock.json');
const product = JSON.parse(await fs.readFile(productPath, 'utf8'));
const applicationName = slug;
const shellName = displayName.length > 1
  ? `${displayName[0]}&${displayName.slice(1)}`
  : displayName;

Object.assign(product, {
  nameShort: displayName,
  nameLong: displayName,
  applicationName,
  dataFolderName: `.${applicationName}`,
  win32MutexName: `${applicationName}editor`,
  serverApplicationName: `${applicationName}-server`,
  serverDataFolderName: `.${applicationName}-server`,
  tunnelApplicationName: `${applicationName}-tunnel`,
  win32DirName: displayName,
  win32NameVersion: displayName,
  win32RegValueName: applicationName,
  win32ShellNameShort: shellName,
  win32TunnelServiceMutex: `${applicationName}-tunnelservice`,
  win32TunnelMutex: `${applicationName}-tunnel`,
  win32AppUserModelId: `${applicationName}.Editor`,
  darwinBundleIdentifier: `${config.bundleIdentifierPrefix ?? 'com.workrcs'}.${applicationName}`,
  linuxIconName: `${applicationName}-editor`,
  urlProtocol: applicationName,
  licenseUrl: 'https://github.com/WorkRCS/Voidpen/blob/main/THIRD_PARTY_NOTICES.md',
  serverLicenseUrl: 'https://github.com/WorkRCS/Voidpen/blob/main/THIRD_PARTY_NOTICES.md',
  reportIssueUrl: `${website}/issues/new`,
  linkProtectionTrustedDomains: [website, 'https://github.com/WorkRCS/Voidpen'],
  enableTelemetry: false,
  enabledTelemetryLevels: { error: false, usage: false },
  removeTelemetryMachineId: true,
  showTelemetryOptOut: false
});

if (config.extensionsGallery?.serviceUrl) {
  const gallery = config.extensionsGallery;
  for (const key of ['serviceUrl', 'itemUrl', 'extensionUrlTemplate', 'resourceUrlTemplate']) {
    if (typeof gallery[key] !== 'string' || gallery[key].length === 0) {
      throw new Error(`brand.config.json: extensionsGallery.${key} is required when an extension registry is configured.`);
    }
  }
  product.extensionsGallery = gallery;
} else {
  // No public extension marketplace is configured in the isolated default build.
  delete product.extensionsGallery;
}

// Use independent installer identities so this app does not collide with Void.
product.win32x64AppId = '{{A7B1A9A1-0D9C-4D2E-9A54-0E4B8F6A1101}';
product.win32arm64AppId = '{{A7B1A9A1-0D9C-4D2E-9A54-0E4B8F6A1102}';
product.win32x64UserAppId = '{{A7B1A9A1-0D9C-4D2E-9A54-0E4B8F6A1103}';
product.win32arm64UserAppId = '{{A7B1A9A1-0D9C-4D2E-9A54-0E4B8F6A1104}';
product.version = version;
product.voidVersion = version;
product.voidRelease = release;
delete product.tasConfig;
delete product.aiConfig;
delete product.settingsSearchUrl;
delete product.updateUrl;
delete product.downloadUrl;
delete product.releaseNotesUrl;

await fs.writeFile(productPath, `${JSON.stringify(product, null, '\t')}\n`);

const packageJson = JSON.parse(await fs.readFile(packagePath, 'utf8'));
packageJson.name = applicationName;
packageJson.version = version;
await fs.writeFile(packagePath, `${JSON.stringify(packageJson, null, '\t')}\n`);

const lock = JSON.parse(await fs.readFile(lockPath, 'utf8'));
lock.name = applicationName;
lock.version = version;
if (lock.packages?.['']) {
  lock.packages[''].name = applicationName;
  lock.packages[''].version = version;
}
await fs.writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

const winResources = path.join(source, 'resources', 'win32');
await fs.copyFile(iconPath, path.join(winResources, 'code.ico'));
await fs.copyFile(iconPath, path.join(winResources, 'default.ico'));

const voidIcons = path.join(source, 'void_icons');
await fs.copyFile(iconPath, path.join(voidIcons, 'code.ico'));

// Replace product-logo artwork only. Generic language/file icons, debugger
// glyphs, and the workbench layout are intentionally left unchanged.
const productLogoFiles = [
  'src/vs/workbench/browser/media/void-icon-sm.png',
  'resources/win32/logo_cube_noshadow.png',
  'resources/win32/code_70x70.png',
  'resources/win32/code_150x150.png',
  'resources/linux/code.png',
  'void_icons/cubecircled.png',
  'void_icons/logo_cube_noshadow.png',
  'void_icons/slice_of_void.png'
];
for (const relativePath of productLogoFiles) {
  await fs.copyFile(pngPath, path.join(source, relativePath));
}

// Embed the same local artwork in the workbench product mark SVG.
const workbenchLogoPath = path.join(source, 'src', 'vs', 'workbench', 'browser', 'media', 'code-icon.svg');
const logoData = (await fs.readFile(pngPath)).toString('base64');
await fs.writeFile(workbenchLogoPath,
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><image width="1024" height="1024" href="data:image/png;base64,${logoData}" /></svg>\n`);

const setupPath = path.join(source, 'build', 'win32', 'code.iss');
let setup = await fs.readFile(setupPath, 'utf8');
const replaceLine = (text, key, value) => text.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`);
setup = replaceLine(setup, 'AppPublisher', publisher);
setup = replaceLine(setup, 'AppPublisherURL', website);
setup = replaceLine(setup, 'AppSupportURL', website);
setup = replaceLine(setup, 'AppUpdatesURL', website);
setup = replaceLine(setup, 'OutputBaseFilename', `{#ApplicationName}-Setup-{#Version}-{#Arch}`);
const smallImage = Array(7).fill('{#RepoDir}\\resources\\win32\\inno-brand.bmp').join(',');
setup = setup.replace(/^WizardSmallImageFile=.*$/m, `WizardSmallImageFile="${smallImage}"`);
setup = setup.replaceAll('https://code.visualstudio.com', website);
setup = setup.replaceAll('Visual Studio Code', displayName).replaceAll('VS Code', displayName);
setup = setup.replace(/^; this is a \/\/ Void icon comment.*$/m, '; Installer artwork uses the supplied brand image.');
await fs.writeFile(setupPath, setup);

const manifestPath = path.join(winResources, 'VisualElementsManifest.xml');
let manifest = await fs.readFile(manifestPath, 'utf8');
const xmlName = displayName.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
manifest = manifest.replace(/ShortDisplayName="[^"]*"/, `ShortDisplayName="${xmlName}"`);
await fs.writeFile(manifestPath, manifest);

const gulpPath = path.join(source, 'build', 'gulpfile.vscode.js');
let gulpSource = await fs.readFile(gulpPath, 'utf8');
gulpSource = gulpSource.replaceAll("'Microsoft Corporation'", JSON.stringify(publisher));
gulpSource = gulpSource.replaceAll("'Copyright (C) 2022 Microsoft. All rights reserved'", JSON.stringify(`Copyright (C) ${new Date().getFullYear()} ${publisher}. All rights reserved`));
await fs.writeFile(gulpPath, gulpSource);

// Strict local-only AI policy. Telemetry settings alone do not prevent an AI provider
// from receiving source code, so block every cloud provider at the main-process dispatch
// boundary and validate local endpoints before any request is made.
const sendModulePath = path.join(source, 'src/vs/workbench/contrib/void/electron-main/llmMessage/sendLLMMessage.ts');
let sendModule = await fs.readFile(sendModulePath, 'utf8');
const sendModuleMarker = 'const { providerName, modelName } = modelSelection';
const localOnlyGuard = [
  "\tconst localOnlyProviders = new Set(['ollama', 'vLLM', 'lmStudio']);",
  "\tif (!localOnlyProviders.has(providerName)) {",
  "\t\tonError_({ message: 'This Voidpen build only permits local AI endpoints (Ollama, vLLM, or LM Studio). Cloud AI providers are disabled so code and prompts are not sent to remote services.', fullError: null });",
  "\t\treturn;",
  "\t}",
  "\tconst localEndpoint = (settingsOfProvider[providerName] as { endpoint?: string }).endpoint ?? '';",
  "\tlet parsedLocalEndpoint: URL;",
  "\ttry { parsedLocalEndpoint = new URL(localEndpoint); } catch { onError_({ message: 'The AI endpoint must be a valid local URL.', fullError: null }); return; }",
  "\tconst localHost = parsedLocalEndpoint.hostname.replaceAll('[', '').replaceAll(']', '').toLowerCase();",
  "\tif (!['http:', 'https:'].includes(parsedLocalEndpoint.protocol) || !['localhost', '127.0.0.1', '::1'].includes(localHost)) { onError_({ message: 'Only localhost, 127.0.0.1, and ::1 AI endpoints are allowed in this Voidpen build.', fullError: null }); return; }"
].join(String.fromCharCode(10));
if (!sendModule.includes('const localOnlyProviders = new Set(')) {
  if (!sendModule.includes(sendModuleMarker)) throw new Error('Could not locate the AI dispatch point for local-only enforcement.');
  sendModule = sendModule.replace(sendModuleMarker, sendModuleMarker + String.fromCharCode(10) + localOnlyGuard);
}
sendModule = sendModule.replace("\tmcpTools,\n}: SendLLMMessageParams", "}: SendLLMMessageParams");
sendModule = sendModule.replace("separateSystemMessage, chatMode, mcpTools })", "separateSystemMessage, chatMode, mcpTools: undefined })");
await fs.writeFile(sendModulePath, sendModule);

// Defense in depth for refresh/list paths: local providers must use a loopback host.
const llmImplPath = path.join(source, 'src/vs/workbench/contrib/void/electron-main/llmMessage/sendLLMMessage.impl.ts');
let llmImpl = await fs.readFile(llmImplPath, 'utf8');
if (!llmImpl.includes('const assertLoopbackEndpoint =')) {
  const sdkMarker = 'const newOpenAICompatibleSDK = async';
  const helper = [
    "const assertLoopbackEndpoint = (providerName: string, endpoint: string | undefined): void => {",
    "\tlet parsed: URL;",
    "\ttry { parsed = new URL(endpoint ?? ''); } catch { throw new Error(providerName + ' endpoint must be a valid local URL.'); }",
    "\tconst host = parsed.hostname.replaceAll('[', '').replaceAll(']', '').toLowerCase();",
    "\tif (!['http:', 'https:'].includes(parsed.protocol) || !['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error(providerName + ' is restricted to localhost, 127.0.0.1, or ::1 in this Voidpen build.');",
    "};",
    ""
  ].join(String.fromCharCode(10));
  if (!llmImpl.includes(sdkMarker)) throw new Error('Could not locate the local AI SDK factory.');
  llmImpl = llmImpl.replace(sdkMarker, helper + sdkMarker);
  llmImpl = llmImpl.replace("else if (providerName === 'ollama') {\n\t\tconst thisConfig = settingsOfProvider[providerName]\n\t\treturn new OpenAI", "else if (providerName === 'ollama') {\n\t\tconst thisConfig = settingsOfProvider[providerName]\n\t\tassertLoopbackEndpoint(providerName, thisConfig.endpoint)\n\t\treturn new OpenAI");
  llmImpl = llmImpl.replace("else if (providerName === 'vLLM') {\n\t\tconst thisConfig = settingsOfProvider[providerName]\n\t\treturn new OpenAI", "else if (providerName === 'vLLM') {\n\t\tconst thisConfig = settingsOfProvider[providerName]\n\t\tassertLoopbackEndpoint(providerName, thisConfig.endpoint)\n\t\treturn new OpenAI");
  llmImpl = llmImpl.replace("else if (providerName === 'lmStudio') {\n\t\tconst thisConfig = settingsOfProvider[providerName]\n\t\treturn new OpenAI", "else if (providerName === 'lmStudio') {\n\t\tconst thisConfig = settingsOfProvider[providerName]\n\t\tassertLoopbackEndpoint(providerName, thisConfig.endpoint)\n\t\treturn new OpenAI");
  llmImpl = llmImpl.replace("const newOllamaSDK = ({ endpoint }: { endpoint: string }) => {", "const newOllamaSDK = ({ endpoint }: { endpoint: string }) => {\n\tassertLoopbackEndpoint('ollama', endpoint)");
  await fs.writeFile(llmImplPath, llmImpl);
}
// Privacy hardening: remove all app-owned outbound metrics and update checks.
const metricsMainPath = path.join(source, 'src/vs/workbench/contrib/void/electron-main/metricsMainService.ts');
const metricsHeader = (await fs.readFile(metricsMainPath, 'utf8')).split('*/')[0] + '*/' + String.fromCharCode(10, 10);
await fs.writeFile(metricsMainPath, metricsHeader + `import { Disposable } from '../../../../base/common/lifecycle.js';
import { IMetricsService } from '../common/metricsService.js';

export class MetricsMainService extends Disposable implements IMetricsService {
  readonly _serviceBrand: undefined;

  capture(_event: string, _params: Record<string, any>): void {
    // Intentionally disabled: product analytics are not collected or transmitted.
  }

  setOptOut(_value: boolean): void {
    // Analytics are permanently disabled in this distribution.
  }

  async getDebuggingProperties(): Promise<object> {
    return { telemetry: 'disabled' };
  }
}
`);

const updateMainPath = path.join(source, 'src/vs/workbench/contrib/void/electron-main/voidUpdateMainService.ts');
const updateHeader = (await fs.readFile(updateMainPath, 'utf8')).split('*/')[0] + '*/' + String.fromCharCode(10, 10);
await fs.writeFile(updateMainPath, updateHeader + `import { Disposable } from '../../../../base/common/lifecycle.js';
import { IVoidUpdateService } from '../common/voidUpdateService.js';
import { VoidCheckUpdateRespose } from '../common/voidUpdateServiceTypes.js';

export class VoidMainUpdateService extends Disposable implements IVoidUpdateService {
  readonly _serviceBrand: undefined;

  async check(_explicit: boolean): Promise<VoidCheckUpdateRespose> {
    // Updates are performed only by the user from a separately verified installer.
    return { message: null };
  }
}
`);

const contributionPath = path.join(source, 'src/vs/workbench/contrib/void/browser/void.contribution.ts');
let contribution = await fs.readFile(contributionPath, 'utf8');
contribution = contribution.split(String.fromCharCode(10))
  .filter(line => !line.includes("import './metricsPollService.js'") && !line.includes("import './voidUpdateActions.js'"))
  .join(String.fromCharCode(10));
await fs.writeFile(contributionPath, contribution);

const telemetryPath = path.join(source, 'src/vs/platform/telemetry/common/telemetryUtils.ts');
let telemetry = await fs.readFile(telemetryPath, 'utf8');
const telemetryStart = telemetry.indexOf('export function getTelemetryLevel(');
const telemetryEnd = telemetry.indexOf(String.fromCharCode(10) + '}', telemetryStart) + 2;
if (telemetryStart < 0 || telemetryEnd < 2) {
  throw new Error('Could not locate the telemetry gate in the upstream source.');
}
telemetry = telemetry.slice(0, telemetryStart) + `export function getTelemetryLevel(_configurationService: IConfigurationService): TelemetryLevel {
  // Product builds are locked to zero telemetry, including crash and error reporting.
  return TelemetryLevel.NONE;
}` + telemetry.slice(telemetryEnd);
const telemetryImport = telemetry.split(String.fromCharCode(10)).find(line => line.includes("from './telemetry.js'"));
if (telemetryImport) {
  telemetry = telemetry.replace(telemetryImport,
    "import { ICustomEndpointTelemetryService, ITelemetryData, ITelemetryEndpoint, ITelemetryService, TelemetryLevel } from './telemetry.js';");
}
await fs.writeFile(telemetryPath, telemetry);

// Prevent background model discovery from contacting configured providers at startup.
const aiSettingsTypesPath = path.join(source, 'src/vs/workbench/contrib/void/common/voidSettingsTypes.ts');
let aiSettingsTypes = await fs.readFile(aiSettingsTypesPath, 'utf8');
const refreshEnabledPattern = /(\bautoRefreshModels\s*:\s*)true\b/;
const refreshDisabledPattern = /\bautoRefreshModels\s*:\s*false\b/;
if (refreshEnabledPattern.test(aiSettingsTypes)) {
  aiSettingsTypes = aiSettingsTypes.replace(refreshEnabledPattern, '$1false');
} else if (!refreshDisabledPattern.test(aiSettingsTypes)) {
  throw new Error('Could not locate the automatic model refresh setting (expected true or false).');
}
await fs.writeFile(aiSettingsTypesPath, aiSettingsTypes);

// Keep offline-safe defaults while preserving explicit, user-initiated extension installs.
const updateConfigPath = path.join(source, 'src/vs/platform/update/common/update.config.contribution.ts');
let updateConfig = await fs.readFile(updateConfigPath, 'utf8');
updateConfig = updateConfig.replace(/'update\.mode': \{([\s\S]*?)default: 'default'/, "'update.mode': {$1default: 'none'");
updateConfig = updateConfig.replace(/'update\.enableWindowsBackgroundUpdates': \{([\s\S]*?)default: true/, "'update.enableWindowsBackgroundUpdates': {$1default: false");
updateConfig = updateConfig.replace(/'update\.showReleaseNotes': \{([\s\S]*?)default: true/, "'update.showReleaseNotes': {$1default: false");
updateConfig = updateConfig.replaceAll('Microsoft online service', 'configured update service');
updateConfig = updateConfig.replaceAll('VS Code', displayName);
await fs.writeFile(updateConfigPath, updateConfig);

const extensionsConfigPath = path.join(source, 'src/vs/workbench/contrib/extensions/browser/extensions.contribution.ts');
let extensionsConfig = await fs.readFile(extensionsConfigPath, 'utf8');
extensionsConfig = extensionsConfig.replace(/'extensions\.autoUpdate': \{([\s\S]*?)default: true/, "'extensions.autoUpdate': {$1default: false");
extensionsConfig = extensionsConfig.replace(/'extensions\.autoCheckUpdates': \{([\s\S]*?)default: true/, "'extensions.autoCheckUpdates': {$1default: false");
extensionsConfig = extensionsConfig.replace(/'extensions\.ignoreRecommendations': \{([\s\S]*?)default: false/, "'extensions.ignoreRecommendations': {$1default: true");
extensionsConfig = extensionsConfig.replaceAll('Microsoft online service', 'configured extension registry');
extensionsConfig = extensionsConfig.replaceAll('VS Code', displayName);
await fs.writeFile(extensionsConfigPath, extensionsConfig);

// Replace visible product copy while retaining internal compatibility identifiers.
const patchVisibleCopy = async (relativePath, replacements) => {
  const filename = path.join(source, relativePath);
  let contents = await fs.readFile(filename, 'utf8');
  for (const [from, to] of replacements) {
    contents = contents.replaceAll(from, to);
  }
  await fs.writeFile(filename, contents);
};

await patchVisibleCopy('src/vs/workbench/contrib/void/electron-main/mcpChannel.ts', [
  ['Void sendLLM: command ', `${displayName} sendLLM: command `]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/voidUpdateActions.ts', [
  ['Void Update ', `${displayName} Update `]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/quickEditActions.ts', [
  ['Void: Quick Edit', `${displayName}: Quick Edit`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/voidSCMService.ts', [
  ['VoidSCM - Commit Message', `${displayName} SCM - Commit Message`],
  ['Void: Generate Commit Message', `${displayName}: Generate Commit Message`],
  ['Void: Cancel Commit Message Generation', `${displayName}: Cancel Commit Message Generation`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/fileService.ts', [
  ['Void: Copy Prompt', `${displayName}: Copy Prompt`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/voidCommandBarService.ts', [
  ['Void: Accept Diff', `${displayName}: Accept Diff`],
  ['Void: Reject Diff', `${displayName}: Reject Diff`],
  ['Void: Go to Next Diff', `${displayName}: Go to Next Diff`],
  ['Void: Go to Previous Diff', `${displayName}: Go to Previous Diff`],
  ['Void: Go to Next File with Diffs', `${displayName}: Go to Next File with Diffs`],
  ['Void: Go to Previous File with Diffs', `${displayName}: Go to Previous File with Diffs`],
  ['Void: Accept All Diffs in Current File', `${displayName}: Accept All Diffs in Current File`],
  ['Void: Reject All Diffs in Current File', `${displayName}: Reject All Diffs in Current File`],
  ['Void: Accept All Diffs in All Files', `${displayName}: Accept All Diffs in All Files`],
  ['Void: Reject All Diffs in All Files', `${displayName}: Reject All Diffs in All Files`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/common/metricsService.ts', [
  ['Void: Log Debug Info', `${displayName}: Log Debug Info`],
  ['Void Debug info:', `${displayName} Debug info:`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/common/voidSettingsTypes.ts', [
  ['authenticate before using Vertex with Void.', `authenticate before using Vertex with ${displayName}.`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/common/sendLLMMessageService.ts', [
  ["Please add a provider in Void's Settings.", `Please add a provider in ${displayName}'s Settings.`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/terminalToolService.ts', [
  ['Void Agent', `${displayName} Agent`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/toolsService.ts', [
  ['automatically killed by Void after', `automatically killed by ${displayName} after`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/editCodeService.ts', [
  ['Void Agent', `${displayName} Agent`],
  ['Void 1', `${displayName} 1`],
  ['Void: diff.type not recognized on: ', `${displayName}: diff.type not recognized on: `],
  ['Void: We ran Fast Apply, but the LLM didn\'t output any changes.', `${displayName}: We ran Fast Apply, but the LLM didn't output any changes.`],
  ['Void error: ', `${displayName} error: `]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/extensionTransferTypes.ts', [
  ["'VS Code'", "'Standard editor'"]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/extensionTransferService.ts', [
  ["'VS Code'", "'Standard editor'"],
  ["'Void'", `'${displayName}'`],
  ["'.void-editor'", `'.${applicationName}'`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/react/src/void-settings-tsx/Settings.tsx', [
  ["'VS Code'", "'Standard editor'"],
  ['fromEditor="VS Code"', 'fromEditor="Standard editor"']
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/sidebarPane.ts', [
  ['Open Void Sidebar', `Open ${displayName} Sidebar`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/sidebarActions.ts', [
  ['Void: Open Sidebar', `${displayName}: Open Sidebar`],
  ['Void: Add Selection to Chat', `${displayName}: Add Selection to Chat`],
  ["Void's Settings", `${displayName}'s Settings`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/voidUpdateActions.ts', [
  ['This is a very old version of Void, please download the latest version! [Void Editor](https://voideditor.com/download-beta)!', `This is an old version of ${displayName}. Download the latest release [here](${downloadsUrl}).`],
  ['https://voideditor.com/download-beta', downloadsUrl],
  ['Void Site', `${displayName} Site`],
  ['https://voideditor.com/', website],
  ['Void Error: There was an error checking for updates. If this persists, please get in touch or reinstall Void [here](https://voideditor.com/download-beta)!', `${displayName} Error: There was an error checking for updates. If this persists, please get in touch or reinstall ${displayName} [here](${downloadsUrl})!`],
  ['Void: Check for Updates', `${displayName}: Check for Updates`]
]);

const transferServicePath = path.join(source, 'src/vs/workbench/contrib/void/browser/extensionTransferService.ts');
let transferService = await fs.readFile(transferServicePath, 'utf8');
transferService = transferService.replace(/\/Void(?![A-Za-z0-9_-])/g, `/${displayName}`);
transferService = transferService.replace(/\\\\Void(?![A-Za-z0-9_-])/g, String.raw`\\${displayName}`);
transferService = transferService.replaceAll('.void-editor', `.${applicationName}`);
await fs.writeFile(transferServicePath, transferService);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/voidSettingsPane.ts', [
  ["Void\\'s Settings", `${displayName}\\'s Settings`],
  ["Void\\'s Settings Pane", `${displayName}\\'s Settings Pane`],
  ['Void: Toggle Settings', `${displayName}: Toggle Settings`],
  ['Void: Open Settings', `${displayName}: Open Settings`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/react/src/void-onboarding/VoidOnboarding.tsx', [
  ['Welcome to Void', `Welcome to ${displayName}`],
  ['Enter the Void', `Enter ${displayName}`],
  ['Slice of Void image', `${displayName} logo`],
  ['Void automatically detects locally running models and enables them.', `${displayName} automatically detects locally running models and enables them.`],
  ['[Email us](mailto:founders@voideditor.com)', `[Contact support](${website}/issues)`]
]);

await patchVisibleCopy('src/vs/workbench/contrib/void/browser/react/src/void-settings-tsx/Settings.tsx', [
  ['comes packaged with Void', `comes packaged with ${displayName}`],
  ['Model not recognized by Void.', `Model not recognized by ${displayName}.`],
  ['Void recognizes ', `${displayName} recognizes `],
  ['Void automatically detects locally running models and enables them.', `${displayName} automatically detects locally running models and enables them.`],
  ["Void's Settings", `${displayName}'s Settings`],
  ['Void can access any model that you host locally. We automatically detect your local models by default.', `${displayName} can access any model that you host locally. We automatically detect your local models by default.`],
  ['Void can access models from Anthropic, OpenAI, OpenRouter, and more.', `${displayName} can access models from Anthropic, OpenAI, OpenRouter, and more.`],
  ['Settings that control the visibility of Void suggestions in the code editor.', `Settings that control the visibility of ${displayName} suggestions in the code editor.`],
  ['Transfer your editor settings into Void.', `Transfer your editor settings into ${displayName}.`],
  ["Transfer Void's settings and chats in and out of Void.", `Transfer ${displayName}'s settings and chats in and out of ${displayName}.`],
  ['Very basic anonymous usage tracking helps us keep Void running smoothly. You may opt out below. Regardless of this setting, Void never sees your code, messages, or API keys.', 'Product analytics are disabled in this build. No product usage telemetry or crash reports are sent. Configured remote AI providers and extensions may still make their own network requests.'],
  ['When disabled, Void will not include anything in the system message except for content you specified above.', `When disabled, ${displayName} will not include anything in the system message except for content you specified above.`]
]);


const onboardingPrivacyPath = path.join(source, 'src/vs/workbench/contrib/void/browser/react/src/void-onboarding/VoidOnboarding.tsx');
let onboardingPrivacy = await fs.readFile(onboardingPrivacyPath, 'utf8');
onboardingPrivacy = onboardingPrivacy.replace("const tabNames = ['Free', 'Paid', 'Local'] as const;", "const tabNames = ['Local'] as const;");
onboardingPrivacy = onboardingPrivacy.replace("type TabName = typeof tabNames[number] | 'Cloud/Other';", "type TabName = 'Local';");
onboardingPrivacy = onboardingPrivacy.replace("const cloudProviders: ProviderName[] = ['googleVertex', 'liteLLM', 'microsoftAzure', 'awsBedrock', 'openAICompatible'];", "");
onboardingPrivacy = onboardingPrivacy.replace(/useState<ProviderName>\('(anthropic|gemini)'\)/g, "useState<ProviderName>('ollama')");
const providerMapStart = onboardingPrivacy.indexOf('const providerNamesOfTab:');
const featureMapStart = onboardingPrivacy.indexOf('const featureNameMap:', providerMapStart);
if (providerMapStart >= 0 && featureMapStart > providerMapStart) {
  onboardingPrivacy = onboardingPrivacy.slice(0, providerMapStart) +
    "const providerNamesOfTab: Record<TabName, ProviderName[]> = { Local: localProviderNames };\n\n" +
    "const descriptionOfTab: Record<TabName, string> = { Local: 'Only local models are available. Cloud AI providers are disabled in this privacy-focused build.' };\n\n\n" +
    onboardingPrivacy.slice(featureMapStart);
}
onboardingPrivacy = onboardingPrivacy.replace("useState<TabName>('Free')", "useState<TabName>('Local')");
onboardingPrivacy = onboardingPrivacy.replace("[...tabNames, 'Cloud/Other'].map(tab =>", "[...tabNames].map(tab =>");
onboardingPrivacy = onboardingPrivacy.replace("currentTab === 'Local' || currentTab === 'Cloud/Other'", "currentTab === 'Local'");
onboardingPrivacy = onboardingPrivacy.replace("{currentTab === 'Cloud/Other' && <ModelDump filteredProviders={cloudProviders} />}", "");
onboardingPrivacy = onboardingPrivacy.replace("useState<WantToUseOption>('smart')", "useState<WantToUseOption>('private')");
onboardingPrivacy = onboardingPrivacy.replace("useState<ProviderName>('anthropic')", "useState<ProviderName>('ollama')");
onboardingPrivacy = onboardingPrivacy.replace("useState<ProviderName>('gemini')", "useState<ProviderName>('ollama')");
onboardingPrivacy = onboardingPrivacy.replace("smart: ['anthropic', 'openAI', 'gemini', 'openRouter'],", "smart: ['ollama', 'vLLM', 'lmStudio'],");
onboardingPrivacy = onboardingPrivacy.replace("private: ['ollama', 'vLLM', 'openAICompatible', 'lmStudio'],", "private: ['ollama', 'vLLM', 'lmStudio'],");
onboardingPrivacy = onboardingPrivacy.replace("cheap: ['gemini', 'deepseek', 'openRouter', 'ollama', 'vLLM'],", "cheap: ['ollama', 'vLLM', 'lmStudio'],");
onboardingPrivacy = onboardingPrivacy.replace("all: providerNames,", "all: localProviderNames,");
await fs.writeFile(onboardingPrivacyPath, onboardingPrivacy);

// Hide cloud AI configuration in Settings as a second UI-level safeguard.
const settingsPrivacyPath = path.join(source, 'src/vs/workbench/contrib/void/browser/react/src/void-settings-tsx/Settings.tsx');
let settingsPrivacy = await fs.readFile(settingsPrivacyPath, 'utf8');
settingsPrivacy = settingsPrivacy.replace("import { MCPServer } from '../../../../common/mcpServiceTypes.js';" + String.fromCharCode(10), "");
settingsPrivacy = settingsPrivacy.replace("import { useMCPServiceState } from '../util/services.js';" + String.fromCharCode(10), "");
settingsPrivacy = settingsPrivacy.replace(", nonlocalProviderNames,", ",");
settingsPrivacy = settingsPrivacy.replace(String.fromCharCode(9) + "const mcpService = accessor.get('IMCPService')" + String.fromCharCode(10), "");
const mcpComponentsStart = settingsPrivacy.indexOf('// MCP Server component');
const settingsComponentStart = settingsPrivacy.indexOf('export const Settings = () => {', mcpComponentsStart);
if (mcpComponentsStart >= 0 && settingsComponentStart > mcpComponentsStart) {
  settingsPrivacy = settingsPrivacy.slice(0, mcpComponentsStart) + settingsPrivacy.slice(settingsComponentStart);
}
settingsPrivacy = settingsPrivacy.replace("\t\t{ tab: 'mcp', label: 'MCP' },\n", "");
const mcpSettingsStart = settingsPrivacy.indexOf("\t\t\t\t\t\t\t{/* MCP section */}");
const mcpSettingsEnd = settingsPrivacy.indexOf("\n\t\t\t\t\t\t\t</div>", mcpSettingsStart) + "\n\t\t\t\t\t\t\t</div>".length;
if (mcpSettingsStart >= 0 && mcpSettingsEnd > mcpSettingsStart) {
  settingsPrivacy = settingsPrivacy.slice(0, mcpSettingsStart) +
    "\t\t\t\t\t\t\t{/* MCP is disabled in the local-only distribution. */}\n" +
    "\t\t\t\t\t\t\t<div className={shouldShowTab('mcp') ? '' : 'hidden'}><h2 className='text-3xl mb-2'>MCP tools disabled</h2><p className='text-void-fg-3'>External MCP servers are disabled so they cannot execute programs or send project data over the network.</p></div>" +
    settingsPrivacy.slice(mcpSettingsEnd);
}
const mainProviderStart = settingsPrivacy.indexOf("\t\t\t\t\t\t\t{/* Main Providers section */}");
const featureOptionsStart = settingsPrivacy.indexOf("\t\t\t\t\t\t\t{/* Feature Options section */}", mainProviderStart);
if (mainProviderStart >= 0 && featureOptionsStart > mainProviderStart) {
  settingsPrivacy = settingsPrivacy.slice(0, mainProviderStart) +
    "\t\t\t\t\t\t\t{/* Cloud AI providers are intentionally disabled in this local-only distribution. */}\n" +
    "\t\t\t\t\t\t\t<div className={shouldShowTab('providers') ? '' : 'hidden'}><h2 className='text-3xl mb-2'>Cloud AI providers disabled</h2><p className='text-void-fg-3'>Only loopback model endpoints are allowed so prompts and source code stay local.</p></div>\n\n" +
    settingsPrivacy.slice(featureOptionsStart);
}
await fs.writeFile(settingsPrivacyPath, settingsPrivacy);

// Disable feedback/survey UI by default as well as telemetry collection.
// MCP servers can execute arbitrary local programs or make remote connections.
// Do not load, start, toggle, or invoke any MCP server in the strict local-only build.
const mcpChannelPath = path.join(source, 'src/vs/workbench/contrib/void/electron-main/mcpChannel.ts');
let mcpChannel = await fs.readFile(mcpChannelPath, 'utf8');
if (!mcpChannel.includes('MCP servers and tools are disabled in this local-only Voidpen build.')) {
  const callStart = mcpChannel.indexOf('async call(_: unknown, command: string, params: any): Promise<any> {');
  const callEnd = mcpChannel.indexOf('\n\t// server functions', callStart);
  if (callStart < 0 || callEnd < 0) throw new Error('Could not locate the MCP command dispatcher.');
  const disabledMCPCall = `async call(_: unknown, command: string, _params: any): Promise<any> {
\t\tif (command === 'closeAllMCPServers') {
\t\t\tawait this._closeAllMCPServers();
\t\t\treturn;
\t\t}
\t\tif (command === 'refreshMCPServers' || command === 'toggleMCPServer') {
\t\t\treturn;
\t\t}
\t\tthrow new Error('MCP servers and tools are disabled in this local-only Voidpen build.');
\t}`;
  mcpChannel = mcpChannel.slice(0, callStart) + disabledMCPCall + mcpChannel.slice(callEnd);
}
await fs.writeFile(mcpChannelPath, mcpChannel);

const telemetrySettingsPath = path.join(source, 'src/vs/platform/telemetry/common/telemetryService.ts');
let telemetrySettings = await fs.readFile(telemetrySettingsPath, 'utf8');
const feedbackStart = telemetrySettings.indexOf("'telemetry.feedback.enabled':");
if (feedbackStart >= 0) {
  const feedbackEnd = telemetrySettings.indexOf("\n\t\t},", feedbackStart);
  if (feedbackEnd > feedbackStart) {
    const feedbackBlock = telemetrySettings.slice(feedbackStart, feedbackEnd);
    telemetrySettings = telemetrySettings.slice(0, feedbackStart) +
      feedbackBlock.replace("'default': true", "'default': false") +
      telemetrySettings.slice(feedbackEnd);
  }
}
await fs.writeFile(telemetrySettingsPath, telemetrySettings);

console.log(`Applied ${displayName} branding and local-only privacy defaults; product version is ${version}.`);
