const fs = require('fs');
let c = fs.readFileSync('public/index.html', 'utf8');
c = c.split('crossorigin="anonymous"').join('referrerpolicy="no-referrer" crossorigin="anonymous"');
fs.writeFileSync('public/index.html', c);
console.log('Fixed crossorigin attributes!');
