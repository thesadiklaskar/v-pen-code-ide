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
const shellName = displayName === 'V-Pen'
  ? 'V-&Pen'
  : (displayName.length > 1 ? `${displayName[0]}&${displayName.slice(1)}` : displayName);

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
  licenseName: 'Proprietary Commercial Source-Available License',
  licenseFileName: 'LICENSE.rtf',
  licenseName: 'Proprietary Commercial Source-Available License',
  licenseFileName: 'LICENSE.rtf',
  licenseUrl: 'https://github.com/WorkRCS/Voidpen/blob/main/LICENSE',
  serverLicenseUrl: 'https://github.com/WorkRCS/Voidpen/blob/main/LICENSE',
  reportIssueUrl: `${website}/issues/new`,
  linkProtectionTrustedDomains: [website, 'https://github.com/WorkRCS/Voidpen', 'https://open-vsx.org'],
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
  // Open VSX is the compatible extension registry for this fork.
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
// npm 11 exposes this package config as npm_package_config_node_gyp_msvs_version
// to native lifecycle scripts. node-gyp 12 reads it without the deprecated
// npm_config_msvs_version environment setting.
packageJson.config = {
  ...(packageJson.config ?? {}),
  node_gyp_msvs_version: '2022'
};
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
  'src/vs/workbench/browser/parts/editor/media/void_cube_noshadow.png',
  'src/vs/workbench/browser/parts/editor/media/slice_of_void.png',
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

// Bundle the pinned third-party Material Icon Theme as a built-in extension.
// Users get the full file/folder icon set without downloading an extension.
const materialThemeSource = path.join(root, 'upstream', 'material-icon-theme');
const materialThemeTarget = path.join(source, 'extensions', 'material-icon-theme');
const materialPackage = JSON.parse(await fs.readFile(path.join(materialThemeSource, 'package.json'), 'utf8'));
if (materialPackage.name !== 'material-icon-theme' || materialPackage.publisher !== 'PKief' || materialPackage.license !== 'MIT') {
  throw new Error('The pinned Material Icon Theme package identity or MIT license did not match the expected upstream.');
}
const materialIconTheme = materialPackage.contributes?.iconThemes?.find(theme => theme.id === 'material-icon-theme');
if (!materialIconTheme || materialIconTheme.path !== './dist/material-icons.json') {
  throw new Error('The pinned Material Icon Theme manifest does not contain the expected icon theme contribution.');
}
const materialSourceIcons = (await fs.readdir(path.join(materialThemeSource, 'icons'))).filter(name => name.endsWith('.svg'));
if (materialSourceIcons.length < 800) {
  throw new Error(`The bundled Material Icon Theme contains only ${materialSourceIcons.length} SVG files; expected at least 800.`);
}
const materialDistManifest = path.join(materialThemeSource, 'dist', 'material-icons.json');
const materialDistDesktop = path.join(materialThemeSource, 'dist', 'extension', 'desktop', 'extension.cjs');
const materialDistWeb = path.join(materialThemeSource, 'dist', 'extension', 'web', 'extension.cjs');
for (const requiredPath of [materialDistManifest, materialDistDesktop, materialDistWeb, path.join(materialThemeSource, 'LICENSE'), path.join(materialThemeSource, 'build', 'esbuild.config.ts')]) {
  await fs.access(requiredPath).catch(() => { throw new Error(`The Material Icon Theme build output is missing: ${path.relative(root, requiredPath)}`); });
}

