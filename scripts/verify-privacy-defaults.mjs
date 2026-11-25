import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'upstream', 'void');
const brandPath = path.join(root, 'assets', 'brand.png');
const failures = [];

const read = relativePath => fs.readFile(path.join(source, relativePath), 'utf8');
const requireCheck = (condition, message) => {
  if (!condition) failures.push(message);
};

const product = JSON.parse(await read('product.json'));
requireCheck(product.enableTelemetry === false, 'product.json: enableTelemetry must be false.');
requireCheck(product.enabledTelemetryLevels?.error === false, 'product.json: error telemetry must be disabled.');
requireCheck(product.enabledTelemetryLevels?.usage === false, 'product.json: usage telemetry must be disabled.');
requireCheck(!product.extensionsGallery, 'product.json: no public extension gallery may be configured.');

const [
  telemetryUtils,
  telemetryService,
  metricsService,
  updateService,
  contribution,
  aiDispatch,
  aiImplementation,
  mcpChannel,
  updateConfig,
  extensionConfig,
  providerSettings,
  onboarding,
  settings,
] = await Promise.all([
  read('src/vs/platform/telemetry/common/telemetryUtils.ts'),
  read('src/vs/platform/telemetry/common/telemetryService.ts'),
  read('src/vs/workbench/contrib/void/electron-main/metricsMainService.ts'),
  read('src/vs/workbench/contrib/void/electron-main/voidUpdateMainService.ts'),
  read('src/vs/workbench/contrib/void/browser/void.contribution.ts'),
  read('src/vs/workbench/contrib/void/electron-main/llmMessage/sendLLMMessage.ts'),
  read('src/vs/workbench/contrib/void/electron-main/llmMessage/sendLLMMessage.impl.ts'),
  read('src/vs/workbench/contrib/void/electron-main/mcpChannel.ts'),
  read('src/vs/platform/update/common/update.config.contribution.ts'),
  read('src/vs/workbench/contrib/extensions/browser/extensions.contribution.ts'),
  read('src/vs/workbench/contrib/void/common/voidSettingsTypes.ts'),
  read('src/vs/workbench/contrib/void/browser/react/src/void-onboarding/VoidOnboarding.tsx'),
  read('src/vs/workbench/contrib/void/browser/react/src/void-settings-tsx/Settings.tsx'),
]);

requireCheck(/export function getTelemetryLevel\([^]*?return TelemetryLevel\.NONE;/.test(telemetryUtils), 'Telemetry gate must always return NONE.');
requireCheck(!metricsService.includes('posthog-node') && !metricsService.includes('client.capture('), 'Void metrics service must be a no-op.');
requireCheck(!updateService.includes('fetch(') && !updateService.includes('checkForUpdates('), 'Void product update service must not make network requests.');
requireCheck(!contribution.includes("import './metricsPollService.js'"), 'Metrics poll service must not be registered.');
requireCheck(!contribution.includes("import './voidUpdateActions.js'"), 'Void update UI must not be registered.');

requireCheck(aiDispatch.includes("new Set(['ollama', 'vLLM', 'lmStudio'])"), 'AI dispatch must permit only local providers.');
requireCheck(aiDispatch.includes('mcpTools: undefined'), 'MCP tools must not be passed to AI requests.');
requireCheck(aiImplementation.includes('const assertLoopbackEndpoint ='), 'Local AI endpoint validator is missing.');
requireCheck((aiImplementation.match(/assertLoopbackEndpoint\(providerName, thisConfig\.endpoint\)/g) ?? []).length >= 3, 'Ollama, vLLM, and LM Studio must validate loopback endpoints.');
requireCheck(mcpChannel.includes('MCP servers and tools are disabled in this local-only Voidpen build.'), 'MCP command dispatcher must be disabled.');

requireCheck(/'update\.mode': \{[^]*?default: 'none'/.test(updateConfig), 'Automatic product updates must default to none.');
requireCheck(/'extensions\.autoUpdate': \{[^]*?default: false/.test(extensionConfig), 'Extension auto-update must default off.');
requireCheck(/'extensions\.autoCheckUpdates': \{[^]*?default: false/.test(extensionConfig), 'Extension update checks must default off.');
requireCheck(/autoRefreshModels: false/.test(providerSettings), 'Automatic AI model discovery must default off.');
requireCheck(onboarding.includes("const tabNames = ['Local'] as const;"), 'Onboarding must offer only local AI providers.');
requireCheck(onboarding.includes('Only local models are available.'), 'Onboarding must explain the local-only AI restriction.');
requireCheck(!settings.includes('nonlocalProviderNames'), 'Cloud-provider settings must not be exposed.');

const brand = await fs.readFile(brandPath);
const logoFiles = [
  'src/vs/workbench/browser/media/void-icon-sm.png',
  'resources/win32/logo_cube_noshadow.png',
  'resources/win32/code_70x70.png',
  'resources/win32/code_150x150.png',
  'resources/linux/code.png',
  'void_icons/cubecircled.png',
  'void_icons/logo_cube_noshadow.png',
  'void_icons/slice_of_void.png',
];
for (const relativePath of logoFiles) {
  const asset = await fs.readFile(path.join(source, relativePath));
  requireCheck(asset.equals(brand), 'Product logo does not match assets/brand.png: ' + relativePath);
}
const workbenchSvg = await read('src/vs/workbench/browser/media/code-icon.svg');
requireCheck(workbenchSvg.includes('data:image/png;base64,' + brand.toString('base64')), 'Workbench product SVG does not embed the supplied brand artwork.');
const feedbackMatch = telemetryService.match(/'telemetry\.feedback\.enabled': \{[^]*?'default': (true|false)/);
requireCheck(feedbackMatch?.[1] === 'false', 'Telemetry feedback/survey UI must default off.');

if (failures.length) {
  console.error('Voidpen privacy/branding verification FAILED:');
  for (const failure of failures) console.error(' - ' + failure);
  process.exitCode = 1;
} else {
  console.log('Voidpen privacy/branding verification passed.');
  console.log('Verified: no product telemetry, no product updater, no public gallery, local-loopback AI only, MCP disabled, and supplied logos in all configured resources.');
}
