const fs = require('fs');
let content = fs.readFileSync('public/index.html', 'utf8');

content = content.replace(/src="adcash_468\.html\??.*?"/g, 'src="adcash_468.html?v=' + Date.now() + '"');
content = content.replace(/src="adcash_728\.html\??.*?"/g, 'src="adcash_728.html?v=' + Date.now() + '"');

fs.writeFileSync('public/index.html', content);
console.log('Done');
