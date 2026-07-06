# Process generated art into game-ready sprites (see docs/asset-spec.md).
#
# For SPRITE kinds (crew/command/boat/relic/captain) it: (1) crops to the sprite's content bbox,
# (2) downscales with NEAREST-NEIGHBOR to the per-kind source size (crew 48, command 48, boat 96,
# relic 32, captain 64) — hard 8-bit edges, no blur, (3) keys the plain WHITE background to
# transparent via a border flood-fill (only the connected margin — interior whites like shirt stripes
# are preserved). SCENE + audio + JSON are left untouched (scenes stay full-size + opaque). In place,
# idempotent (already-processed small+transparent files are skipped).
#
# Usage:  powershell -File scripts/process-assets.ps1                       # whole assets tree
#         powershell -File scripts/process-assets.ps1 -Path src/assets/crew/neutral_corsair.png

param([string]$Path = "src/assets", [int]$WhiteTol = 42)

Add-Type -AssemblyName System.Drawing
$IL = [System.Drawing.Imaging.ImageLockMode]
$PF = [System.Drawing.Imaging.PixelFormat]
$SIZES = @{ crew = 48; command = 48; boat = 96; relic = 32; captain = 64 } # px, square; scene = skip

function Load32([string]$file) {
  $src = [System.Drawing.Image]::FromFile($file)
  $bmp = New-Object System.Drawing.Bitmap($src.Width, $src.Height, $PF::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.DrawImage($src, 0, 0, $src.Width, $src.Height) # preserves any existing alpha
  $g.Dispose(); $src.Dispose()
  return $bmp
}

# LockBits → BGRA byte[] (fast bulk pixel access; PS per-pixel GetPixel is too slow at scale).
function Read-Px($bmp) {
  $r = New-Object System.Drawing.Rectangle(0, 0, $bmp.Width, $bmp.Height)
  $d = $bmp.LockBits($r, $IL::ReadWrite, $PF::Format32bppArgb)
  $len = $d.Stride * $bmp.Height
  $bytes = New-Object byte[] $len
  [System.Runtime.InteropServices.Marshal]::Copy($d.Scan0, $bytes, 0, $len)
  return @{ bytes = $bytes; stride = $d.Stride; data = $d }
}
function Write-Px($bmp, $px) {
  [System.Runtime.InteropServices.Marshal]::Copy($px.bytes, 0, $px.data.Scan0, $px.bytes.Length)
  $bmp.UnlockBits($px.data)
}

# Bounding box of OPAQUE, non-near-white pixels (the sprite's extent; interior whites sit within it).
function Content-Bounds($bmp, $tol) {
  $px = Read-Px $bmp; $b = $px.bytes; $stride = $px.stride; $thr = 255 - $tol
  $minX = $bmp.Width; $minY = $bmp.Height; $maxX = -1; $maxY = -1
  for ($y = 0; $y -lt $bmp.Height; $y++) {
    $row = $y * $stride
    for ($x = 0; $x -lt $bmp.Width; $x++) {
      $i = $row + $x * 4
      if ($b[$i + 3] -lt 8) { continue }                                   # transparent = bg
      if ($b[$i] -ge $thr -and $b[$i + 1] -ge $thr -and $b[$i + 2] -ge $thr) { continue } # white = bg
      if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }; if ($y -gt $maxY) { $maxY = $y }
    }
  }
  $bmp.UnlockBits($px.data)
  if ($maxX -lt 0) { return $null }
  return @{ x = $minX; y = $minY; w = ($maxX - $minX + 1); h = ($maxY - $minY + 1) }
}

