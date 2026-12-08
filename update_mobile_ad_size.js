const fs = require('fs');
let content = fs.readFileSync('public/index.html', 'utf8');

content = content.replace(/width="468"\s+height="60"/g, 'width="300" height="100"');

fs.writeFileSync('public/index.html', content);
console.log('Regex update executed');
