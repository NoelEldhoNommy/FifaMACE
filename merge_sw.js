const fs = require('fs');
let swContent = fs.readFileSync('public/firebase-messaging-sw.js', 'utf8');

// Setup: Replace domain and zoneId with your own Monetag service worker values if using Monetag
const monetagContent = `self.options = {
    "domain": "YOUR_MONETAG_DOMAIN",
    "zoneId": "YOUR_MONETAG_ZONE_ID"
}
self.lary = ""
importScripts('https://YOUR_MONETAG_DOMAIN/act/files/service-worker.min.js?r=sw')

`;

if (!swContent.includes('3nbf4.com')) {
    fs.writeFileSync('public/firebase-messaging-sw.js', monetagContent + swContent);
    console.log('Merged Monetag SW into firebase-messaging-sw.js');
} else {
    console.log('Already merged.');
}
