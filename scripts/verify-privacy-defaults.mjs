import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'upstream', 'void');
const brandPath = path.join(root, 'assets', 'brand.png');
const brandConfig = JSON.parse(await fs.readFile(path.join(root, 'brand.config.json'), 'utf8'));
const expectedDisplayName = brandConfig.displayName;
const expectedSlug = brandConfig.slug;
const failures = [];

const read = relativePath => fs.readFile(path.join(source, relativePath), 'utf8');
const requireCheck = (condition, message) => {
  if (!condition) failures.push(message);
};


const rootEntries = await fs.readdir(root, { withFileTypes: true });
const rootMarkdownFiles = rootEntries.filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.md')).map(entry => entry.name).sort();
requireCheck(JSON.stringify(rootMarkdownFiles) === JSON.stringify(['PRIVACY.md', 'README.md', 'SECURITY.md']), 'The repository root must contain only README.md, SECURITY.md, and PRIVACY.md as Markdown documents; LICENSE is the separate legal file.');
const firstPartyDocs = await Promise.all(['README.md', 'SECURITY.md', 'PRIVACY.md', 'LICENSE'].map(name => fs.readFile(path.join(root, name), 'utf8')));
requireCheck(!firstPartyDocs.join('\\n').toLowerCase().includes('git clone'), 'First-party product documents must not expose repository cloning instructions.');

const requiredUpstreamLegalFiles = ['LICENSE.txt', 'LICENSE-VS-Code.txt', 'ThirdPartyNotices.txt'];
for (const legalFile of requiredUpstreamLegalFiles) {
  const legalPath = path.join(source, legalFile);
  try {
    const legalStat = await fs.stat(legalPath);
    requireCheck(legalStat.isFile() && legalStat.size > 0, 'Required upstream legal material must be preserved: ' + legalFile);
  } catch {
    requireCheck(false, 'Required upstream legal material is missing: ' + legalFile);
  }
}

const product = JSON.parse(await read('product.json'));
const rootPackageManifest = JSON.parse(await read('package.json'));
requireCheck(
  rootPackageManifest.config?.node_gyp_msvs_version === '2022',
  'The branded product package must configure npm 11 to pass VS2022 selection to node-gyp lifecycle scripts.'
);
requireCheck(product.enableTelemetry === false, 'Product telemetry must be disabled.');
requireCheck(product.enabledTelemetryLevels?.error === false, 'Error/crash telemetry must be disabled.');
requireCheck(product.enabledTelemetryLevels?.usage === false, 'Usage telemetry must be disabled.');
requireCheck(product.extensionsGallery?.serviceUrl === 'https://open-vsx.org/vscode/gallery', 'The extensions gallery must use Open VSX.');
requireCheck(product.extensionsGallery?.itemUrl === 'https://open-vsx.org/vscode/item', 'The Open VSX item URL is missing.');
requireCheck(product.extensionsGallery?.resourceUrlTemplate?.includes('open-vsx.org/vscode/unpkg/'), 'The Open VSX resource URL is missing.');
requireCheck(product.linkProtectionTrustedDomains?.includes('https://open-vsx.org'), 'Open VSX must be a trusted link domain.');
requireCheck(product.licenseName === 'Proprietary Commercial Source-Available License', 'Product must expose the V-Pen source-available license name.');
requireCheck(product.licenseFileName === 'LICENSE.rtf', 'Installer and About dialog must point to the V-Pen license document.');


