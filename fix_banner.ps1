Add-Type -AssemblyName System.Drawing
$original = [System.Drawing.Image]::FromFile('c:\Users\purva\Documents\projects\fifaprediction\public\og-image-small.jpg')
$bmp = New-Object System.Drawing.Bitmap(1200, 630)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::Black)
$g.DrawImage($original, 0, 15, 1200, 600)
$g.Dispose()
$original.Dispose()

$codecs = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()
$jpegCodec = $codecs | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encoderParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encoderParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 80L)

$bmp.Save('c:\Users\purva\Documents\projects\fifaprediction\public\og-image-banner.jpg', $jpegCodec, $encoderParams)
$bmp.Dispose()
