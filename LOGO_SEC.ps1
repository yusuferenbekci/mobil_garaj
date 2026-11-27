param([Parameter(Mandatory=$true)][string]$OutputPath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$picker = New-Object System.Windows.Forms.OpenFileDialog
$picker.Title = 'Mobil Garaj uygulama logosunu secin'
$picker.Filter = 'Gorseller (*.png;*.jpg;*.jpeg)|*.png;*.jpg;*.jpeg|Tum dosyalar (*.*)|*.*'
$picker.Multiselect = $false
if ($picker.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) {
  Write-Host '[HATA] Logo secilmedi.'
  exit 1
}
$source = [System.Drawing.Image]::FromFile($picker.FileName)
try {
  $s = 1024
  $bitmap = New-Object System.Drawing.Bitmap($s, $s)
  try {
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
      $graphics.Clear([System.Drawing.Color]::Transparent)
      $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
      $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $scale = [Math]::Min(($s / $source.Width), ($s / $source.Height))
      $w = [Math]::Max(1, [int][Math]::Round($source.Width * $scale))
      $h = [Math]::Max(1, [int][Math]::Round($source.Height * $scale))
      $x = [int](($s - $w) / 2)
      $y = [int](($s - $h) / 2)
      $graphics.DrawImage($source, $x, $y, $w, $h)
    } finally { $graphics.Dispose() }
    $dir = Split-Path -Parent $OutputPath
    if (!(Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $bitmap.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Host "[OK] Logo eklendi: $OutputPath (1024x1024 PNG)"
  } finally { $bitmap.Dispose() }
} finally { $source.Dispose() }
