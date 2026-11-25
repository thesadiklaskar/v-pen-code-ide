#requires -Version 5.1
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
if (-not (Test-Path -LiteralPath $sourceImage -PathType Leaf)) {
    throw "The supplied application icon is missing: $sourceImage"
}

Add-Type -AssemblyName System.Drawing

$canvasSize = 512
$iconSizes = @(16, 24, 32, 48, 64, 128, 256)
$iconFrames = New-Object 'System.Collections.Generic.List[byte[]]'
$sourceBitmap = $null
$canvas = $null
$graphics = $null
$smallBitmap = $null
$smallGraphics = $null

try {
    # Read the checked-in user artwork. Never regenerate, recolor, crop, or
    # overwrite brand.png; it remains the authoritative source image.
    try {
        $sourceBitmap = [System.Drawing.Bitmap]::FromFile($sourceImage)
    }
    catch {
        throw "The supplied assets\\brand.png is not a valid Windows-decodable PNG. Replace it with a standard RGBA PNG and retry. Details: $($_.Exception.Message)"
    }
    if ($sourceBitmap.Width -ne $sourceBitmap.Height) {
        throw "The application icon must be square; found $($sourceBitmap.Width)x$($sourceBitmap.Height)."
    }

    $canvas = [System.Drawing.Bitmap]::new(
        $canvasSize,
        $canvasSize,
        [System.Drawing.Imaging.PixelFormat]::Format32bppArgb
    )
    $graphics = [System.Drawing.Graphics]::FromImage($canvas)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $graphics.Clear([System.Drawing.Color]::Transparent)
    $graphics.DrawImage(
        $sourceBitmap,
        [System.Drawing.Rectangle]::new(0, 0, $canvasSize, $canvasSize),
        0,
        0,
        $sourceBitmap.Width,
        $sourceBitmap.Height,
        [System.Drawing.GraphicsUnit]::Pixel
    )
}
finally {
    if ($graphics) { $graphics.Dispose() }
    if ($sourceBitmap) { $sourceBitmap.Dispose() }
}

