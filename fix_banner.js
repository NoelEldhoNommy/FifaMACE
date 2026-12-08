const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

const regexDesktop = /<div class="hidden md:block">\s*<script>\s*atOptions = \{ 'key' : 'YOUR_ADSTERRA_DESKTOP_KEY', 'format' : 'iframe', 'height' : 90, 'width' : 728, 'params' : \{\} \};\s*<\/script>\s*<script src="https:\/\/www\.highperformanceformat\.com\/YOUR_ADSTERRA_DESKTOP_KEY\/invoke\.js"><\/script>\s*<\/div>/g;

const replacementDesktop = `<iframe class="adsterra-ad-lazy hidden md:block" data-srcdoc="<script>var atOptions = { 'key' : 'YOUR_ADSTERRA_DESKTOP_KEY', 'format' : 'iframe', 'height' : 90, 'width' : 728, 'params' : {} };</script><script src='https://www.highperformanceformat.com/YOUR_ADSTERRA_DESKTOP_KEY/invoke.js'></script>" width="728" height="90" frameborder="0" scrolling="no" style="margin: 0 auto; border: none; overflow: hidden; background: transparent;"></iframe>`;

const regexMobile = /<div class="block md:hidden">\s*<script>\s*atOptions = \{ 'key' : 'YOUR_ADSTERRA_MOBILE_KEY', 'format' : 'iframe', 'height' : 50, 'width' : 320, 'params' : \{\} \};\s*<\/script>\s*<script src="https:\/\/www\.highperformanceformat\.com\/YOUR_ADSTERRA_MOBILE_KEY\/invoke\.js"><\/script>\s*<\/div>/g;

const replacementMobile = `<iframe class="adsterra-ad-lazy block md:hidden" data-srcdoc="<script>var atOptions = { 'key' : 'YOUR_ADSTERRA_MOBILE_KEY', 'format' : 'iframe', 'height' : 50, 'width' : 320, 'params' : {} };</script><script src='https://www.highperformanceformat.com/YOUR_ADSTERRA_MOBILE_KEY/invoke.js'></script>" width="320" height="50" frameborder="0" scrolling="no" style="margin: 0 auto; border: none; overflow: hidden; background: transparent;"></iframe>`;

html = html.replace(regexDesktop, replacementDesktop);
html = html.replace(regexMobile, replacementMobile);

// Also replace the auth state check logic to initialize lazy ads if not premium
const oldLogic = `            if (state.currentUserProfile.isPremium === true) {
              localStorage.setItem('premium_user', 'true');
              document.body.classList.add('is-premium');
              document.querySelectorAll('.adsterra-ad, .ad-slot').forEach(el => el.remove());
            } else {
              localStorage.removeItem('premium_user');
              document.body.classList.remove('is-premium');
            }`;

const newLogic = `            if (state.currentUserProfile.isPremium === true) {
              localStorage.setItem('premium_user', 'true');
              document.body.classList.add('is-premium');
              document.querySelectorAll('.adsterra-ad, .ad-slot, .adsterra-ad-lazy').forEach(el => el.remove());
            } else {
              localStorage.removeItem('premium_user');
              document.body.classList.remove('is-premium');
              // Initialize lazy ads for non-premium
              document.querySelectorAll('iframe.adsterra-ad-lazy').forEach(ifr => {
                 if (!ifr.srcdoc) ifr.srcdoc = ifr.getAttribute('data-srcdoc');
              });
            }`;

if(html.includes(oldLogic)) {
  html = html.replace(oldLogic, newLogic);
  console.log("Updated auth state logic.");
} else {
  console.log("Could not find old auth logic to replace!");
}

fs.writeFileSync('public/index.html', html);
console.log('Replaced Desktop count:', (html.match(/adsterra-ad-lazy hidden/g) || []).length);
console.log('Replaced Mobile count:', (html.match(/adsterra-ad-lazy block/g) || []).length);
