Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $root 'assets'
New-Item -ItemType Directory -Force -Path $assets | Out-Null

function New-Color([int]$r, [int]$g, [int]$b, [int]$a = 255) {
  return [System.Drawing.Color]::FromArgb($a, $r, $g, $b)
}

function New-RoundedRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-PointArray([float[]]$values) {
  $points = New-Object 'System.Drawing.PointF[]' ($values.Length / 2)
  for ($i = 0; $i -lt $values.Length; $i += 2) {
    $points[$i / 2] = New-Object System.Drawing.PointF($values[$i], $values[$i + 1])
  }
  return $points
}

# 设计说明：简洁的“纸页 + 铅笔”图标，不含任何字母。
# 圆角珊瑚橙色底、白色折角纸页、少量内容占位条与一支斜放铅笔，代表“网页编写”。
function Render-Master {
  $size = 1024
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  # 圆角底板（柔和纵向渐变）
  $tileRect = New-Object System.Drawing.RectangleF(32, 32, 960, 960)
  $tilePath = New-RoundedRectPath $tileRect.X $tileRect.Y $tileRect.Width $tileRect.Height 210
  $tileTop = [System.Drawing.Color]::FromArgb(255, 226, 84, 46)
  $tileBottom = [System.Drawing.Color]::FromArgb(255, 188, 63, 30)
  $tileBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($tileRect, $tileTop, $tileBottom, [System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
  $g.FillPath($tileBrush, $tilePath)

  # 白色纸页（圆角矩形，右上角通过折角三角形裁出缺口）
  $pagePath = New-RoundedRectPath 238 134 504 720 46
  $paperBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 252, 249))
  $g.FillPath($paperBrush, $pagePath)

  $cutTri = New-PointArray @(590, 124, 752, 124, 752, 306)
  $g.FillPolygon($tileBrush, $cutTri)

  # 折角
  $foldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 247, 197, 180))
  $foldTri = New-PointArray @(590, 134, 590, 296, 742, 296)
  $g.FillPolygon($foldBrush, $foldTri)
  $foldPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 226, 142, 116), 5)
  $g.DrawLine($foldPen, 590, 134, 742, 296)

  # 纸页内容占位条（不是文字）
  $accentBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 219, 80, 43))
  $mutedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 226, 222, 218))
  $accentBar = New-RoundedRectPath 318 362 54 20 10
  $lineBar1 = New-RoundedRectPath 318 408 242 22 11
  $lineBar2 = New-RoundedRectPath 318 454 182 22 11
  $g.FillPath($accentBrush, $accentBar)
  $g.FillPath($mutedBrush, $lineBar1)
  $g.FillPath($mutedBrush, $lineBar2)

  # 铅笔（以自身中心旋转 45°，笔尖朝左下）
  $state = $g.Save()
  $g.TranslateTransform(742, 704)
  $g.RotateTransform(45)
  $eraserBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 247, 186, 170))
  $ferruleBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 244, 198, 93))
  $bodyBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 250, 184, 56))
  $bodyLightBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 205, 106))
  $bodyShadeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 228, 151, 32))
  $woodBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 243, 211, 185))
  $graphiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 51, 45, 42))

  $eraserPath = New-RoundedRectPath -x (-38) -y (-192) -w 76 -h 60 -r 24
  $g.FillPath($eraserBrush, $eraserPath)
  $g.FillRectangle($ferruleBrush, -38, -132, 76, 26)
  $g.FillRectangle($bodyBrush, -38, -106, 76, 218)
  $g.FillRectangle($bodyLightBrush, -38, -106, 12, 218)
  $g.FillRectangle($bodyShadeBrush, 25, -106, 13, 218)
  $woodTri = New-PointArray @(-38, 112, 38, 112, 0, 190)
  $graphiteTri = New-PointArray @(-15, 164, 15, 164, 0, 190)
  $g.FillPolygon($woodBrush, $woodTri)
  $g.FillPolygon($graphiteBrush, $graphiteTri)
  $g.Restore($state)

  # 释放绘画资源
  foreach ($item in @($tileBrush, $paperBrush, $foldBrush, $foldPen, $accentBrush, $mutedBrush, $eraserBrush, $ferruleBrush, $bodyBrush, $bodyLightBrush, $bodyShadeBrush, $woodBrush, $graphiteBrush)) {
    $item.Dispose()
  }
  $g.Dispose()
  return $bmp
}

function Resize-Bitmap([System.Drawing.Bitmap]$source, [int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $dest = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
  $g.DrawImage($source, $dest, 0, 0, $source.Width, $source.Height, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  return $bmp
}

$master = Render-Master
$tmp = Join-Path $env:TEMP 'webcraft-icon'
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$sizes = @(16, 24, 32, 48, 64, 128, 256)
$pngs = @()
foreach ($s in $sizes) {
  $f = Join-Path $tmp "icon-$s.png"
  $small = Resize-Bitmap $master $s
  $small.Save($f, [System.Drawing.Imaging.ImageFormat]::Png)
  $small.Dispose()
  $pngs += $f
}
$icon256 = Resize-Bitmap $master 256
$icon256.Save((Join-Path $assets 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$icon256.Dispose()
$master.Dispose()

# 手工写入包含多尺寸 PNG 帧的 ICO
$icoPath = Join-Path $assets 'icon.ico'
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([UInt16]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
foreach ($i in 0..($sizes.Count - 1)) {
  $bytes = [System.IO.File]::ReadAllBytes($pngs[$i])
  $s = $sizes[$i]
  $dim = if ($s -ge 256) { 0 } else { $s }
  $bw.Write([Byte]$dim)
  $bw.Write([Byte]$dim)
  $bw.Write([Byte]0)
  $bw.Write([Byte]0)
  $bw.Write([UInt16]1)
  $bw.Write([UInt16]32)
  $bw.Write([UInt32]$bytes.Length)
  $bw.Write([UInt32]$offset)
  $offset += $bytes.Length
}
foreach ($p in $pngs) {
  $bytes = [System.IO.File]::ReadAllBytes($p)
  $bw.Write($bytes)
}
$bw.Close()
$fs.Close()
Remove-Item $tmp -Recurse -Force
Write-Output "Icon generated: $icoPath ($((Get-Item $icoPath).Length) bytes)"
