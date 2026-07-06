# Downscale generated art to game-ready source sizes (see docs/asset-spec.md §6).
#
# Gemini renders at ~1024²; the game wants small, crisp pixel sprites (crew 48², boat 96², relic 32²,
# captain 64²; scenes stay full-size). This walks src/assets, and any image LARGER than its kind's
# target is resized down with NEAREST-NEIGHBOR (preserves hard 8-bit edges, no blur) IN PLACE.
# Idempotent: already-small files are skipped. Scenes + audio + JSON manifests are untouched.
#
# Usage:  powershell -File scripts/downscale-assets.ps1        # whole assets tree
#         powershell -File scripts/downscale-assets.ps1 -Path src/assets/crew/dj_ghoul.png

param([string]$Path = "src/assets")

Add-Type -AssemblyName System.Drawing

$SIZES = @{ crew = 48; command = 48; boat = 96; relic = 32; captain = 64 } # px, square; scene = skip

function Resize-Sprite([string]$file, [int]$target) {
  $img = [System.Drawing.Image]::FromFile($file)
  try {
    if ($img.Width -le $target -and $img.Height -le $target) { return $false } # already small enough
    # Fit inside target×target, preserving aspect.
    $scale = [Math]::Min($target / $img.Width, $target / $img.Height)
    $w = [Math]::Max(1, [int]($img.Width * $scale))
    $h = [Math]::Max(1, [int]($img.Height * $scale))
    $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor # hard pixel edges
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $img.Dispose(); $img = $null # release the file lock before overwriting
    $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    return $true
  } finally { if ($img) { $img.Dispose() } }
}

$files = if (Test-Path $Path -PathType Leaf) { @(Get-Item $Path) }
         else { Get-ChildItem $Path -Recurse -Include *.png, *.webp, *.jpg, *.jpeg -File }

$done = 0
foreach ($f in $files) {
  # Kind = the directory under assets/ (crew/command/boat/relic/captain); skip scene/audio/unknown.
  $rel = $f.FullName -replace '\\', '/'
  if ($rel -notmatch '/assets/([a-z]+)/') { continue }
  $kind = $Matches[1]
  if (-not $SIZES.ContainsKey($kind)) { continue }
  if (Resize-Sprite $f.FullName $SIZES[$kind]) {
    Write-Output ("resized -> {0}px  {1}" -f $SIZES[$kind], $rel)
    $done++
  }
}
Write-Output "downscaled $done file(s)"