# Create the compact 24-bit BMP expected by the Inno Setup wizard.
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
    $writer.Write([UInt16]0)
    $writer.Write([UInt16]1)
    $writer.Write([UInt16]$iconFrames.Count)

    $imageOffset = 6 + (16 * $iconFrames.Count)
    for ($index = 0; $index -lt $iconFrames.Count; $index++) {
        $size = $iconSizes[$index]
        $dimension = if ($size -eq 256) { 0 } else { $size }
        $writer.Write([byte]$dimension)
        $writer.Write([byte]$dimension)
        $writer.Write([byte]0)
        $writer.Write([byte]0)
        $writer.Write([UInt16]1)
        $writer.Write([UInt16]32)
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

# Generate the remaining product-level platform icons from the same supplied artwork.
function Get-ScaledPngBytes {
    param(
        [System.Drawing.Bitmap]$BaseBitmap,
        [int]$Size
    )
    $scaled = $null
    $scaledGraphics = $null
    $stream = $null
    try {
        $scaled = [System.Drawing.Bitmap]::new($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $scaledGraphics = [System.Drawing.Graphics]::FromImage($scaled)
        $scaledGraphics.Clear([System.Drawing.Color]::Transparent)
        $scaledGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $scaledGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $scaledGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $scaledGraphics.DrawImage($BaseBitmap, [System.Drawing.Rectangle]::new(0, 0, $Size, $Size), 0, 0, $BaseBitmap.Width, $BaseBitmap.Height, [System.Drawing.GraphicsUnit]::Pixel)
        $stream = [System.IO.MemoryStream]::new()
        $scaled.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
        return ,$stream.ToArray()
    }
    finally {
        if ($stream) { $stream.Dispose() }
        if ($scaledGraphics) { $scaledGraphics.Dispose() }
        if ($scaled) { $scaled.Dispose() }
    }
}

function Write-UInt32BigEndian {
    param([System.IO.BinaryWriter]$Writer, [UInt32]$Value)
    $number = [UInt64]$Value
    $Writer.Write([byte[]]@(
        [byte](($number -shr 24) -band 255),
        [byte](($number -shr 16) -band 255),
        [byte](($number -shr 8) -band 255),
        [byte]($number -band 255)
    ))
}

$sourceRoot = Join-Path $repoRoot "upstream\void"
$serverDirectory = Join-Path $sourceRoot "resources\server"
$darwinDirectory = Join-Path $sourceRoot "resources\darwin"
$appImageDirectory = Join-Path $sourceRoot "scripts\appimage"
foreach ($directory in @($serverDirectory, $darwinDirectory, $appImageDirectory)) {
    if (-not (Test-Path -LiteralPath $directory -PathType Container)) {
        throw "A required platform icon directory is missing: $directory"
    }
}

[System.IO.File]::WriteAllBytes((Join-Path $serverDirectory "code-192.png"), (Get-ScaledPngBytes -BaseBitmap $canvas -Size 192))
[System.IO.File]::WriteAllBytes((Join-Path $serverDirectory "code-512.png"), (Get-ScaledPngBytes -BaseBitmap $canvas -Size 512))
[System.IO.File]::WriteAllBytes((Join-Path $appImageDirectory "void.png"), (Get-ScaledPngBytes -BaseBitmap $canvas -Size 512))
Copy-Item -LiteralPath $iconPath -Destination (Join-Path $serverDirectory "favicon.ico") -Force

# Build a modern PNG-backed Apple ICNS containing all common application sizes.
$icnsSizes = @(16, 32, 64, 128, 256, 512, 1024)
$icnsTypes = @("icp4", "icp5", "icp6", "ic07", "ic08", "ic09", "ic10")
$icnsChunks = @()
for ($index = 0; $index -lt $icnsSizes.Count; $index++) {
    $icnsChunks += [PSCustomObject]@{
        Type = $icnsTypes[$index]
        Data = (Get-ScaledPngBytes -BaseBitmap $canvas -Size $icnsSizes[$index])
    }
}
$icnsLength = 8
foreach ($chunk in $icnsChunks) { $icnsLength += 8 + $chunk.Data.Length }
$icnsStream = $null
$icnsWriter = $null
try {
    $icnsStream = [System.IO.File]::Create((Join-Path $darwinDirectory "code.icns"))
    $icnsWriter = [System.IO.BinaryWriter]::new($icnsStream)
    $icnsWriter.Write([System.Text.Encoding]::ASCII.GetBytes("icns"))
    Write-UInt32BigEndian -Writer $icnsWriter -Value ([UInt32]$icnsLength)
    foreach ($chunk in $icnsChunks) {
        $icnsWriter.Write([System.Text.Encoding]::ASCII.GetBytes($chunk.Type))
        Write-UInt32BigEndian -Writer $icnsWriter -Value ([UInt32](8 + $chunk.Data.Length))
        $icnsWriter.Write([byte[]]$chunk.Data)
    }
}
finally {
    if ($icnsWriter) { $icnsWriter.Dispose() }
    elseif ($icnsStream) { $icnsStream.Dispose() }
}

# Do not ship the upstream-branded installer bitmap.
$oldBrandImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-void.bmp"
if (Test-Path -LiteralPath $oldBrandImage) {
    Remove-Item -LiteralPath $oldBrandImage -Force
}

if (-not (Test-Path -LiteralPath $sourceImage -PathType Leaf) -or
    (Get-Item -LiteralPath $sourceImage).Length -lt 1024) {
    throw "assets\brand.png is missing or unexpectedly small."
}
if (-not (Test-Path -LiteralPath $iconPath -PathType Leaf) -or
    (Get-Item -LiteralPath $iconPath).Length -lt 1024) {
    throw "Generated assets\brand.ico is missing or unexpectedly small."
}

if ($canvas) { $canvas.Dispose() }

Write-Host "Using supplied application artwork without modifying assets\brand.png: $sourceImage"
Write-Host "Prepared multi-resolution application icon: $iconPath"
Write-Host "Prepared installer artwork: $targetImage"
