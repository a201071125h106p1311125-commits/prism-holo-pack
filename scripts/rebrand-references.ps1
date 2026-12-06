Add-Type -AssemblyName System.Drawing

$root = Split-Path $PSScriptRoot -Parent
$characters = Join-Path $root 'assets\characters'
$clean = Join-Path $characters 'clean'
New-Item -ItemType Directory -Force -Path $clean | Out-Null

$jobs = @('knight', 'mage', 'priest', 'archer', 'rogue')

foreach ($job in $jobs) {
  $source = Join-Path $characters "$job-reference.png"
  if (-not (Test-Path -LiteralPath $source)) { continue }

  $image = [System.Drawing.Image]::FromFile($source)
  $bitmap = [System.Drawing.Bitmap]::new($image)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

  $x = [int]($image.Width * 0.745)
  $y = [int]($image.Height * 0.815)
  $w = $image.Width - $x
  $h = $image.Height - $y
  $panel = [System.Drawing.Rectangle]::new($x, $y, $w, $h)

  $navy = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(247, 27, 37, 56))
  $goldPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(230, 201, 87), 4)
  $goldBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(230, 201, 87))
  $whiteBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(245, 248, 252))
  $mutedBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(190, 205, 219))

  $graphics.FillRectangle($navy, $panel)
  $graphics.DrawRectangle($goldPen, $panel)

  $crystalX = $x + [int]($w * 0.18)
  $crystalY = $y + [int]($h * 0.50)
  $crystalTop = $crystalY - [int]($h * 0.20)
  $crystalBottom = $crystalY + [int]($h * 0.20)
  $crystalRight = $crystalX + [int]($w * 0.08)
  $crystalLeft = $crystalX - [int]($w * 0.08)
  $crystal = [System.Drawing.Point[]]@(
    [System.Drawing.Point]::new($crystalX, $crystalTop),
    [System.Drawing.Point]::new($crystalRight, $crystalY),
    [System.Drawing.Point]::new($crystalX, $crystalBottom),
    [System.Drawing.Point]::new($crystalLeft, $crystalY)
  )
  $graphics.FillPolygon($goldBrush, $crystal)

  $format = [System.Drawing.StringFormat]::new()
  $format.Alignment = [System.Drawing.StringAlignment]::Center
  $format.LineAlignment = [System.Drawing.StringAlignment]::Center

  $fontPrism = [System.Drawing.Font]::new('Microsoft YaHei UI', [single]($h * 0.17), [System.Drawing.FontStyle]::Bold)
  $fontName = [System.Drawing.Font]::new('Microsoft YaHei UI', [single]($h * 0.21), [System.Drawing.FontStyle]::Bold)
  $fontSub = [System.Drawing.Font]::new('Microsoft YaHei UI', [single]($h * 0.10), [System.Drawing.FontStyle]::Regular)

  $textX = $x + [int]($w * 0.24)
  $textW = [int]($w * 0.72)
  $prismRect = [System.Drawing.RectangleF]::new($textX, $y + [int]($h * 0.10), $textW, [int]($h * 0.28))
  $nameRect = [System.Drawing.RectangleF]::new($textX, $y + [int]($h * 0.37), $textW, [int]($h * 0.34))
  $subRect = [System.Drawing.RectangleF]::new($textX, $y + [int]($h * 0.75), $textW, [int]($h * 0.18))

  $graphics.DrawString('STAR REALM', $fontPrism, $goldBrush, $prismRect, $format)
  $graphics.DrawString('星界傳說', $fontName, $whiteBrush, $nameRect, $format)
  $graphics.DrawString('白天經營・夜晚守護', $fontSub, $mutedBrush, $subRect, $format)

  $destination = Join-Path $clean "$job-reference-clean.png"
  $bitmap.Save($destination, [System.Drawing.Imaging.ImageFormat]::Png)

  $fontPrism.Dispose()
  $fontName.Dispose()
  $fontSub.Dispose()
  $navy.Dispose()
  $goldPen.Dispose()
  $goldBrush.Dispose()
  $whiteBrush.Dispose()
  $mutedBrush.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
  $image.Dispose()

  Write-Output "Rebranded: $destination"
}
