const fs = require('fs');

let html = fs.readFileSync('public/index.html', 'utf8');

// Replace desktop ads
html = html.replace(/data-srcdoc="<script>var atOptions = { 'key' : 'YOUR_ADSTERRA_DESKTOP_KEY'.*?<\/script>"/g, 'data-src="/ad_desktop.html"');

// Replace mobile ads
html = html.replace(/data-srcdoc="<script>var atOptions = { 'key' : 'YOUR_ADSTERRA_MOBILE_KEY'.*?<\/script>"/g, 'data-src="/ad_mobile.html"');

// Replace IntersectionObserver logic
html = html.replace(/if \(!ifr\.srcdoc\) ifr\.srcdoc = ifr\.getAttribute\('data-srcdoc'\);/g, "if (!ifr.src) ifr.src = ifr.getAttribute('data-src');");

fs.writeFileSync('public/index.html', html);
console.log('Fixed srcdoc to src!');
