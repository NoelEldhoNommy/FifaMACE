const fs = require('fs');
let c = fs.readFileSync('public/index.html', 'utf8');
c = c.split('referrerpolicy="no-referrer" crossorigin="anonymous"').join('');
c = c.split('crossorigin="anonymous"').join('');
fs.writeFileSync('public/index.html', c);
console.log('Removed crossorigin!');
