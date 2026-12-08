const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');
html = html.replace(/allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox/g, 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
fs.writeFileSync('public/index.html', html);
console.log('Removed allow-same-origin from sandbox');
