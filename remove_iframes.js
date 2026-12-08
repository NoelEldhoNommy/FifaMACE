const fs = require('fs');

let html = fs.readFileSync('public/index.html', 'utf8');

// Replace the iframe elements with a placeholder or just remove them
const iframeRegex = /<iframe[^>]*class="adsterra-ad-lazy[^>]*><\/iframe>/g;
html = html.replace(iframeRegex, '<!-- Ad Slot Removed -->');

fs.writeFileSync('public/index.html', html);
console.log('Removed all adsterra-ad-lazy iframes.');