// The upstream extension bundles its runtime dependencies (including chroma-js)
// into dist/extension/*.cjs. Keep the extension manifest free of install-time
// dependencies so VS Code's npm-list packaging check does not look for a
// node_modules tree that is intentionally not shipped.
const materialEsbuildConfig = await fs.readFile(path.join(materialThemeSource, 'build', 'esbuild.config.ts'), 'utf8');
if (!/bundle:\s*true/.test(materialEsbuildConfig) ||
    !/external:\s*\[\s*['"]vscode['"]\s*\]/.test(materialEsbuildConfig) ||
    /external:\s*\[[^\]]*['"]chroma-js['"]/.test(materialEsbuildConfig)) {
  throw new Error('Material Icon Theme runtime dependencies are no longer fully bundled; review its esbuild configuration before packaging.');
}
const materialDesktopBundle = await fs.readFile(materialDistDesktop, 'utf8');
if (/require\s*\(\s*['"]chroma-js['"]\s*\)/.test(materialDesktopBundle) ||
    /from\s+['"]chroma-js['"]/.test(materialDesktopBundle)) {
  throw new Error('The Material Icon Theme desktop bundle still imports chroma-js externally.');
}

const bundledMaterialPackage = { ...materialPackage };
delete bundledMaterialPackage.dependencies;
delete bundledMaterialPackage.devDependencies;
delete bundledMaterialPackage.optionalDependencies;
delete bundledMaterialPackage.peerDependencies;
delete bundledMaterialPackage.peerDependenciesMeta;
delete bundledMaterialPackage.bundledDependencies;
delete bundledMaterialPackage.bundleDependencies;
delete bundledMaterialPackage.scripts;
delete bundledMaterialPackage.allowScripts;

await fs.rm(materialThemeTarget, { recursive: true, force: true });
await fs.mkdir(materialThemeTarget, { recursive: true });
for (const filename of await fs.readdir(materialThemeSource)) {
  if (filename === 'package.json') {
    await fs.writeFile(path.join(materialThemeTarget, filename), JSON.stringify(bundledMaterialPackage, null, 2) + String.fromCharCode(10));
  } else if (filename === 'LICENSE' || filename === 'logo.png' || /^package\.nls(?:\..+)?\.json$/.test(filename)) {
    await fs.copyFile(path.join(materialThemeSource, filename), path.join(materialThemeTarget, filename));
  }
}
await fs.cp(path.join(materialThemeSource, 'icons'), path.join(materialThemeTarget, 'icons'), { recursive: true });
await fs.cp(path.join(materialThemeSource, 'dist'), path.join(materialThemeTarget, 'dist'), { recursive: true });

// Set the built-in Material Icon Theme as the workbench default.
const commonThemeServicePath = path.join(source, 'src', 'vs', 'workbench', 'services', 'themes', 'common', 'workbenchThemeService.ts');
let commonThemeService = await fs.readFile(commonThemeServicePath, 'utf8');
const previousThemeDefault = "FILE_ICON_THEME = 'vs-seti',";
if (commonThemeService.includes(previousThemeDefault)) {
  commonThemeService = commonThemeService.replace(previousThemeDefault, "FILE_ICON_THEME = 'material-icon-theme',");
} else if (!commonThemeService.includes("FILE_ICON_THEME = 'material-icon-theme',")) {
  throw new Error('Could not locate the default workbench file icon theme setting.');
}
await fs.writeFile(commonThemeServicePath, commonThemeService);

const browserThemeServicePath = path.join(source, 'src', 'vs', 'workbench', 'services', 'themes', 'browser', 'workbenchThemeService.ts');
let browserThemeService = await fs.readFile(browserThemeServicePath, 'utf8');
const previousThemeExtensionId = "const DEFAULT_FILE_ICON_THEME_ID = 'vscode.vscode-theme-seti-vs-seti';";
if (browserThemeService.includes(previousThemeExtensionId)) {
  browserThemeService = browserThemeService.replace(previousThemeExtensionId, "const DEFAULT_FILE_ICON_THEME_ID = 'pkief.material-icon-theme-material-icon-theme';");
} else if (!browserThemeService.includes("const DEFAULT_FILE_ICON_THEME_ID = 'pkief.material-icon-theme-material-icon-theme';")) {
  throw new Error('Could not locate the default file icon theme extension ID.');
}
await fs.writeFile(browserThemeServicePath, browserThemeService);

// Embed the same local artwork in the workbench product mark SVG.
const workbenchLogoPath = path.join(source, 'src', 'vs', 'workbench', 'browser', 'media', 'code-icon.svg');
const logoData = (await fs.readFile(pngPath)).toString('base64');
await fs.writeFile(workbenchLogoPath,
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><image width="1024" height="1024" href="data:image/png;base64,${logoData}" /></svg>\n`);

// Replace the editor-group letterpress fallbacks in every theme variant as well.
const editorLetterpressDir = path.join(source, 'src', 'vs', 'workbench', 'browser', 'parts', 'editor', 'media');
const letterpressSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><image width="1024" height="1024" href="data:image/png;base64,${logoData}" /></svg>\n`;
for (const variant of ['dark', 'light', 'hcDark', 'hcLight']) {
  await fs.writeFile(path.join(editorLetterpressDir, `letterpress-${variant}.svg`), letterpressSvg);
}

// Force the actual V-Pen logo into every editor watermark and the onboarding
// VoidIcon surface. Do not rely on a stale upstream cube PNG or CSS cache.
const editorWatermarkCssPath = path.join(editorLetterpressDir, 'editorgroupview.css');
let editorWatermarkCss = await fs.readFile(editorWatermarkCssPath, 'utf8');
const legacyVoidArtworkRule = "background-image: url('./void_cube_noshadow.png');";
const brandedVoidArtworkRule = `background-image: url('data:image/png;base64,${logoData}'); /* V-Pen supplied brand artwork */`;
if (editorWatermarkCss.includes(legacyVoidArtworkRule)) {
  editorWatermarkCss = editorWatermarkCss.replaceAll(legacyVoidArtworkRule, brandedVoidArtworkRule);
} else if (!editorWatermarkCss.includes(brandedVoidArtworkRule)) {
  throw new Error('Could not find the editor watermark artwork rule to replace the old Void cube with the supplied V-Pen logo.');
}
await fs.writeFile(editorWatermarkCssPath, editorWatermarkCss);

// The onboarding component shares this CSS class. Also give it the logo as
// an inline image style so its identity does not depend on a theme stylesheet.
const onboardingLogoPath = path.join(source, 'src', 'vs', 'workbench', 'contrib', 'void', 'browser', 'react', 'src', 'void-onboarding', 'VoidOnboarding.tsx');
let onboardingLogoSource = await fs.readFile(onboardingLogoPath, 'utf8');
const legacyOnboardingLogo = "return <div ref={divRef} className='@@void-void-icon' />";
const brandedOnboardingLogo = `return <div ref={divRef} className='@@void-void-icon' style={{ backgroundImage: "url('data:image/png;base64,${logoData}')" }} />`;
if (onboardingLogoSource.includes(legacyOnboardingLogo)) {
  onboardingLogoSource = onboardingLogoSource.replace(legacyOnboardingLogo, brandedOnboardingLogo);
} else if (!onboardingLogoSource.includes(brandedOnboardingLogo)) {
  throw new Error('Could not find the onboarding VoidIcon component to apply the supplied V-Pen logo.');
}
await fs.writeFile(onboardingLogoPath, onboardingLogoSource);

// Preserve the authored V-Pen colors in both light and dark themes. The old
// Void cube needed inversion on light backgrounds; the supplied brand mark does not.
// Match upstream source independent of Windows CRLF vs Unix LF and indentation.
const legacyThemeModePattern = /^([ \t]*)const theme = themeService\.getColorTheme\(\)\.type\r?\n\1const isDark = theme === ColorScheme\.DARK \|\| theme === ColorScheme\.HIGH_CONTRAST_DARK\r?\n/m;
const brandedThemeModeComment = 'Preserve the supplied V-Pen logo colors in every editor theme.';
const onboardingNewline = onboardingLogoSource.includes('\r\n') ? '\r\n' : '\n';
if (legacyThemeModePattern.test(onboardingLogoSource)) {
  onboardingLogoSource = onboardingLogoSource.replace(
    legacyThemeModePattern,
    (_match, indentation) => indentation + '// ' + brandedThemeModeComment + onboardingNewline
  );
} else if (!onboardingLogoSource.includes(brandedThemeModeComment)) {
  throw new Error('Could not find the upstream theme-mode lines in the onboarding logo component.');
}
onboardingLogoSource = onboardingLogoSource.replace(
  "divRef.current.style.opacity = '50%'",
  "divRef.current.style.opacity = '100%'"
);
onboardingLogoSource = onboardingLogoSource.replace(
  "divRef.current.style.filter = isDark ? '' : 'invert(1)' //brightness(.5)",
  "divRef.current.style.filter = 'none' // preserve V-Pen brand colors"
);
if (!onboardingLogoSource.includes("divRef.current.style.opacity = '100%'") ||
    !onboardingLogoSource.includes("divRef.current.style.filter = 'none' // preserve V-Pen brand colors")) {
  throw new Error('The onboarding logo must remain full-opacity and must not be color-inverted.');
}
onboardingLogoSource = onboardingLogoSource.replace(
  /^import \{ ColorScheme \} from ['"][^'"]+['"];\r?\n/m,
  ''
);
await fs.writeFile(onboardingLogoPath, onboardingLogoSource);

// Sweep product-owned UI/resource directories for any additional legacy cube or
// Void-logo raster assets not covered by the explicit compatibility filenames.
// The Material Icon Theme and other extension assets are intentionally excluded.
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
  const absoluteRoot = path.join(source, relativeRoot);
  discoveredLegacyLogoAssets.push(...await walkImageFiles(absoluteRoot));
}
const brandedProductSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><image width="1024" height="1024" href="data:image/png;base64,${logoData}" /></svg>\n`;
for (const absolutePath of discoveredLegacyLogoAssets) {
  const relativePath = path.relative(source, absolutePath).split(path.sep).join('/');
  if (generatedBrandRasterPaths.has(relativePath)) continue;
  const extension = path.extname(absolutePath).toLowerCase();
  if (extension === '.png') {
    await fs.copyFile(pngPath, absolutePath);
  } else if (extension === '.ico') {
    await fs.copyFile(iconPath, absolutePath);
  } else if (extension === '.svg') {
    await fs.writeFile(absolutePath, brandedProductSvg);
  } else if (extension === '.icns') {
    const generatedIcns = path.join(source, 'resources', 'darwin', 'code.icns');
    if (absolutePath !== generatedIcns) {
      await fs.copyFile(generatedIcns, absolutePath);
    }
  } else if (extension === '.bmp') {
    const generatedInstallerBitmap = path.join(source, 'resources', 'win32', 'inno-brand.bmp');
    await fs.copyFile(generatedInstallerBitmap, absolutePath);
  } else {
    throw new Error(`Found an unhandled legacy product-logo image format: ${relativePath}`);
  }
}
console.log(`Audited ${discoveredLegacyLogoAssets.length} legacy-named product image assets:`);
for (const absolutePath of discoveredLegacyLogoAssets) {
  console.log(' - ' + path.relative(source, absolutePath).split(path.sep).join('/'));
}




const firstPartyLicense = await fs.readFile(path.join(root, 'LICENSE'), 'utf8');
const rtfSlash = String.fromCharCode(92);
const escapeRtfText = value => value
  .replaceAll(rtfSlash, rtfSlash + rtfSlash)
  .replaceAll('{', rtfSlash + '{')
  .replaceAll('}', rtfSlash + '}')
  .split(String.fromCharCode(10))
  .map(line => (line.endsWith(String.fromCharCode(13)) ? line.slice(0, -1) : line) + rtfSlash + 'par')
  .join(String.fromCharCode(10));
const licenseRtf = [
  '{' + rtfSlash + 'rtf1' + rtfSlash + 'ansi' + rtfSlash + 'deff0',
  '{' + rtfSlash + 'fonttbl{' + rtfSlash + 'f0' + rtfSlash + 'fswiss Arial;}}',
  rtfSlash + 'viewkind4' + rtfSlash + 'uc1' + rtfSlash + 'f0' + rtfSlash + 'fs20',
  escapeRtfText(firstPartyLicense),
  '}'
].join(String.fromCharCode(10));
await fs.writeFile(path.join(source, 'LICENSE.rtf'), licenseRtf, 'ascii');

const setupPath = path.join(source, 'build', 'win32', 'code.iss');
let setup = await fs.readFile(setupPath, 'utf8');
const replaceLine = (text, key, value) => text.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`);
setup = replaceLine(setup, 'AppPublisher', publisher);
setup = replaceLine(setup, 'AppPublisherURL', website);
setup = replaceLine(setup, 'AppSupportURL', website);
setup = replaceLine(setup, 'AppUpdatesURL', website);
// Preserve the semicolon separator before the per-language LicenseFile parameter.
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
await fs.writeFile(gulpPath, gulpSource);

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
const supportsTelemetryStart = telemetry.indexOf('export function supportsTelemetry(');
const supportsTelemetryEnd = telemetry.indexOf(String.fromCharCode(10) + '}', supportsTelemetryStart) + 2;
if (supportsTelemetryStart < 0 || supportsTelemetryEnd < 2) {
  throw new Error('Could not locate the telemetry capability gate in the upstream source.');
}
telemetry = telemetry.slice(0, supportsTelemetryStart) + `export function supportsTelemetry(_productService: IProductService, _environmentService: IEnvironmentService): boolean {
  // V-Pen never creates a product telemetry collector or outbound telemetry appender.
  return false;
}` + telemetry.slice(supportsTelemetryEnd);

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

// Keep web/PWA branding and platform launchers aligned with the desktop product identity.
const serverManifestPath = path.join(source, 'resources', 'server', 'manifest.json');
const serverManifest = JSON.parse(await fs.readFile(serverManifestPath, 'utf8'));
serverManifest.name = displayName;
serverManifest.short_name = displayName;
await fs.writeFile(serverManifestPath, `${JSON.stringify(serverManifest, null, String.fromCharCode(9))}${String.fromCharCode(10)}`);
await fs.copyFile(iconPath, path.join(source, 'resources', 'server', 'favicon.ico'));

await patchVisibleCopy('resources/linux/code.desktop', [
  ['Comment=Code Editing. Redefined.', 'Comment=AI-powered code editor.'],
  ['Keywords=vscode;', `Keywords=${slug};development;code;`]
]);
await patchVisibleCopy('resources/linux/code-url-handler.desktop', [
  ['Comment=Code Editing. Redefined.', 'Comment=AI-powered code editor.'],
  ['Keywords=vscode;', `Keywords=${slug};development;code;`]
]);

await patchVisibleCopy('scripts/appimage/void.desktop', [
  ['Name=Void', `Name=${displayName}`],
  ['Comment=Open source AI code editor.', 'Comment=AI-powered code editor.'],
  ['StartupWMClass=Void', `StartupWMClass=${displayName}`],
  ['application/x-void-workspace', `application/x-${slug}-workspace`],
  ['Keywords=void;', `Keywords=${slug};development;code;`]
]);
await patchVisibleCopy('scripts/appimage/void-url-handler.desktop', [
  ['Name=Void - URL Handler', `Name=${displayName} - URL Handler`],
  ['Comment=Open source AI code editor.', 'Comment=AI-powered code editor.'],
  ['x-scheme-handler/void', `x-scheme-handler/${slug}`],
  ['Keywords=void;', `Keywords=${slug};development;code;`]
]);
await patchVisibleCopy('scripts/appimage/create_appimage.sh', [
  ['void-appimage-builder', `${slug}-appimage-builder`],
  ['Void-x86_64.AppImage', `${displayName}-x86_64.AppImage`],
  ['VoidApp.AppDir', `${slug}.AppDir`],
  ['Name=Void', `Name=${displayName}`],
  ['Comment=Open source AI code editor.', 'Comment=AI-powered code editor.'],
  ['StartupWMClass=Void', `StartupWMClass=${displayName}`],
  ['application/x-void-workspace', `application/x-${slug}-workspace`],
  ['x-scheme-handler/void', `x-scheme-handler/${slug}`],
  ['Keywords=void;', `Keywords=${slug};development;code;`]
]);
await patchVisibleCopy('scripts/appimage/create-appimage-old.sh', [
  ['Name=$APP_NAME', `Name=${displayName}`],
  ['Comment=Void Linux Application', `Comment=${displayName} AI code editor`],
  ['"${APP_NAME}-${APP_VERSION}-${ARCH}.AppImage"', `"${displayName}-\${APP_VERSION}-\${ARCH}.AppImage"`]
]);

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


await patchVisibleCopy('src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.ts', [
  ['"Editing evolved"', '"Code. Build. Innovate."']
]);

// Put the supplied V-Pen artwork directly in the Welcome header. This avoids
// depending on an upstream product icon alias or a CSS-relative asset URL.
const welcomeHeaderPath = path.join(source, 'src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.ts');
let welcomeHeaderSource = await fs.readFile(welcomeHeaderPath, 'utf8');
const welcomeHeaderAnchor = "\t\tconst header = $('.header', {},";
const welcomeLogoData = (await fs.readFile(pngPath)).toString('base64');
if (!welcomeHeaderSource.includes('vpen-welcome-brand-logo')) {
  if (!welcomeHeaderSource.includes(welcomeHeaderAnchor)) {
    throw new Error('Could not locate the Welcome page header for the supplied V-Pen logo.');
  }
  welcomeHeaderSource = welcomeHeaderSource.replace(
    welcomeHeaderAnchor,
    `${welcomeHeaderAnchor}\n\t\t\t$('img.vpen-welcome-brand-logo', { src: 'data:image/png;base64,${welcomeLogoData}', alt: '${displayName} logo' }),`
  );
}
await fs.writeFile(welcomeHeaderPath, welcomeHeaderSource);

const welcomeCssPath = path.join(source, 'src/vs/workbench/contrib/welcomeGettingStarted/browser/media/gettingStarted.css');
let welcomeCss = await fs.readFile(welcomeCssPath, 'utf8');
const upstreamWelcomeIconRule = "background-image: url('../../../../browser/media/void-icon-sm.png'); /* // Void */";
const inlineWelcomeIconRule = `background-image: url('data:image/png;base64,${welcomeLogoData}');`;
if (welcomeCss.includes(upstreamWelcomeIconRule)) {
  welcomeCss = welcomeCss.replace(upstreamWelcomeIconRule, inlineWelcomeIconRule);
} else if (!welcomeCss.includes(inlineWelcomeIconRule)) {
  throw new Error('Could not replace the upstream Welcome page tab icon with the supplied V-Pen artwork.');
}
const welcomeBrandCss = `
/* V-Pen Welcome page branding: supplied application icon, centered product name, subtle purple atmosphere. */
.monaco-workbench.vs-dark .part.editor > .content .gettingStartedContainer .gettingStartedSlideCategories > .gettingStartedCategoriesContainer {
  background:
    radial-gradient(ellipse at 76% 58%, rgba(108, 46, 255, 0.16), transparent 42%),
    radial-gradient(ellipse at 18% 88%, rgba(61, 44, 150, 0.14), transparent 44%);
}
.monaco-workbench .part.editor > .content .gettingStartedContainer .gettingStartedSlideCategories > .gettingStartedCategoriesContainer > .header {
  text-align: center;
  align-self: end;
  padding-bottom: 14px;
}
.monaco-workbench .part.editor > .content .gettingStartedContainer .gettingStartedSlideCategories > .gettingStartedCategoriesContainer > .header > img.vpen-welcome-brand-logo {
  display: block;
  width: 76px;
  height: 76px;
  margin: 0 auto 10px;
  object-fit: contain;
  filter: drop-shadow(0 0 18px rgba(126, 75, 255, 0.28));
}
.monaco-workbench .part.editor > .content .gettingStartedContainer .gettingStartedSlideCategories > .gettingStartedCategoriesContainer > .header h1.product-name {
  font-size: 3.15em;
  font-weight: 600;
  letter-spacing: -0.04em;
}
.monaco-workbench .part.editor > .content .gettingStartedContainer .gettingStartedSlideCategories > .gettingStartedCategoriesContainer > .header .subtitle {
  margin-top: 6px;
  font-size: 1.25em;
  opacity: 0.78;
}
`;
if (!welcomeCss.includes('V-Pen Welcome page branding:')) {
  welcomeCss += String.fromCharCode(10) + welcomeBrandCss;
}
await fs.writeFile(welcomeCssPath, welcomeCss);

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



const telemetrySettingsPath = path.join(source, 'src/vs/platform/telemetry/common/telemetryService.ts');
let telemetrySettings = await fs.readFile(telemetrySettingsPath, 'utf8');
const feedbackStart = telemetrySettings.indexOf("'telemetry.feedback.enabled':");
if (feedbackStart >= 0) {
  const feedbackEnd = telemetrySettings.indexOf(String.fromCharCode(10, 9, 9) + "},", feedbackStart);
  if (feedbackEnd > feedbackStart) {
    const feedbackBlock = telemetrySettings.slice(feedbackStart, feedbackEnd);
    telemetrySettings = telemetrySettings.slice(0, feedbackStart) +
      feedbackBlock.replace("default: true", "default: false") +
      telemetrySettings.slice(feedbackEnd);
  }
}
await fs.writeFile(telemetrySettingsPath, telemetrySettings);

const finalProduct = JSON.parse(await fs.readFile(productPath, 'utf8'));
finalProduct.linkProtectionTrustedDomains = [
  website,
  'https://github.com/WorkRCS/Voidpen',
  'https://open-vsx.org'
];
await fs.writeFile(productPath, `${JSON.stringify(finalProduct, null, String.fromCharCode(9))}${String.fromCharCode(10)}`);




const encryptionMainPath = path.join(source, 'src/vs/platform/encryption/electron-main/encryptionMainService.ts');
let encryptionMain = await fs.readFile(encryptionMainPath, 'utf8');
const encryptionMainEol = encryptionMain.includes('\r\n') ? '\r\n' : '\n';
encryptionMain = encryptionMain.replace(/\r\n/g, '\n');
const linuxPlaintextStart = encryptionMain.indexOf('// Void added this as a nice default for linux');
const constructorEnd = encryptionMain.indexOf('\n\t}\n\n\tasync encrypt', linuxPlaintextStart);
if (linuxPlaintextStart >= 0 && constructorEnd > linuxPlaintextStart) {
  encryptionMain = encryptionMain.slice(0, linuxPlaintextStart) + encryptionMain.slice(constructorEnd);
}
encryptionMain = encryptionMain.replace(
  "import { safeStorage as safeStorageElectron, app } from 'electron';",
  "import { safeStorage as safeStorageElectron } from 'electron';"
);
if (!encryptionMain.includes('private async assertSecureStorageAvailable()')) {
  const encryptAnchor = '\tasync encrypt(value: string): Promise<string> {';
  const secureMethod = [
    '\tprivate async assertSecureStorageAvailable(): Promise<void> {',
    '\t\tif (!safeStorage.isEncryptionAvailable()) {',
    "\t\t\tthrow new Error('Secure operating-system credential storage is unavailable. Configure Windows DPAPI, macOS Keychain, or a Linux Secret Service/KWallet backend before saving provider credentials. Plain-text credential storage is disabled.');",
    '\t\t}',
    '\t\tif (isLinux) {',
    '\t\t\tif (!safeStorage.getSelectedStorageBackend) {',
    "\t\t\t\tthrow new Error('V-Pen cannot verify the Linux credential-storage backend. Configure GNOME Keyring/libsecret or KWallet; plain-text storage is disabled.');",
    '\t\t\t}',
    '\t\t\tconst backend = safeStorage.getSelectedStorageBackend() as KnownStorageProvider;',
    '\t\t\tconst secureBackends = new Set<KnownStorageProvider>([',
    '\t\t\t\tKnownStorageProvider.gnomeAny,',
    '\t\t\t\tKnownStorageProvider.gnomeLibsecret,',
    '\t\t\t\tKnownStorageProvider.gnomeKeyring,',
    '\t\t\t\tKnownStorageProvider.kwallet,',
    '\t\t\t\tKnownStorageProvider.kwallet5,',
    '\t\t\t\tKnownStorageProvider.kwallet6',
    '\t\t\t]);',
    '\t\t\tif (!secureBackends.has(backend)) {',
    "\t\t\t\tthrow new Error('The selected Linux credential-storage backend is not an approved secure keyring. Configure GNOME Keyring/libsecret or KWallet.');",
    '\t\t\t}',
    '\t\t}',
    '\t}',
    ''
  ].join(String.fromCharCode(10));
  if (!encryptionMain.includes(encryptAnchor)) {
    throw new Error('Could not locate the encryption service entry point.');
  }
  encryptionMain = encryptionMain.replace(encryptAnchor, secureMethod + encryptAnchor);
}
encryptionMain = encryptionMain.replace(
  '\tasync encrypt(value: string): Promise<string> {',
  '\tasync encrypt(value: string): Promise<string> {\n\t\tawait this.assertSecureStorageAvailable();'
);
encryptionMain = encryptionMain.replace(
  '\tasync decrypt(value: string): Promise<string> {',
  '\tasync decrypt(value: string): Promise<string> {\n\t\tawait this.assertSecureStorageAvailable();'
);
const oldAvailability = [
  '\t\tthis.logService.trace(\'[EncryptionMainService] Checking if encryption is available...\');',
  '\t\tconst result = safeStorage.isEncryptionAvailable();',
  '\t\tthis.logService.trace(\'[EncryptionMainService] Encryption is available: \', result);',
  '\t\treturn Promise.resolve(result);'
].join(String.fromCharCode(10));
const secureAvailability = [
  '\t\tthis.logService.trace(\'[EncryptionMainService] Checking if secure credential storage is available...\');',
  '\t\tif (!safeStorage.isEncryptionAvailable()) return Promise.resolve(false);',
  '\t\tif (isLinux) {',
  '\t\t\tif (!safeStorage.getSelectedStorageBackend) return Promise.resolve(false);',
  '\t\t\ttry {',
  '\t\t\t\tconst backend = safeStorage.getSelectedStorageBackend() as KnownStorageProvider;',
  '\t\t\t\tconst secureBackends = new Set<KnownStorageProvider>([KnownStorageProvider.gnomeAny, KnownStorageProvider.gnomeLibsecret, KnownStorageProvider.gnomeKeyring, KnownStorageProvider.kwallet, KnownStorageProvider.kwallet5, KnownStorageProvider.kwallet6]);',
  '\t\t\t\treturn Promise.resolve(secureBackends.has(backend));',
  '\t\t\t} catch (e) {',
  '\t\t\t\tthis.logService.error(e);',
  '\t\t\t\treturn Promise.resolve(false);',
  '\t\t\t}',
  '\t\t}',
  '\t\treturn Promise.resolve(true);'
].join(String.fromCharCode(10));
if (encryptionMain.includes(oldAvailability)) {
  encryptionMain = encryptionMain.replace(oldAvailability, secureAvailability);
} else if (!encryptionMain.includes("return Promise.resolve(secureBackends.has(backend));")) {
  throw new Error('Could not locate secure-storage availability method.');
}
const setPlainStart = encryptionMain.indexOf('\tasync setUsePlainTextEncryption(): Promise<void> {');
const setPlainEnd = encryptionMain.indexOf('\n\t}', setPlainStart) + '\n\t}'.length;
if (setPlainStart < 0 || setPlainEnd <= setPlainStart) {
  throw new Error('Could not locate the plain-text credential storage method.');
}
encryptionMain = encryptionMain.slice(0, setPlainStart) + [
  '\tasync setUsePlainTextEncryption(): Promise<void> {',
  "\t\tthrow new Error('Plain-text credential storage is disabled in this V-Pen build. Configure the operating-system credential manager instead.');",
  '\t}'
].join(String.fromCharCode(10)) + encryptionMain.slice(setPlainEnd);
await fs.writeFile(encryptionMainPath, encryptionMain.replace(/\n/g, encryptionMainEol));


encryptionMain = encryptionMain.replace(/, PasswordStoreCLIOption/, '');
encryptionMain = encryptionMain.replace(/setUsePlainTextEncryption\(usePlainText: boolean\): void;\s*/, '');
await fs.writeFile(encryptionMainPath, encryptionMain.replace(/\n/g, encryptionMainEol));


const workspaceTrustPath = path.join(source, 'src/vs/workbench/services/workspaces/common/workspaceTrust.ts');
let workspaceTrust = await fs.readFile(workspaceTrustPath, 'utf8');
const vulnerableTrustReturn = 'return !!this.configurationService.getValue(WORKSPACE_TRUST_ENABLED);';
const tab = String.fromCharCode(9);
const hardenedTrustReturn = [
  'const enabled = this.configurationService.getValue(WORKSPACE_TRUST_ENABLED);',
  "return typeof enabled === 'boolean' ? enabled : true;"
].join(String.fromCharCode(10) + tab + tab);
if (workspaceTrust.includes(vulnerableTrustReturn)) {
  workspaceTrust = workspaceTrust.replace(vulnerableTrustReturn, hardenedTrustReturn);
} else if (!workspaceTrust.includes("return typeof enabled === 'boolean' ? enabled : true;")) {
  throw new Error('Workspace Trust fail-closed patch could not find the expected upstream implementation.');
}
await fs.writeFile(workspaceTrustPath, workspaceTrust);

const workspaceTrustTestPath = path.join(source, 'src/vs/workbench/services/workspaces/test/common/workspaceTrust.test.ts');
let workspaceTrustTest = await fs.readFile(workspaceTrustTestPath, 'utf8');
const trustRegressionName = "workspace trust stays enabled when the setting value is missing or not a boolean";
if (!workspaceTrustTest.includes(trustRegressionName)) {
  const testAnchor = tab + tab + "test('workspace trust disabled (--disable-workspace-trust)', () => {";
  const regressionTest = [
    tab + tab + "test('" + trustRegressionName + "', async () => {",
    tab + tab + tab + 'const settings = [',
    tab + tab + tab + tab + '{ workspace: { trust: undefined } },',
    tab + tab + tab + tab + "{ workspace: { trust: 'x' } },",
    tab + tab + tab + tab + "{ workspace: 'x' },",
    tab + tab + tab + tab + "{ workspace: { trust: { enabled: 'x' } } },",
    tab + tab + tab + tab + '{ workspace: { trust: { enabled: 0 } } },',
    tab + tab + tab + tab + '{ workspace: { trust: { enabled: null } } },',
    tab + tab + tab + tab + '{ workspace: { trust: { enabled: { x: 1 } } } }',
    tab + tab + tab + '];',
    tab + tab + tab + 'for (const value of settings) {',
    tab + tab + tab + tab + "await configurationService.setUserConfiguration('security', value);",
    tab + tab + tab + tab + 'const testObject = store.add(instantiationService.createInstance(WorkspaceTrustEnablementService));',
    tab + tab + tab + tab + 'assert.strictEqual(testObject.isWorkspaceTrustEnabled(), true, JSON.stringify(value));',
    tab + tab + tab + '}',
    tab + tab + '});',
    ''
  ].join(String.fromCharCode(10));
  if (!workspaceTrustTest.includes(testAnchor)) {
    throw new Error('Workspace Trust regression-test insertion point was not found.');
  }
  workspaceTrustTest = workspaceTrustTest.replace(testAnchor, regressionTest + testAnchor);
}
await fs.writeFile(workspaceTrustTestPath, workspaceTrustTest);

console.log(`Applied ${displayName} branding, telemetry-off defaults, and Open VSX marketplace; product version is ${version}.`);