# Flood-fill the plain background from the borders: connected near-white → transparent.
function Remove-BorderWhite($bmp, $tol) {
  $px = Read-Px $bmp; $b = $px.bytes; $stride = $px.stride
  $w = $bmp.Width; $h = $bmp.Height; $thr = 255 - $tol
  $seen = New-Object 'bool[]' ($w * $h)
  $stack = New-Object System.Collections.Generic.Stack[int]
  for ($x = 0; $x -lt $w; $x++) { $stack.Push($x); $stack.Push((($h - 1) * $w) + $x) }
  for ($y = 0; $y -lt $h; $y++) { $stack.Push($y * $w); $stack.Push(($y * $w) + ($w - 1)) }
  while ($stack.Count -gt 0) {
    $p = $stack.Pop()
    if ($seen[$p]) { continue }
    $seen[$p] = $true
    $x = $p % $w; $y = [int](($p - $x) / $w); $i = ($y * $stride) + ($x * 4)
    if ($b[$i + 3] -lt 8) { continue }
    if ($b[$i] -ge $thr -and $b[$i + 1] -ge $thr -and $b[$i + 2] -ge $thr) {
      $b[$i + 3] = 0
      if ($x + 1 -lt $w) { $stack.Push($p + 1) }
      if ($x - 1 -ge 0) { $stack.Push($p - 1) }
      if ($y + 1 -lt $h) { $stack.Push($p + $w) }
      if ($y - 1 -ge 0) { $stack.Push($p - $w) }
    }
  }
  Write-Px $bmp $px
}

function Process-Sprite([string]$file, [int]$target) {
  $full = Load32 $file
  try {
    # Idempotency: already small + transparent-cornered → skip.
    if ($full.Width -le $target -and $full.Height -le $target) {
      $c = Read-Px $full; $corner = $c.bytes[3]; $full.UnlockBits($c.data)
      if ($corner -eq 0) { return $false }
    }
    # Find the sprite on a low-res working copy (fast), map the bbox back to full res.
    $ws = [Math]::Min(1.0, 200.0 / [Math]::Max($full.Width, $full.Height))
    $work = New-Object System.Drawing.Bitmap($full, [int]($full.Width * $ws), [int]($full.Height * $ws))
    $bb = Content-Bounds $work $WhiteTol
    $work.Dispose()
    if (-not $bb) { return $false } # all background
    $fx = [Math]::Max(0, [int]($bb.x / $ws)); $fy = [Math]::Max(0, [int]($bb.y / $ws))
    $fw = [Math]::Min($full.Width - $fx, [int]($bb.w / $ws) + 2)
    $fh = [Math]::Min($full.Height - $fy, [int]($bb.h / $ws) + 2)
    # Fit the crop into a target×target box (aspect-preserved, centered) on white; then key the white.
    $scale = [Math]::Min($target / $fw, $target / $fh)
    $cw = [Math]::Max(1, [int]($fw * $scale)); $ch = [Math]::Max(1, [int]($fh * $scale))
    $out = New-Object System.Drawing.Bitmap($target, $target, $PF::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($out)
    $g.Clear([System.Drawing.Color]::White)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    $dest = New-Object System.Drawing.Rectangle([int](($target - $cw) / 2), [int](($target - $ch) / 2), $cw, $ch)
    $g.DrawImage($full, $dest, $fx, $fy, $fw, $fh, [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    Remove-BorderWhite $out $WhiteTol
    $full.Dispose(); $full = $null
    $out.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
    $out.Dispose()
    return $true
  } finally { if ($full) { $full.Dispose() } }
}

$files = if (Test-Path $Path -PathType Leaf) { @(Get-Item $Path) }
         else { Get-ChildItem $Path -Recurse -Include *.png, *.webp, *.jpg, *.jpeg -File }

$done = 0
foreach ($f in $files) {
  $rel = $f.FullName -replace '\\', '/'
  if ($rel -notmatch '/assets/([a-z]+)/') { continue }
  $kind = $Matches[1]
  if (-not $SIZES.ContainsKey($kind)) { continue }               # scene/audio/unknown → untouched
  if (Process-Sprite $f.FullName $SIZES[$kind]) {
    Write-Output ("processed -> {0}px  {1}" -f $SIZES[$kind], $rel)
    $done++
  }
}
Write-Output "processed $done sprite(s)"