requireCheck(!product.extensionsGallery?.serviceUrl?.includes('marketplace.visualstudio.com'), 'Do not configure the Microsoft marketplace for a third-party fork.');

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
  welcome,
  welcomeCss,
  workspaceTrust,
  workspaceTrustTest,
  installerConfig,
  encryptionMain,
  editorGroupCss,
  linuxDesktop,
  linuxUrlDesktop,
  appImageDesktop,
  appImageUrlDesktop,
  appImageScript,
  oldAppImageScript,
  serverManifest,
  appMain,
  commonThemeService,
  browserThemeService,
  materialExtensionPackage,
  materialIconManifest,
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
  read('src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.ts'),
  read('src/vs/workbench/contrib/welcomeGettingStarted/browser/media/gettingStarted.css'),
  read('src/vs/workbench/services/workspaces/common/workspaceTrust.ts'),
  read('src/vs/workbench/services/workspaces/test/common/workspaceTrust.test.ts'),
  read('build/win32/code.iss'),
  read('src/vs/platform/encryption/electron-main/encryptionMainService.ts'),
  read('src/vs/workbench/browser/parts/editor/media/editorgroupview.css'),
  read('resources/linux/code.desktop'),
  read('resources/linux/code-url-handler.desktop'),
  read('scripts/appimage/void.desktop'),
  read('scripts/appimage/void-url-handler.desktop'),
  read('scripts/appimage/create_appimage.sh'),
  read('scripts/appimage/create-appimage-old.sh'),
  read('resources/server/manifest.json'),
  read('src/vs/code/electron-main/app.ts'),
  read('src/vs/workbench/services/themes/common/workbenchThemeService.ts'),
  read('src/vs/workbench/services/themes/browser/workbenchThemeService.ts'),
  read('extensions/material-icon-theme/package.json'),
  read('extensions/material-icon-theme/dist/material-icons.json'),
]);

requireCheck(installerConfig.includes("'; LicenseFile:") && installerConfig.includes('RootLicenseFileName'), 'The installer must attach the V-Pen license agreement as a valid per-language LicenseFile parameter.');

requireCheck(product.nameShort === expectedDisplayName && product.nameLong === expectedDisplayName && product.applicationName === expectedSlug, 'All platform product identity fields must use the configured V-Pen brand.');
const brandPngBase64 = (await fs.readFile(brandPath)).toString('base64');
const brandDataUri = `data:image/png;base64,${brandPngBase64}`;
requireCheck(editorGroupCss.includes(`background-image: url('${brandDataUri}')`) && !editorGroupCss.includes("url('./void_cube_noshadow.png')"), 'The empty-editor watermark and shared VoidIcon must render the supplied V-Pen logo, not the upstream cube.');
requireCheck(onboarding.includes(`style={{ backgroundImage: "url('${brandDataUri}')" }}`), 'The V-Pen onboarding logo must explicitly render the supplied brand image.');
requireCheck(onboarding.includes("divRef.current.style.opacity = '100%'") && onboarding.includes("divRef.current.style.filter = 'none'") && !onboarding.includes("invert(1)"), 'The V-Pen onboarding logo must remain full-opacity and preserve its original brand colors in light and dark themes.');
requireCheck(welcomeCss.includes(brandDataUri) && welcomeCss.includes('vpen-welcome-brand-logo'), 'The no-folder Welcome surface must render the supplied V-Pen logo.');
requireCheck(!linuxDesktop.includes('Code Editing. Redefined.') && !linuxDesktop.includes('Keywords=vscode;'), 'Linux desktop launcher must not retain generic upstream product branding.');
requireCheck(!linuxUrlDesktop.includes('Code Editing. Redefined.') && !linuxUrlDesktop.includes('Keywords=vscode;'), 'Linux URL handler launcher must not retain generic upstream product branding.');
requireCheck(appImageDesktop.includes(`Name=${expectedDisplayName}`) && !appImageDesktop.includes('Name=Void'), 'AppImage desktop launcher must use the V-Pen product name.');
requireCheck(appImageUrlDesktop.includes(`Name=${expectedDisplayName} - URL Handler`) && !appImageUrlDesktop.includes('Name=Void'), 'AppImage URL handler must use the V-Pen product name.');
requireCheck(appImageScript.includes(`Name=${expectedDisplayName}`) && !appImageScript.includes('Name=Void') && !appImageScript.includes('StartupWMClass=Void'), 'AppImage generator must not emit the previous product name.');
requireCheck(appImageScript.includes(`x-scheme-handler/${expectedSlug}`) && appImageScript.includes(`application/x-${expectedSlug}-workspace`), 'AppImage URL and workspace associations must match the V-Pen protocol.');
requireCheck(oldAppImageScript.includes(`Name=${expectedDisplayName}`) && !oldAppImageScript.includes('Name=$APP_NAME'), 'The legacy AppImage generator must not emit its upstream product name.');
const serverWebManifest = JSON.parse(serverManifest);
requireCheck(serverWebManifest.name === expectedDisplayName && serverWebManifest.short_name === expectedDisplayName, 'Web/server app manifest must use the V-Pen product name.');

