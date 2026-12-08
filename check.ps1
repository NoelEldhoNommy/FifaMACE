Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile('c:\Users\purva\Documents\projects\fifaprediction\public\og-image-small.jpg')
Write-Host "$($img.Width)x$($img.Height)"
$img.Dispose()
