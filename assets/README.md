# Application artwork

brand.png is the supplied V-Pen application artwork. The build reads it without redrawing, recoloring, or overwriting the source image.

During the build, scripts/prepare-brand-assets.ps1 generates:

- brand.ico: a multi-resolution Windows application icon
- upstream/void/resources/win32/inno-brand.bmp: installer wizard artwork

The branding step applies the supplied artwork to the application and product logo resources and the Welcome page. Generic language/file icons, debugger glyphs, and the editor layout are left unchanged. The generated brand.ico remains ignored by Git; brand.png is the tracked source artwork.
