param([string]$Front)
# Draws the FinTrack mark (same geometry as LogoMark in src/components/ui.tsx, on a 100-unit grid)
# into every launcher icon, web icon and splash raster the app ships.
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$cTop = [System.Drawing.ColorTranslator]::FromHtml('#1A8A5F')
$cBot = [System.Drawing.ColorTranslator]::FromHtml('#0B5039')
$cCoin = [System.Drawing.ColorTranslator]::FromHtml('#9EE6C2')
$cSplash = [System.Drawing.ColorTranslator]::FromHtml('#0B5039')

function New-Canvas([int]$w, [int]$h) {
  $bmp = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'; $g.CompositingQuality = 'HighQuality'
  $g.Clear([System.Drawing.Color]::Transparent)
  return @($bmp, $g)
}
function RoundRect([float]$x, [float]$y, [float]$s, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = 2 * $r
  $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $s - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $s - $d, $y + $s - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $s - $d, $d, $d, 90, 90)
  $p.CloseFigure(); return $p
}
# Background tile: 'square' (rounded), 'circle', or 'none'.
function Draw-Mark($g, [float]$ox, [float]$oy, [float]$size, [string]$bg, [float]$glyphScale = 1.0) {
  $u = $size / 100.0
  if ($bg -ne 'none') {
    $rect = New-Object System.Drawing.RectangleF $ox, $oy, $size, $size
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $cTop, $cBot, 45.0
    if ($bg -eq 'circle') { $g.FillEllipse($brush, $rect) } else { $g.FillPath($brush, (RoundRect $ox $oy $size (28 * $u))) }
    $brush.Dispose()
  }
  # Glyph, optionally scaled about the tile centre.
  $cx = $ox + 50 * $u; $cy = $oy + 50 * $u
  $k = $u * $glyphScale
  $pt = { param($x, $y) New-Object System.Drawing.PointF ($cx + ($x - 50) * $k), ($cy + ($y - 50) * $k) }
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), (9 * $k)
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'; $pen.LineJoin = 'Round'
  $pts = [System.Drawing.PointF[]]@((& $pt 24 66), (& $pt 42 48), (& $pt 55 59), (& $pt 74 38))
  $g.DrawLines($pen, $pts); $pen.Dispose()
  $coin = New-Object System.Drawing.SolidBrush $cCoin
  $c = & $pt 74 34; $r = 9 * $k
  $g.FillEllipse($coin, $c.X - $r, $c.Y - $r, 2 * $r, 2 * $r); $coin.Dispose()
}
function Save($pair, [string]$path) {
  $pair[1].Dispose(); $pair[0].Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $pair[0].Dispose()
}

# Web icons (also used for the favicon).
foreach ($s in 192, 512) { $c = New-Canvas $s $s; Draw-Mark $c[1] 0 0 $s 'square'; Save $c "$Front\public\icon-$s.png" }

# Android launcher icons.
$res = "$Front\android\app\src\main\res"
$legacy = @{ mdpi = 48; hdpi = 72; xhdpi = 96; xxhdpi = 144; xxxhdpi = 192 }
foreach ($d in $legacy.Keys) {
  $s = $legacy[$d]; $pad = [math]::Round($s * 0.04)
  $c = New-Canvas $s $s; Draw-Mark $c[1] $pad $pad ($s - 2 * $pad) 'square'; Save $c "$res\mipmap-$d\ic_launcher.png"
  $c = New-Canvas $s $s; Draw-Mark $c[1] $pad $pad ($s - 2 * $pad) 'circle' 0.82; Save $c "$res\mipmap-$d\ic_launcher_round.png"
  # Adaptive foreground: 108dp canvas, glyph kept inside the 66dp safe zone.
  $f = [int]($s * 2.25)
  $c = New-Canvas $f $f; Draw-Mark $c[1] 0 0 $f 'none' 0.62; Save $c "$res\mipmap-$d\ic_launcher_foreground.png"
}

# Launch-window splash images: a plain deep-green field. The web startup screen
# (src/components/Splash.tsx) draws the mark onto this same field, so nothing jumps.
Get-ChildItem $res -Recurse -Filter splash.png | ForEach-Object {
  $img = [System.Drawing.Image]::FromFile($_.FullName); $w = $img.Width; $h = $img.Height; $img.Dispose()
  $c = New-Canvas $w $h; $c[1].Clear($cSplash)
  Save $c $_.FullName
}
'brand assets written'
