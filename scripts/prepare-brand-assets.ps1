$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$assetsDirectory = Join-Path $repoRoot "assets"
$sourceImage = Join-Path $assetsDirectory "brand.png"
$iconPath = Join-Path $assetsDirectory "brand.ico"
$targetImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-brand.bmp"

$targetDirectory = Split-Path -Parent $targetImage
if (-not (Test-Path -LiteralPath $targetDirectory -PathType Container)) {
    throw "The source submodule is missing its Windows resources directory. Run: git submodule update --init --recursive"
}
if (-not (Test-Path -LiteralPath $assetsDirectory -PathType Container)) {
    New-Item -ItemType Directory -Path $assetsDirectory -Force | Out-Null
}

# Generate the brand mark from vector primitives. This intentionally does not
# decode the previously committed PNG: a malformed/unsupported PNG must never
# prevent a clean checkout from building its own valid artwork.
Add-Type -AssemblyName System.Drawing

$canvasSize = 512
$iconSizes = @(16, 24, 32, 48, 64, 128, 256)
$iconFrames = New-Object 'System.Collections.Generic.List[byte[]]'
$canvas = $null
$graphics = $null
$backgroundBrush = $null
$gradientBrush = $null
$markPen = $null
$nibBrush = $null
$nibOutline = $null
$nibPath = $null

try {
    $canvas = [System.Drawing.Bitmap]::new(
        $canvasSize,
        $canvasSize,
        [System.Drawing.Imaging.PixelFormat]::Format32bppArgb
    )
    $graphics = [System.Drawing.Graphics]::FromImage($canvas)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $graphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))

    # Rounded midnight-blue tile.
    $rounded = [System.Drawing.Drawing2D.GraphicsPath]::new()
    try {
        $corner = 104
        $diameter = $corner * 2
        $rounded.AddArc(0, 0, $diameter, $diameter, 180, 90)
        $rounded.AddArc($canvasSize - $diameter, 0, $diameter, $diameter, 270, 90)
        $rounded.AddArc($canvasSize - $diameter, $canvasSize - $diameter, $diameter, $diameter, 0, 90)
        $rounded.AddArc(0, $canvasSize - $diameter, $diameter, $diameter, 90, 90)
        $rounded.CloseFigure()
        $backgroundBrush = [System.Drawing.SolidBrush]::new(
            [System.Drawing.Color]::FromArgb(255, 12, 18, 36)
        )
        $graphics.FillPath($backgroundBrush, $rounded)
    }
    finally {
        $rounded.Dispose()
    }

    # A clean V-shaped pen stroke, moving from teal to violet.
    $gradientBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
        [System.Drawing.Rectangle]::new(100, 112, 312, 286),
        [System.Drawing.Color]::FromArgb(255, 58, 226, 202),
        [System.Drawing.Color]::FromArgb(255, 159, 112, 255),
        35.0
    )
    $markPen = [System.Drawing.Pen]::new($gradientBrush, 46.0)
    $markPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $markPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $markPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $markPoints = [System.Drawing.Point[]]@(
        [System.Drawing.Point]::new(132, 142),
        [System.Drawing.Point]::new(256, 368),
        [System.Drawing.Point]::new(380, 142)
    )
    $graphics.DrawLines($markPen, $markPoints)

    # Small nib at the lower point makes the V read as a pen as well as an editor mark.
    $nibPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $nibPoints = [System.Drawing.Point[]]@(
        [System.Drawing.Point]::new(256, 334),
        [System.Drawing.Point]::new(280, 370),
        [System.Drawing.Point]::new(256, 405),
        [System.Drawing.Point]::new(232, 370)
    )
    $nibPath.AddPolygon($nibPoints)
    $nibBrush = [System.Drawing.SolidBrush]::new(
        [System.Drawing.Color]::FromArgb(255, 238, 245, 255)
    )
    $graphics.FillPath($nibBrush, $nibPath)
    $nibOutline = [System.Drawing.Pen]::new(
        [System.Drawing.Color]::FromArgb(255, 12, 18, 36),
        5.0
    )
    $graphics.DrawLine(
        $nibOutline,
        [System.Drawing.Point]::new(256, 365),
        [System.Drawing.Point]::new(256, 390)
    )

    # Flush and release the drawing surface before encoding the bitmap.
    $graphics.Flush()
    $graphics.Dispose()
    $graphics = $null

    # Always overwrite the old asset with a fresh, standard PNG emitted by GDI+.
    $canvas.Save($sourceImage, [System.Drawing.Imaging.ImageFormat]::Png)
}
finally {
    if ($nibOutline) { $nibOutline.Dispose() }
    if ($nibBrush) { $nibBrush.Dispose() }
    if ($nibPath) { $nibPath.Dispose() }
    if ($markPen) { $markPen.Dispose() }
    if ($gradientBrush) { $gradientBrush.Dispose() }
    if ($backgroundBrush) { $backgroundBrush.Dispose() }
    if ($graphics) { $graphics.Dispose() }
}

