# Application artwork

`brand.png` is the supplied Voidpen application artwork. The build reads it as-is and does not redraw, recolor, crop, or overwrite it.

During the Windows build, `scripts/prepare-brand-assets.ps1` creates:

- `brand.ico`: a multi-resolution Windows application icon generated from the supplied artwork
- `upstream/void/resources/win32/inno-brand.bmp`: installer wizard artwork generated from the same image

The branding step updates the application icon resources only. It leaves the upstream welcome artwork and other in-app images unchanged. The generated `brand.ico` remains ignored by Git; `brand.png` is tracked as the source artwork.
