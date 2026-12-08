const fs = require('fs');
let h = fs.readFileSync('public/index.html', 'utf8');
// Add ad-wrapper to all ad banner container divs that don't already have it
h = h.replace(
  /(<!\-\- Ad Banner \-\->[\r\n\s]*<div class=")(w-full flex justify-center py-4 my-6")/g,
  '$1ad-wrapper $2'
);
fs.writeFileSync('public/index.html', h);
console.log('Done - added ad-wrapper to all ad containers');
