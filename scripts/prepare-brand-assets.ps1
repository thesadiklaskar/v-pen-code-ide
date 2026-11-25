$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$sourceImage = Join-Path $repoRoot "assets\brand.png"
$iconPath = Join-Path $repoRoot "assets\brand.ico"
$targetImage = Join-Path $repoRoot "upstream\void\resources\win32\inno-brand.bmp"

if (-not (Test-Path -LiteralPath $sourceImage -PathType Leaf)) {
    throw "Missing assets\brand.png. Add the supplied 512x512 PNG before building."
}

$targetDirectory = Split-Path -Parent $targetImage
if (-not (Test-Path -LiteralPath $targetDirectory -PathType Container)) {
    throw "The source submodule is missing its Windows resources directory. Run: git submodule update --init --recursive"
}

# Use Windows Imaging Component (WIC) through WPF instead of GDI+/System.Drawing.
# GDI+ Image.FromFile can reject otherwise valid indexed PNGs on hosted Windows runners.
Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName WindowsBase

$iconSizes = @(16, 24, 32, 48, 64, 128, 256)
$iconFrames = New-Object 'System.Collections.Generic.List[byte[]]'
$sourceStream = $null

function New-ScaledBitmapSource {
    param(
        [Parameter(Mandatory = $true)]$SourceFrame,
        [Parameter(Mandatory = $true)][int]$Size
    )

    $scaleX = $Size / [double]$SourceFrame.PixelWidth
    $scaleY = $Size / [double]$SourceFrame.PixelHeight
    $transform = [System.Windows.Media.ScaleTransform]::new($scaleX, $scaleY)
    $scaled = [System.Windows.Media.Imaging.TransformedBitmap]::new($SourceFrame, $transform)
    $scaled.Freeze()
    return $scaled
}

try {
    $sourceStream = [System.IO.File]::Open(
        $sourceImage,
        [System.IO.FileMode]::Open,
        [System.IO.FileAccess]::Read,
        [System.IO.FileShare]::Read
    )

    # Fail early with a useful message if the committed asset is not a 512x512 PNG.
    $header = New-Object byte[] 24
    $headerRead = $sourceStream.Read($header, 0, $header.Length)
    if ($headerRead -ne 24) {
        throw "assets\brand.png is truncated; expected a valid 512x512 PNG."
    }
    $signature = [BitConverter]::ToString($header, 0, 8)
    if ($signature -ne "89-50-4E-47-0D-0A-1A-0A") {
        throw "assets\brand.png is not a PNG file (invalid PNG signature)."
    }

    $pngWidth = ([int]$header[16] * 16777216) + ([int]$header[17] * 65536) + ([int]$header[18] * 256) + [int]$header[19]
    $pngHeight = ([int]$header[20] * 16777216) + ([int]$header[21] * 65536) + ([int]$header[22] * 256) + [int]$header[23]
    if ($pngWidth -ne 512 -or $pngHeight -ne 512) {
        throw ("assets\brand.png must be 512x512 pixels; found {0}x{1}." -f $pngWidth, $pngHeight)
    }

    $sourceStream.Position = 0
    try {
        $decoder = [System.Windows.Media.Imaging.BitmapDecoder]::Create(
            $sourceStream,
            [System.Windows.Media.Imaging.BitmapCreateOptions]::PreservePixelFormat,
            [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad
        )
    }
    catch {
        throw "Windows Imaging Component could not decode assets\brand.png. Replace it with a valid 512x512 PNG. Decoder error: $($_.Exception.Message)"
    }

    if ($decoder.Frames.Count -lt 1) {
        throw "assets\brand.png contains no decodable image frames."
    }

    $sourceFrame = $decoder.Frames[0]
    if ($sourceFrame.CanFreeze) { $sourceFrame.Freeze() }

    # Inno Setup expects a small bitmap. Convert to 24-bit BMP for broad compatibility.
    $smallFrame = New-ScaledBitmapSource -SourceFrame $sourceFrame -Size 55
    $smallBgr = [System.Windows.Media.Imaging.FormatConvertedBitmap]::new(
        $smallFrame,
        [System.Windows.Media.PixelFormats]::Bgr24,
        $null,
        0
    )
    $smallBgr.Freeze()

    $bmpEncoder = [System.Windows.Media.Imaging.BmpBitmapEncoder]::new()
    $bmpEncoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($smallBgr))
    $bmpStream = [System.IO.File]::Create($targetImage)
    try {
        $bmpEncoder.Save($bmpStream)
    }
    finally {
        $bmpStream.Dispose()
    }

    # Build PNG-compressed ICO frames at common Windows shell sizes.
    foreach ($size in $iconSizes) {
        $scaledFrame = New-ScaledBitmapSource -SourceFrame $sourceFrame -Size $size
        $iconBgra = [System.Windows.Media.Imaging.FormatConvertedBitmap]::new(
            $scaledFrame,
            [System.Windows.Media.PixelFormats]::Pbgra32,
            $null,
            0
        )
        $iconBgra.Freeze()
        $pngEncoder = [System.Windows.Media.Imaging.PngBitmapEncoder]::new()
        $pngEncoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($iconBgra))

        $memoryStream = [System.IO.MemoryStream]::new()
        try {
            $pngEncoder.Save($memoryStream)
            $iconFrames.Add($memoryStream.ToArray())
        }
        finally {
            $memoryStream.Dispose()
        }
    }

    # Write a standards-compliant multi-resolution ICO with PNG-compressed frames.
    $iconStream = [System.IO.File]::Create($iconPath)
    $writer = [System.IO.BinaryWriter]::new($iconStream)
    try {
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
            $writer.Write([UInt16]1)                     # color planes
            $writer.Write([UInt16]32)                    # bits per pixel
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
    if (Test-Path -LiteralPath $oldBrandImage) {
        Remove-Item -LiteralPath $oldBrandImage -Force
    }
}
finally {
    if ($sourceStream) { $sourceStream.Dispose() }
}

Write-Host "Prepared multi-resolution application icon: $iconPath"
Write-Host "Prepared installer artwork: $targetImage"
