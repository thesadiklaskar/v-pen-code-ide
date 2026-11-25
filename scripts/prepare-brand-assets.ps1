$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$sourceImage = Join-Path $repoRoot "assets\brand.png"
$iconPath = Join-Path $repoRoot "assets\brand.ico"
$targetImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-brand.bmp"

if (-not (Test-Path $sourceImage)) {
    throw "Missing assets\brand.png. Add the supplied 512x512 brand image before building."
}

Add-Type -AssemblyName System.Drawing
$image = [System.Drawing.Image]::FromFile($sourceImage)
$smallBitmap = New-Object System.Drawing.Bitmap 55, 55
$smallGraphics = [System.Drawing.Graphics]::FromImage($smallBitmap)
$iconSizes = @(16, 32, 48, 64, 128, 256)
$iconFrames = New-Object 'System.Collections.Generic.List[byte[]]'

try {
    $smallGraphics.Clear([System.Drawing.Color]::White)
    $smallGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $smallGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $smallGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $smallGraphics.DrawImage($image, 0, 0, 55, 55)
    $smallBitmap.Save($targetImage, [System.Drawing.Imaging.ImageFormat]::Bmp)

    foreach ($size in $iconSizes) {
        $frame = New-Object System.Drawing.Bitmap $size, $size
        $frameGraphics = [System.Drawing.Graphics]::FromImage($frame)
        $memoryStream = New-Object System.IO.MemoryStream
        try {
            $frameGraphics.Clear([System.Drawing.Color]::Transparent)
            $frameGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $frameGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $frameGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $frameGraphics.DrawImage($image, 0, 0, $size, $size)
            $frame.Save($memoryStream, [System.Drawing.Imaging.ImageFormat]::Png)
            $iconFrames.Add($memoryStream.ToArray())
        }
        finally {
            $memoryStream.Dispose()
            $frameGraphics.Dispose()
            $frame.Dispose()
        }
    }

    # Write a standards-compliant multi-resolution ICO with PNG-compressed frames.
    $iconStream = [System.IO.File]::Create($iconPath)
    $writer = New-Object System.IO.BinaryWriter($iconStream)
    try {
        $writer.Write([UInt16]0)                 # reserved
        $writer.Write([UInt16]1)                 # icon resource
        $writer.Write([UInt16]$iconFrames.Count) # image count

        $imageOffset = 6 + (16 * $iconFrames.Count)
        for ($index = 0; $index -lt $iconFrames.Count; $index++) {
            $size = $iconSizes[$index]
            $dimension = if ($size -eq 256) { 0 } else { $size }
            $writer.Write([byte]$dimension)            # width
            $writer.Write([byte]$dimension)            # height
            $writer.Write([byte]0)                     # palette size
            $writer.Write([byte]0)                     # reserved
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
        $writer.Dispose()
    }

    # Do not ship the original upstream-branded installer bitmap.
    $oldBrandImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-void.bmp"
    if (Test-Path $oldBrandImage) { Remove-Item $oldBrandImage -Force }
}
finally {
    $smallGraphics.Dispose()
    $smallBitmap.Dispose()
    $image.Dispose()
}

Write-Host "Prepared multi-resolution application icon: $iconPath"
Write-Host "Prepared installer artwork: $targetImage"
