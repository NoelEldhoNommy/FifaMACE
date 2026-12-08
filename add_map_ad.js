const fs = require('fs');
let content = fs.readFileSync('public/index.html', 'utf8');

const targetStr = "      </div>\r\n      <!-- Live Player Distribution -->";
const targetStrUnix = "      </div>\n      <!-- Live Player Distribution -->";

const bannerHtml = `
      <!-- Ad Banner -->
      <div class="ad-wrapper w-full flex justify-center py-4 my-6">
        <div class="hidden md:block">
          <iframe src="adcash_728.html?v=${Date.now()}" width="728" height="90" frameborder="0" scrolling="no"></iframe>
        </div>
        <div class="block md:hidden">
          <iframe src="adcash_468.html?v=${Date.now()}" width="468" height="60" frameborder="0" scrolling="no"></iframe>
        </div>
      </div>
`;

if (content.includes(targetStr)) {
  content = content.replace(targetStr, "      </div>\r\n" + bannerHtml + "\r\n      <!-- Live Player Distribution -->");
  console.log("Replaced Windows newlines");
} else if (content.includes(targetStrUnix)) {
  content = content.replace(targetStrUnix, "      </div>\n" + bannerHtml + "\n      <!-- Live Player Distribution -->");
  console.log("Replaced Unix newlines");
} else {
  console.log("Target not found!");
}

fs.writeFileSync('public/index.html', content);
