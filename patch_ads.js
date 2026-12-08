const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');
// Fix any previously added bad sandboxes if I ran it before
html = html.replace(/<iframe sandbox="[^"]+" class="adsterra-ad-lazy/g, '<iframe class="adsterra-ad-lazy');
// Add correct sandbox
html = html.replace(/<iframe class="adsterra-ad-lazy/g, '<iframe sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" class="adsterra-ad-lazy');

// Also fix the dynamic ad creation in index.html line 2304+
// It uses testFrame
// We should also check for any ad dynamically injected via innerHTML
fs.writeFileSync('public/index.html', html);
console.log('Fixed iframes in index.html');
