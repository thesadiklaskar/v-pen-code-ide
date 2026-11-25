$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$sourceImage = Join-Path $repoRoot "assets\brand.png"
$iconPath = Join-Path $repoRoot "assets\brand.ico"
$targetImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-brand.bmp"

if (-not (Test-Path $sourceImage)) {
    throw "Missing assets\brand.png. Add the supplied 512x512 brand image before building."
}

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class VoidpenNativeIcon {
    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool DestroyIcon(IntPtr handle);
}
"@

$image = [System.Drawing.Image]::FromFile($sourceImage)
$bitmap = New-Object System.Drawing.Bitmap 55, 55
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$iconBitmap = New-Object System.Drawing.Bitmap 256, 256
$iconGraphics = [System.Drawing.Graphics]::FromImage($iconBitmap)

try {
    foreach ($surface in @($graphics, $iconGraphics)) {
        $surface.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $surface.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $surface.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    }

    $graphics.Clear([System.Drawing.Color]::White)
    $graphics.DrawImage($image, 0, 0, 55, 55)
    $bitmap.Save($targetImage, [System.Drawing.Imaging.ImageFormat]::Bmp)

    $iconGraphics.Clear([System.Drawing.Color]::Transparent)
    $iconGraphics.DrawImage($image, 0, 0, 256, 256)
    $nativeIconHandle = $iconBitmap.GetHicon()
    try {
        $icon = [System.Drawing.Icon]::FromHandle($nativeIconHandle)
        $iconStream = [System.IO.File]::Create($iconPath)
        try {
            $icon.Save($iconStream)
        }
        finally {
            $iconStream.Dispose()
        }
    }
    finally {
        [VoidpenNativeIcon]::DestroyIcon($nativeIconHandle) | Out-Null
    }

    # Do not ship the upstream-branded installer artwork.
    $oldVoidImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-void.bmp"
    if (Test-Path $oldVoidImage) { Remove-Item $oldVoidImage -Force }
}
finally {
    $graphics.Dispose()
    $iconGraphics.Dispose()
    $bitmap.Dispose()
    $iconBitmap.Dispose()
    $image.Dispose()
}

Write-Host "Prepared application icon: $iconPath"
Write-Host "Prepared installer artwork: $targetImage"