# Create the compact 24-bit BMP expected by the Inno Setup wizard.
$smallBitmap = $null
$smallGraphics = $null
try {
    $smallBitmap = [System.Drawing.Bitmap]::new(
        55,
        55,
        [System.Drawing.Imaging.PixelFormat]::Format24bppRgb
    )
    $smallGraphics = [System.Drawing.Graphics]::FromImage($smallBitmap)
    $smallGraphics.Clear([System.Drawing.Color]::White)
    $smallGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $smallGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $smallGraphics.DrawImage(
        $canvas,
        [System.Drawing.Rectangle]::new(0, 0, 55, 55),
        0,
        0,
        $canvasSize,
        $canvasSize,
        [System.Drawing.GraphicsUnit]::Pixel
    )
    $smallBitmap.Save($targetImage, [System.Drawing.Imaging.ImageFormat]::Bmp)
}
finally {
    if ($smallGraphics) { $smallGraphics.Dispose() }
    if ($smallBitmap) { $smallBitmap.Dispose() }
}

# Build PNG-compressed ICO frames at common Windows shell sizes.
foreach ($size in $iconSizes) {
    $scaledBitmap = $null
    $scaledGraphics = $null
    $memoryStream = $null
    try {
        $scaledBitmap = [System.Drawing.Bitmap]::new(
            $size,
            $size,
            [System.Drawing.Imaging.PixelFormat]::Format32bppArgb
        )
        $scaledGraphics = [System.Drawing.Graphics]::FromImage($scaledBitmap)
        $scaledGraphics.Clear([System.Drawing.Color]::Transparent)
        $scaledGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $scaledGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $scaledGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $scaledGraphics.DrawImage(
            $canvas,
            [System.Drawing.Rectangle]::new(0, 0, $size, $size),
            0,
            0,
            $canvasSize,
            $canvasSize,
            [System.Drawing.GraphicsUnit]::Pixel
        )

        $memoryStream = [System.IO.MemoryStream]::new()
        $scaledBitmap.Save($memoryStream, [System.Drawing.Imaging.ImageFormat]::Png)
        $iconFrames.Add($memoryStream.ToArray())
    }
    finally {
        if ($memoryStream) { $memoryStream.Dispose() }
        if ($scaledGraphics) { $scaledGraphics.Dispose() }
        if ($scaledBitmap) { $scaledBitmap.Dispose() }
    }
}

# Write a standards-compliant multi-resolution ICO with PNG-compressed frames.
$iconStream = $null
$writer = $null
try {
    $iconStream = [System.IO.File]::Create($iconPath)
    $writer = [System.IO.BinaryWriter]::new($iconStream)
    $writer.Write([UInt16]0)                  # reserved
    $writer.Write([UInt16]1)                  # icon resource
    $writer.Write([UInt16]$iconFrames.Count)  # image count

    $imageOffset = 6 + (16 * $iconFrames.Count)
    for ($index = 0; $index -lt $iconFrames.Count; $index++) {
        $size = $iconSizes[$index]
        $dimension = if ($size -eq 256) { 0 } else { $size }
        $writer.Write([byte]$dimension)             # width
        $writer.Write([byte]$dimension)             # height
        $writer.Write([byte]0)                      # palette size
        $writer.Write([byte]0)                      # reserved
        $writer.Write([UInt16]1)                    # color planes
        $writer.Write([UInt16]32)                   # bits per pixel
        $writer.Write([UInt32]$iconFrames[$index].Length)
        $writer.Write([UInt32]$imageOffset)
        $imageOffset += $iconFrames[$index].Length
    }

    foreach ($frameBytes in $iconFrames) {
        $writer.Write($frameBytes)
    }
}
finally {
    if ($writer) { $writer.Dispose() }
    elseif ($iconStream) { $iconStream.Dispose() }
}

# Do not ship the original upstream-branded installer bitmap.
$oldBrandImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-void.bmp"
if (Test-Path -LiteralPath $oldBrandImage) {
    Remove-Item -LiteralPath $oldBrandImage -Force
}

if (-not (Test-Path -LiteralPath $sourceImage -PathType Leaf) -or
    (Get-Item -LiteralPath $sourceImage).Length -lt 1024) {
    throw "Generated assets\brand.png is missing or unexpectedly small."
}

if (-not (Test-Path -LiteralPath $iconPath -PathType Leaf) -or
    (Get-Item -LiteralPath $iconPath).Length -lt 1024) {
    throw "Generated assets\brand.ico is missing or unexpectedly small."
}

if ($canvas) { $canvas.Dispose() }

Write-Host "Generated valid 512x512 PNG: $sourceImage"
Write-Host "Prepared multi-resolution application icon: $iconPath"
Write-Host "Prepared installer artwork: $targetImage"
