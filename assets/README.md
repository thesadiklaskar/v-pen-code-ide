# Application artwork

The Windows branding assets are generated locally during the build by
`scripts/prepare-brand-assets.ps1`. The script draws the Voidpen mark from
vector primitives and creates:

- `brand.png`: a fresh 512x512 PNG used by the branding step
- `brand.ico`: a multi-resolution Windows application icon
- `upstream/void/resources/win32/inno-brand.bmp`: installer wizard artwork

These generated files are ignored by Git. The build does not need to decode
or trust a checked-in raster image.
