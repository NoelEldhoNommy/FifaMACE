const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  
  await page.goto('https://fifa-mace.web.app', { waitUntil: 'networkidle2' });
  
  // Wait for the leaderboard to be visible
  await page.waitForSelector('#leaderboard-list', { timeout: 10000 }).catch(() => console.log('Timeout waiting for leaderboard'));
  
  // Extract all img src attributes
  const imgSrcs = await page.evaluate(() => {
    const imgs = document.querySelectorAll('img');
    return Array.from(imgs).map(img => ({
      src: img.getAttribute('src'),
      className: img.className
    }));
  });
  
  console.log('Found IMGs:', JSON.stringify(imgSrcs, null, 2));
  
  await browser.close();
})();
