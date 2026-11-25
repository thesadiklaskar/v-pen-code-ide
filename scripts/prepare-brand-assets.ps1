$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$sourceImage = Join-Path $repoRoot "assets\brand.png"
$targetImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-brand.bmp"

if (-not (Test-Path $sourceImage)) {
    throw "Missing assets\brand.png. Add your square brand PNG before building."
}

Add-Type -AssemblyName System.Drawing
$image = [System.Drawing.Image]::FromFile($sourceImage)
$bitmap = New-Object System.Drawing.Bitmap 55, 55
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)

try {
    $graphics.Clear([System.Drawing.Color]::White)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.DrawImage($image, 0, 0, 55, 55)
    $bitmap.Save($targetImage, [System.Drawing.Imaging.ImageFormat]::Bmp)

    # Remove the original Void-branded bitmap so it is not carried into the app package.
    $oldVoidImage = Join-Path $repoRoot "upstream\\void\\resources\\win32\\inno-void.bmp"
    if (Test-Path $oldVoidImage) { Remove-Item $oldVoidImage -Force }
}
finally {
    $graphics.Dispose()
    $bitmap.Dispose()
    $image.Dispose()
}

Write-Host "Prepared Windows installer artwork: $targetImage"
