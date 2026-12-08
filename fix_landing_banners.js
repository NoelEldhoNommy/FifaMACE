const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

const regexScriptDesktop = /<script>\s*atOptions\s*=\s*\{\s*'key'\s*:\s*'YOUR_ADSTERRA_DESKTOP_KEY',\s*'format'\s*:\s*'iframe',\s*'height'\s*:\s*90,\s*'width'\s*:\s*728,\s*'params'\s*:\s*\{\}\s*\};?\s*<\/script>\s*<script\s*src="https:\/\/www\.highperformanceformat\.com\/YOUR_ADSTERRA_DESKTOP_KEY\/invoke\.js"><\/script>/g;

const replacementDesktop = `<iframe class="adsterra-ad-lazy hidden md:block" data-srcdoc="<script>var atOptions = { 'key' : 'YOUR_ADSTERRA_DESKTOP_KEY', 'format' : 'iframe', 'height' : 90, 'width' : 728, 'params' : {} };</script><script src='https://www.highperformanceformat.com/YOUR_ADSTERRA_DESKTOP_KEY/invoke.js'></script>" width="728" height="90" frameborder="0" scrolling="no" style="margin: 0 auto; border: none; overflow: hidden; background: transparent;"></iframe>`;

const regexScriptMobile = /<script>\s*atOptions\s*=\s*\{\s*'key'\s*:\s*'YOUR_ADSTERRA_MOBILE_KEY',\s*'format'\s*:\s*'iframe',\s*'height'\s*:\s*50,\s*'width'\s*:\s*320,\s*'params'\s*:\s*\{\}\s*\};?\s*<\/script>\s*<script\s*src="https:\/\/www\.highperformanceformat\.com\/YOUR_ADSTERRA_MOBILE_KEY\/invoke\.js"><\/script>/g;

const replacementMobile = `<iframe class="adsterra-ad-lazy block md:hidden" data-srcdoc="<script>var atOptions = { 'key' : 'YOUR_ADSTERRA_MOBILE_KEY', 'format' : 'iframe', 'height' : 50, 'width' : 320, 'params' : {} };</script><script src='https://www.highperformanceformat.com/YOUR_ADSTERRA_MOBILE_KEY/invoke.js'></script>" width="320" height="50" frameborder="0" scrolling="no" style="margin: 0 auto; border: none; overflow: hidden; background: transparent;"></iframe>`;

html = html.replace(regexScriptDesktop, replacementDesktop);
html = html.replace(regexScriptMobile, replacementMobile);

fs.writeFileSync('public/index.html', html);
console.log('Total Desktop lazy banners:', (html.match(/adsterra-ad-lazy hidden/g) || []).length);
console.log('Total Mobile lazy banners:', (html.match(/adsterra-ad-lazy block/g) || []).length);
