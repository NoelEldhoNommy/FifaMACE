const fs = require('fs');
let content = fs.readFileSync('public/index.html', 'utf8');

// Remove the top dashboard banner
const dashboardBannerRegex = /      <!-- Adcash 468x60 Dashboard Banner -->\r?\n      <div class="ad-wrapper w-full flex justify-center mb-6">\r?\n          <iframe src="adcash_468\.html".*?<\/iframe>\r?\n      <\/div>\r?\n\r?\n/g;
content = content.replace(dashboardBannerRegex, '');

// Replace the responsive Ad Banner slots (hidden md:block / block md:hidden)
const responsiveBannerRegex = /      <!-- Ad Banner -->\r?\n      <div class="ad-wrapper w-full flex justify-center py-4 my-6">\r?\n        <div class="hidden md:block">\r?\n          <!-- Ad Slot Removed -->\r?\n        <\/div>\r?\n        <div class="block md:hidden">\r?\n          <!-- Ad Slot Removed -->\r?\n        <\/div>\r?\n      <\/div>/g;

const responsiveBannerReplacement = `      <!-- Ad Banner -->
      <div class="ad-wrapper w-full flex justify-center py-4 my-6">
        <div class="hidden md:block">
          <iframe src="adcash_728.html" width="728" height="90" frameborder="0" scrolling="no" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
        </div>
        <div class="block md:hidden">
          <iframe src="adcash_468.html" width="468" height="60" frameborder="0" scrolling="no" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
        </div>
      </div>`;

content = content.replace(responsiveBannerRegex, responsiveBannerReplacement);

// Replace the simple adsterra-ad slots
const simpleBannerRegex = /        <div class="ad-wrapper adsterra-ad w-full flex justify-center py-4 my-6">\r?\n          <!-- Ad Slot Removed -->\r?\n          <!-- Ad Slot Removed -->\r?\n        <\/div>/g;

const simpleBannerReplacement = `        <div class="ad-wrapper adsterra-ad w-full flex justify-center py-4 my-6">
          <div class="hidden md:block">
            <iframe src="adcash_728.html" width="728" height="90" frameborder="0" scrolling="no" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
          </div>
          <div class="block md:hidden">
            <iframe src="adcash_468.html" width="468" height="60" frameborder="0" scrolling="no" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe>
          </div>
        </div>`;

content = content.replace(simpleBannerRegex, simpleBannerReplacement);

fs.writeFileSync('public/index.html', content);
console.log('Replaced successfully.');
