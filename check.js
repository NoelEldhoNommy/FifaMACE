const fs=require('fs');
console.log('public:', fs.readFileSync('public/index.html', 'utf8').includes('referrerpolicy="no-referrer"'));
console.log('dist:', fs.readFileSync('dist/index.html', 'utf8').includes('referrerpolicy="no-referrer"'));
