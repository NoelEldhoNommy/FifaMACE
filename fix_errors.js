const fs = require('fs');
let content = fs.readFileSync('public/index.html', 'utf8');

// Remove sandbox attribute
content = content.replace(/ sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"/g, '');

// Remove missing main.js
content = content.replace(/    <script src="js\/main\.js"><\/script>\r?\n/g, '');

fs.writeFileSync('public/index.html', content);
console.log('Fixed errors.');
