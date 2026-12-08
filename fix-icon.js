const { Jimp } = require('jimp');

async function run() {
  try {
    const bg = new Jimp({ width: 512, height: 512, color: 0x07080aff });
    
    // We'll use the 192x192 icon the user provided in AppIcons as the source,
    // and composite it into the center of a black canvas to ensure no transparency.
    const icon = await Jimp.read('public/AppIcons/android/mipmap-xxxhdpi/ic_launcher.png');
    
    // Resize the icon to 380x380 (which gives plenty of padding so the circle mask doesn't cut the logo)
    icon.resize({ w: 380, h: 380 });
    
    // Composite the icon into the center (512 - 380) / 2 = 66
    bg.composite(icon, 66, 66);
    
    await bg.write('public/maskable-icon-512.png');
    console.log('SUCCESS');
  } catch(e) {
    console.error(e);
  }
}

run();