// Confirm the telemetry service is not even constructed with an outbound appender.
requireCheck(appMain.includes('if (supportsTelemetry(this.productService, this.environmentMainService))') && appMain.includes('services.set(ITelemetryService, NullTelemetryService);'), 'The production editor must use the null telemetry service when product telemetry is disabled.');
requireCheck(appMain.includes('const telemetryLevel = getTelemetryLevel(this.configurationService);') && appMain.includes('const enableCrashReporter = telemetryLevel >= TelemetryLevel.CRASH;'), 'The Electron crash reporter must remain gated by the disabled telemetry level.');
requireCheck(commonThemeService.includes("FILE_ICON_THEME = 'material-icon-theme',"), 'Material Icon Theme must be the default file icon setting.');
requireCheck(browserThemeService.includes("const DEFAULT_FILE_ICON_THEME_ID = 'pkief.material-icon-theme-material-icon-theme';"), 'Material Icon Theme must be the built-in fallback when no user icon theme is selected.');
const materialPackage = JSON.parse(materialExtensionPackage);
const materialContribution = materialPackage.contributes?.iconThemes?.find(theme => theme.id === 'material-icon-theme');
requireCheck(materialPackage.publisher === 'PKief' && materialPackage.name === 'material-icon-theme' && materialPackage.license === 'MIT', 'The bundled Material Icon Theme must preserve its real publisher, package identity and MIT license.');
requireCheck(materialContribution?.path === './dist/material-icons.json', 'The bundled Material Icon Theme contribution path is invalid.');
const materialExtensionRoot = path.join(source, 'extensions', 'material-icon-theme');
for (const dependencyField of ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies', 'bundleDependencies']) {
  requireCheck(!materialPackage[dependencyField] || Object.keys(materialPackage[dependencyField]).length === 0, 'The packaged Material Icon Theme must not declare external npm runtime dependencies (' + dependencyField + ').');
}
const materialEsbuildConfig = await fs.readFile(path.join(root, 'upstream', 'material-icon-theme', 'build', 'esbuild.config.ts'), 'utf8');
const materialDesktopBundle = await fs.readFile(path.join(materialExtensionRoot, 'dist', 'extension', 'desktop', 'extension.cjs'), 'utf8');
requireCheck(
  /bundle:\s*true/.test(materialEsbuildConfig) &&
  /external:\s*\[\s*['"]vscode['"]\s*\]/.test(materialEsbuildConfig) &&
  !/external:\s*\[[^\]]*['"]chroma-js['"]/.test(materialEsbuildConfig),
  'The Material Icon Theme build must bundle chroma-js rather than externalize it.'
);
requireCheck(
  !/require\s*\(\s*['"]chroma-js['"]\s*\)/.test(materialDesktopBundle) &&
  !/from\s+['"]chroma-js['"]/.test(materialDesktopBundle) &&
  !/import\s*\(\s*['"]chroma-js['"]\s*\)/.test(materialDesktopBundle),
  'The packaged Material Icon Theme desktop bundle must not require a separate chroma-js installation.'
);
const materialIconCount = (await fs.readdir(path.join(materialExtensionRoot, 'icons'))).filter(name => name.endsWith('.svg')).length;
requireCheck(materialIconCount >= 800, 'The built-in Material Icon Theme must include the full SVG icon collection.');
let parsedMaterialIconManifest = null;
try {
  parsedMaterialIconManifest = JSON.parse(materialIconManifest);
} catch (error) {
  requireCheck(false, 'The built-in Material Icon Theme manifest must be valid JSON: ' + (error instanceof Error ? error.message : String(error)));
}
const materialManifest = parsedMaterialIconManifest ?? {};
const iconDefinitions = materialManifest.iconDefinitions ?? {};
requireCheck(Object.keys(iconDefinitions).length >= 500, 'The built-in Material Icon Theme manifest is missing its file/folder icon definitions.');
requireCheck(!!materialManifest.fileExtensions?.go && !!materialManifest.fileExtensions?.sql && !!materialManifest.fileNames?.['go.mod'], 'The default icon manifest must cover Go, SQL and Go module files.');
requireCheck(!!materialManifest.fileNames?.dockerfile && !!materialManifest.fileExtensions?.rb && !!materialManifest.folderNames?.['.git'], 'The default icon manifest must cover Docker, Ruby and Git folders.');
const materialIconPathEntries = Object.values(iconDefinitions)
  .map(definition => definition?.iconPath)
  .filter(relativeIconPath => typeof relativeIconPath === 'string' && relativeIconPath.length > 0);
const materialManifestDirectory = path.dirname(path.join(materialExtensionRoot, 'dist', 'material-icons.json'));
const materialIconPathChecks = await Promise.all(materialIconPathEntries.map(async relativeIconPath => {
  const resolvedIconPath = path.resolve(materialManifestDirectory, relativeIconPath);
  const relativeToExtension = path.relative(materialExtensionRoot, resolvedIconPath);
  const escapesExtension = relativeToExtension === '..'
    || relativeToExtension.startsWith('..' + path.sep)
    || path.isAbsolute(relativeToExtension);
  if (escapesExtension) return false;
  try { return (await fs.stat(resolvedIconPath)).isFile(); } catch { return false; }
}));
requireCheck(materialIconPathEntries.length > 500 && materialIconPathChecks.length === materialIconPathEntries.length && materialIconPathChecks.every(Boolean), 'Every built-in Material Icon Theme manifest path must resolve to a packaged local SVG asset.');
const materialThemeLicense = await fs.readFile(path.join(materialExtensionRoot, 'LICENSE'), 'utf8');
requireCheck(materialThemeLicense.includes('The MIT License (MIT)') && materialThemeLicense.includes('Material Extensions'), 'The bundled icon theme must retain its upstream MIT copyright and license text.');
const materialRuntimeSource = await Promise.all([
  fs.readFile(path.join(root, 'upstream', 'material-icon-theme', 'src', 'extension', 'desktop', 'extension.ts'), 'utf8'),
  fs.readFile(path.join(root, 'upstream', 'material-icon-theme', 'src', 'extension', 'tools', 'changeDetection.ts'), 'utf8')
]).then(parts => parts.join(String.fromCharCode(10)));
requireCheck(!/\bfetch\s*\(|\baxios\b|https?:\/\//i.test(materialRuntimeSource), 'The bundled Material Icon Theme activation/configuration code must not introduce an external network request path.');

requireCheck(/export function getTelemetryLevel\([^]*?return TelemetryLevel\.NONE;/.test(telemetryUtils), 'Telemetry gate must always return NONE.');
requireCheck(/export function supportsTelemetry\([^]*?return false;/.test(telemetryUtils), 'Telemetry collector creation must be disabled in both built and development modes.');
requireCheck(!metricsService.includes('posthog-node') && !metricsService.includes('client.capture('), 'Product analytics service must be a no-op.');
requireCheck(!updateService.includes('fetch(') && !updateService.includes('checkForUpdates('), 'Product-owned update checker must not make network requests.');
requireCheck(!contribution.includes("import './metricsPollService.js'"), 'Product metrics poller must not be registered.');
requireCheck(!contribution.includes("import './voidUpdateActions.js'"), 'Product updater UI must not be registered.');

requireCheck(!aiDispatch.includes('localOnlyProviders'), 'The agentic AI provider flow must not be restricted to local providers.');
requireCheck(!aiDispatch.includes('mcpTools: undefined'), 'MCP tool context must not be forcibly removed from AI requests.');
requireCheck(!aiImplementation.includes('assertLoopbackEndpoint'), 'Cloud and custom AI provider endpoints must remain configurable.');
requireCheck(!mcpChannel.includes('MCP servers and tools are disabled'), 'MCP server and tool execution must remain available.');
requireCheck(aiDispatch.includes('mcpTools })'), 'Agentic AI requests must retain MCP tool context.');
requireCheck(mcpChannel.includes("command === 'callTool'") && mcpChannel.includes('_refreshMCPServers'), 'MCP server discovery and tool calling must remain available.');
requireCheck(/autoApprove: \{\}/.test(providerSettings), 'Built-in edit/terminal/MCP auto-approval must be off by default.');
requireCheck(/autoAcceptLLMChanges: false/.test(providerSettings), 'AI-generated code changes must not auto-accept by default.');

requireCheck(workspaceTrust.includes("return typeof enabled === 'boolean' ? enabled : true;"), 'Workspace Trust must fail closed for missing or non-boolean settings.');
requireCheck(workspaceTrustTest.includes('workspace trust stays enabled when the setting value is missing or not a boolean'), 'Workspace Trust regression test is missing.');
requireCheck(encryptionMain.includes('private async assertSecureStorageAvailable()'), 'Encrypted provider credentials must require a verified OS keyring.');
requireCheck((encryptionMain.match(/await this\.assertSecureStorageAvailable\(\)/g) ?? []).length >= 2, 'Credential encryption and decryption must both require secure storage.');
requireCheck(encryptionMain.includes('KnownStorageProvider.kwallet6') && encryptionMain.includes('KnownStorageProvider.gnomeLibsecret'), 'Linux must allow only supported OS keyring backends.');
requireCheck(!encryptionMain.includes('setUsePlainTextEncryption(true)'), 'Linux must not force basic/plain-text credential storage.');
requireCheck(!encryptionMain.includes('PasswordStoreCLIOption'), 'Basic password-store fallback must not be imported.');
requireCheck(!encryptionMain.includes('app.commandLine.getSwitchValue'), 'Linux must not force the basic password-store command-line setting.');
requireCheck(!encryptionMain.includes('safeStorage.setUsePlainTextEncryption('), 'The application must not enable the plain-text safe-storage backend.');
requireCheck(!encryptionMain.includes('PasswordStoreCLIOption') && !encryptionMain.includes('app.commandLine'), 'The Linux basic password-store fallback must be removed entirely.');
requireCheck(!encryptionMain.includes('setUsePlainTextEncryption(usePlainText: boolean)'), 'The custom Electron plain-text backend must not be exposed.');


requireCheck(encryptionMain.includes('Plain-text credential storage is disabled'), 'Plain-text credential storage must be explicitly blocked.');



requireCheck(/'update\.mode': \{[^]*?default: 'none'/.test(updateConfig), 'Product automatic update checks must default off.');
requireCheck(/'extensions\.autoUpdate': \{[^]*?default: false/.test(extensionConfig), 'Extension auto-update must default off.');
requireCheck(/'extensions\.autoCheckUpdates': \{[^]*?default: false/.test(extensionConfig), 'Background extension update checks must default off.');
requireCheck(/autoRefreshModels: false/.test(providerSettings), 'Background model discovery must default off.');
requireCheck(onboarding.includes(`const tabNames = ['Free', 'Paid', 'Local'] as const;`), 'All original AI provider setup tabs must remain available.');
requireCheck(onboarding.includes("['anthropic', 'openAI', 'gemini', 'openRouter']"), 'Cloud AI provider setup options must remain available.');
requireCheck(settings.includes('nonlocalProviderNames'), 'Cloud AI provider settings must remain available.');

requireCheck(welcome.includes('Code. Build. Innovate.'), 'V-Pen Welcome tagline is missing.');
requireCheck(welcomeCss.includes('V-Pen Welcome page branding:'), 'V-Pen Welcome page logo styling is missing.');

const windowsBuildScript = await fs.readFile(path.join(root, 'build.ps1'), 'utf8');
requireCheck(
  windowsBuildScript.includes('npm_package_config_node_gyp_msvs_version = "2022"') &&
  windowsBuildScript.includes("new Finder({ major: 20 }, requestedVersion).findVisualStudio()") &&
  windowsBuildScript.includes("process.env.NODE_GYP_NULL_LOGGER = '1';") &&
  windowsBuildScript.includes("NODE_GYP_PREFLIGHT_ERROR:"),

  'The Windows build must pin node-gyp to VS2022 and verify the selected Visual Studio instance before native compilation.'
);
requireCheck(
  windowsBuildScript.includes("info.versionYear !== 2022") &&
  windowsBuildScript.includes("info.toolset !== 'v143'") &&
  windowsBuildScript.includes("!info.msBuild || !info.sdk"),
  'The Windows build must require the VS2022 v143 toolset, MSBuild, and a detected Windows SDK before compilation.'
);
requireCheck(
  windowsBuildScript.includes('lib\\spectre\\x64') &&
  windowsBuildScript.includes('Get-ChildItem -LiteralPath $spectreLibraryDirectory -Filter "*.lib" -File'),
  'The Windows build must verify that x64 Spectre-mitigated libraries exist before compiling native addons.'
);

const licenseRtfPath = path.join(source, 'LICENSE.rtf');
const licenseRtf = await fs.readFile(licenseRtfPath, 'ascii');
requireCheck(licenseRtf.startsWith('{' + String.fromCharCode(92) + 'rtf1' + String.fromCharCode(92) + 'ansi'), 'The installer license must be a valid RTF document.');


const firstPartyLicense = await fs.readFile(path.join(root, 'LICENSE'), 'utf8');
requireCheck(firstPartyLicense.includes('V-PEN PROPRIETARY COMMERCIAL SOURCE-AVAILABLE LICENSE'), 'The first-party commercial source-available license is missing.');
requireCheck(firstPartyLicense.includes('Third-party components are not relicensed'), 'The first-party license must preserve independent third-party component licenses.');
const firewallEnable = await fs.readFile(path.join(root, 'scripts', 'enable-vpen-firewall.ps1'), 'utf8');
const firewallDisable = await fs.readFile(path.join(root, 'scripts', 'disable-vpen-firewall.ps1'), 'utf8');
requireCheck(firewallEnable.includes('V-Pen Application Firewall') && firewallEnable.includes('New-NetFirewallRule'), 'The per-application Windows firewall setup is missing.');
requireCheck(firewallEnable.includes('0.0.0.0-126.255.255.255') && firewallEnable.includes('128.0.0.0-255.255.255.255') && firewallEnable.includes('::2-ffff:'), 'The application firewall must exclude IPv4 127.0.0.0/8 and IPv6 ::1 loopback destinations.');
requireCheck(firewallEnable.includes('AdditionalExecutablePath'), 'The application firewall must document coverage for dedicated external runtimes.');
requireCheck(firewallDisable.includes('VPen.AppEgress.') && firewallDisable.includes('Remove-NetFirewallRule'), 'The per-application firewall must have a reversible cleanup script.');

const brand = await fs.readFile(brandPath);
requireCheck(brand.length > 1024 && brand.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'assets/brand.png is not a valid PNG file.');
const welcomeLogoDataUri = 'data:image/png;base64,' + brand.toString('base64');
requireCheck(welcome.includes(`src: '${welcomeLogoDataUri}'`) && welcome.includes('img.vpen-welcome-brand-logo'), 'Welcome page header must embed and display the exact supplied V-Pen artwork.');
requireCheck(welcomeCss.includes(`background-image: url('${welcomeLogoDataUri}');`), 'Welcome page tab icon must also use the supplied V-Pen artwork.');
requireCheck(welcomeCss.includes('.header > img.vpen-welcome-brand-logo'), 'Welcome page must style the explicit V-Pen brand image, not an upstream product icon.');
const logoFiles = [
  'src/vs/workbench/browser/media/void-icon-sm.png',
  'src/vs/workbench/browser/parts/editor/media/void_cube_noshadow.png',
  'src/vs/workbench/browser/parts/editor/media/slice_of_void.png',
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
const brandIco = await fs.readFile(path.join(root, 'assets', 'brand.ico'));
for (const relativePath of [
  'resources/win32/code.ico',
  'resources/win32/default.ico',
  'void_icons/code.ico',
  'resources/server/favicon.ico'
]) {
  const icon = await fs.readFile(path.join(source, relativePath));
  requireCheck(icon.equals(brandIco), 'Product ICO must use the generated V-Pen application icon: ' + relativePath);
}
const appImagePng = await fs.readFile(path.join(source, 'scripts', 'appimage', 'void.png'));
const serverPng192 = await fs.readFile(path.join(source, 'resources', 'server', 'code-192.png'));
const serverPng512 = await fs.readFile(path.join(source, 'resources', 'server', 'code-512.png'));
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const hasPngSize = (buffer, width, height) => buffer.length > 24 && buffer.subarray(0, 8).equals(pngSignature) && buffer.readUInt32BE(16) === width && buffer.readUInt32BE(20) === height;
requireCheck(hasPngSize(appImagePng, 512, 512), 'AppImage icon must be a 512x512 V-Pen PNG.');
requireCheck(hasPngSize(serverPng192, 192, 192), 'Web/server 192px icon must be generated from V-Pen artwork.');
requireCheck(hasPngSize(serverPng512, 512, 512), 'Web/server 512px icon must be generated from V-Pen artwork.');
const darwinIcon = await fs.readFile(path.join(source, 'resources', 'darwin', 'code.icns'));
requireCheck(darwinIcon.length > 1024 && darwinIcon.subarray(0, 4).toString('ascii') === 'icns' && darwinIcon.readUInt32BE(4) === darwinIcon.length, 'macOS application icon must be a valid generated ICNS container.');

const brandAssetPreparation = await fs.readFile(path.join(root, 'scripts', 'prepare-brand-assets.ps1'), 'utf8');
requireCheck(
  brandAssetPreparation.includes('Get-ScaledPngBytes -BaseBitmap $canvas -Size 192') &&
  brandAssetPreparation.includes('Get-ScaledPngBytes -BaseBitmap $canvas -Size 512') &&
  brandAssetPreparation.includes('(Join-Path $appImageDirectory "void.png")'),
  'AppImage and web/server scaled icons must be generated from the supplied assets/brand.png source.'
);

// Recursively inspect app-owned image resources whose filenames identify them
// as old Void/cube artwork. The third-party extension tree is intentionally
// excluded so language/file icons and provider logos are not modified.
const logoAssetRoots = [
  'src/vs/workbench/browser',
  'src/vs/workbench/contrib/void',
  'src/vs/workbench/contrib/welcomeGettingStarted',
  'resources/win32',
  'resources/linux',
  'resources/server',
  'resources/darwin',
  'scripts/appimage',
  'void_icons'
];
const legacyLogoFilename = /(?:void|cube|cubecircled|slice[_-]?of[_-]?void|logo[_-]?cube)/i;
const generatedBrandRasterPaths = new Set([
  'scripts/appimage/void.png',
  'resources/server/code-192.png',
  'resources/server/code-512.png'
]);
const walkImageFiles = async directory => {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const found = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', '.git', 'out', 'dist', '.build'].includes(entry.name)) {
        found.push(...await walkImageFiles(absolute));
      }
    } else if (entry.isFile() && /\.(?:png|ico|svg|icns|bmp|jpe?g|webp)$/i.test(entry.name) && legacyLogoFilename.test(entry.name)) {
      found.push(absolute);
    }
  }
  return found;
};
const discoveredLegacyLogoAssets = [];
for (const relativeRoot of logoAssetRoots) {
  discoveredLegacyLogoAssets.push(...await walkImageFiles(path.join(source, relativeRoot)));
}
for (const absolutePath of discoveredLegacyLogoAssets) {
  const relativePath = path.relative(source, absolutePath).split(path.sep).join('/');
  if (generatedBrandRasterPaths.has(relativePath)) continue;
  const extension = path.extname(absolutePath).toLowerCase();
  const asset = await fs.readFile(absolutePath);
  if (extension === '.png') {
    requireCheck(asset.equals(brand), 'Legacy-named product PNG must be replaced by assets/brand.png: ' + relativePath);
  } else if (extension === '.ico') {
    requireCheck(asset.equals(brandIco), 'Legacy-named product ICO must be replaced by assets/brand.ico: ' + relativePath);
  } else if (extension === '.svg') {
    requireCheck(asset.toString('utf8').includes(brandDataUri), 'Legacy-named product SVG must embed the supplied V-Pen artwork: ' + relativePath);
  } else if (extension === '.icns') {
    requireCheck(asset.length > 1024 && asset.subarray(0, 4).toString('ascii') === 'icns' && asset.readUInt32BE(4) === asset.length, 'Legacy-named product ICNS must be a valid generated V-Pen icon: ' + relativePath);
  } else if (extension === '.bmp') {
    requireCheck(asset.length > 1024 && asset.subarray(0, 2).toString('ascii') === 'BM', 'Legacy-named product BMP must be generated from V-Pen artwork: ' + relativePath);
  } else {
    requireCheck(false, 'Unhandled legacy-named product artwork format remains: ' + relativePath);
  }
}
console.log(`Audited ${discoveredLegacyLogoAssets.length} legacy-named image assets in app-owned UI/resource folders.`);

const workbenchSvg = await read('src/vs/workbench/browser/media/code-icon.svg');
requireCheck(workbenchSvg.includes('data:image/png;base64,' + brand.toString('base64')), 'Workbench product mark does not embed the supplied artwork.');
const letterpressVariants = ['dark', 'light', 'hcDark', 'hcLight'];
for (const variant of letterpressVariants) {
  const svg = await read(`src/vs/workbench/browser/parts/editor/media/letterpress-${variant}.svg`);
  requireCheck(svg.includes('data:image/png;base64,' + brand.toString('base64')), `The ${variant} editor watermark fallback must use the supplied V-Pen artwork.`);
}
const feedbackMatch = telemetryService.match(/'telemetry\.feedback\.enabled': \{[^]*?default: (true|false)/);
requireCheck(feedbackMatch?.[1] === 'false', 'Telemetry feedback/survey UI must default off.');

if (failures.length) {
  console.error('V-Pen privacy/branding verification FAILED:');
  for (const failure of failures) console.error(' - ' + failure);
  process.exitCode = 1;
} else {
  console.log('V-Pen privacy/branding verification passed.');
  console.log('Verified: no product telemetry, Open VSX marketplace, full agentic AI providers, MCP workflow, update-safe defaults, and supplied application/Welcome logos.');
}
