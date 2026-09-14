Add-Type -AssemblyName System.Drawing

function Create-SVNIcon([int]$size, [string]$outputPath) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear([System.Drawing.Color]::Transparent)

    $radius = [float]($size * 0.22)
    $rect = New-Object System.Drawing.RectangleF(0.5, 0.5, [float]($size - 1), [float]($size - 1))
    
    # Background rounded rect path
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $radius * 2
    $path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
    $path.AddArc($rect.Right - $d, $rect.Y, $d, $d, 270, 90)
    $path.AddArc($rect.Right - $d, $rect.Bottom - $d, $d, $d, 0, 90)
    $path.AddArc($rect.X, $rect.Bottom - $d, $d, $d, 90, 90)
    $path.CloseFigure()

    # Gradient background: Vibrant Sky Blue / Cyan to Navy Blue (#0284c7 to #0f172a)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF(0, 0)),
        (New-Object System.Drawing.PointF($size, $size)),
        [System.Drawing.Color]::FromArgb(255, 2, 132, 199),   # Sky 600 (#0284c7)
        [System.Drawing.Color]::FromArgb(255, 15, 23, 42)     # Slate 900 (#0f172a)
    )
    $g.FillPath($brush, $path)
    $brush.Dispose()

    # Glowing Cyan border
    $penBorder = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 56, 189, 248), [Math]::Max(1.0, [float]($size * 0.045)))
    $g.DrawPath($penBorder, $path)
    $penBorder.Dispose()
    $path.Dispose()

    if ($size -eq 16) {
        # 16x16: Bold letter S and QA/PDN colored accents
        $font = New-Object System.Drawing.Font('Arial', 7.5, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
        $sf = New-Object System.Drawing.StringFormat
        $sf.Alignment = [System.Drawing.StringAlignment]::Center
        $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
        
        $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
        $g.DrawString('S', $font, $textBrush, [float]($size / 2.0), [float]($size * 0.38), $sf)
        $textBrush.Dispose()
        $font.Dispose()
        $sf.Dispose()

        # QA dot (cyan)
        $bQa = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 189, 248))
        $g.FillRectangle($bQa, 2, 11, 4, 3)
        $bQa.Dispose()

        # PDN dot (green)
        $bPdn = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 52, 211, 153))
        $g.FillRectangle($bPdn, 10, 11, 4, 3)
        $bPdn.Dispose()
    }
    elseif ($size -eq 32) {
        # 32x32: "SVN" text and two sliders
        $font = New-Object System.Drawing.Font('Arial', 9.5, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
        $sf = New-Object System.Drawing.StringFormat
        $sf.Alignment = [System.Drawing.StringAlignment]::Center
        $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
        
        $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
        $g.DrawString('SVN', $font, $textBrush, [float]($size / 2.0), [float]($size * 0.34), $sf)
        $textBrush.Dispose()
        $font.Dispose()
        $sf.Dispose()

        # Two indicator bars
        $penTrack = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(160, 255, 255, 255), 2.0)
        $g.DrawLine($penTrack, 5, 20, 27, 20)
        $g.DrawLine($penTrack, 5, 26, 27, 26)
        $penTrack.Dispose()

        # QA Knob (right)
        $bQa = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 189, 248))
        $g.FillEllipse($bQa, 20, 18, 5, 5)
        $bQa.Dispose()

        # PDN Knob (left)
        $bPdn = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 52, 211, 153))
        $g.FillEllipse($bPdn, 7, 24, 5, 5)
        $bPdn.Dispose()
    }
    else {
        # 48x48 and 128x128: Rich typography, glowing bars, QA & PDN badges
        $fontSize = [float]($size * 0.28)
        $font = New-Object System.Drawing.Font('Arial Black', $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
        $sf = New-Object System.Drawing.StringFormat
        $sf.Alignment = [System.Drawing.StringAlignment]::Center
        $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
        
        # Shadow
        $shadowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(150, 0, 0, 0))
        $g.DrawString('SVN', $font, $shadowBrush, [float]($size / 2.0 + 1.0), [float]($size * 0.32 + 1.0), $sf)
        $shadowBrush.Dispose()

        # Text
        $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
        $g.DrawString('SVN', $font, $textBrush, [float]($size / 2.0), [float]($size * 0.32), $sf)
        $textBrush.Dispose()
        $font.Dispose()
        $sf.Dispose()

        # Track 1 (QA - Cyan)
        $trackW = [float]([Math]::Max(2.5, $size * 0.05))
        $y1 = [float]($size * 0.60)
        $pen1 = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(160, 255, 255, 255), $trackW)
        $pen1.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen1.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $g.DrawLine($pen1, [float]($size * 0.18), $y1, [float]($size * 0.82), $y1)
        $pen1.Dispose()

        # Knob 1 (Right - Cyan #38bdf8)
        $knobR1 = [float]($size * 0.09)
        $knobX1 = [float]($size * 0.72)
        $bKnob1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 189, 248))
        $g.FillEllipse($bKnob1, $knobX1 - $knobR1, $y1 - $knobR1, $knobR1 * 2, $knobR1 * 2)
        $bKnob1.Dispose()

        # Track 2 (PDN - Emerald)
        $y2 = [float]($size * 0.79)
        $pen2 = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(160, 255, 255, 255), $trackW)
        $pen2.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $pen2.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $g.DrawLine($pen2, [float]($size * 0.18), $y2, [float]($size * 0.82), $y2)
        $pen2.Dispose()

        # Knob 2 (Left - Emerald #34d399)
        $knobR2 = [float]($size * 0.09)
        $knobX2 = [float]($size * 0.28)
        $bKnob2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 52, 211, 153))
        $g.FillEllipse($bKnob2, $knobX2 - $knobR2, $y2 - $knobR2, $knobR2 * 2, $knobR2 * 2)
        $bKnob2.Dispose()
    }

    $bmp.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
    Write-Output "Successfully generated: $outputPath ($size x $size)"
}

$iconsDir = Join-Path $PSScriptRoot "..\icons"
if (-not (Test-Path $iconsDir)) {
    New-Item -ItemType Directory -Path $iconsDir | Out-Null
}

Create-SVNIcon 16 (Join-Path $iconsDir "icon16.png")
Create-SVNIcon 32 (Join-Path $iconsDir "icon32.png")
Create-SVNIcon 48 (Join-Path $iconsDir "icon48.png")
Create-SVNIcon 128 (Join-Path $iconsDir "icon128.png")
