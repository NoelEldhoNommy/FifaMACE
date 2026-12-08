const fs = require('fs');

let html = fs.readFileSync('public/index.html', 'utf8');

// The code to remove:
/*
          // Immediately load all ad iframes (they're lightweight same-origin HTML files)
          document.querySelectorAll('iframe.adsterra-ad-lazy').forEach(ifr => {
            if (!ifr.src || ifr.src === 'about:blank') {
              ifr.src = ifr.getAttribute('data-src');
            }
          });
*/

const targetRegex = /\s*\/\/\s*Immediately load all ad iframes.*?\}\);/s;
html = html.replace(targetRegex, '');

fs.writeFileSync('public/index.html', html);
console.log('Removed ad loading script logic from index.html.');
