const fs = require('fs-extra');
const path = require('path');
const cheerio = require('cheerio');
const JavaScriptObfuscator = require('javascript-obfuscator');

const publicDir = path.join(__dirname, 'public');
const distDir = path.join(__dirname, 'dist');
const functionsDir = path.join(__dirname, 'functions');

async function build() {
  console.log('Cleaning dist directory...');
  await fs.emptyDir(distDir);

  console.log('Copying public files to dist...');
  await fs.copy(publicDir, distDir);

  const indexPath = path.join(distDir, 'index.html');
  console.log('Reading index.html...');
  const htmlContent = await fs.readFile(indexPath, 'utf-8');

  console.log('Parsing HTML...');
  const $ = cheerio.load(htmlContent);

  console.log('Finding target scripts...');
  // Find the specific module script containing the application logic
  const scriptTags = $('script[type="module"]');
  
  let targetScriptFound = false;

  scriptTags.each((index, element) => {
    const scriptContent = $(element).html();
    
    // Check if this is the Firebase logic script
    if (scriptContent && scriptContent.includes('import { initializeApp }')) {
      targetScriptFound = true;
      console.log('Obfuscating application logic...');
      
      const obfuscationResult = JavaScriptObfuscator.obfuscate(scriptContent, {
        compact: true,
        controlFlowFlattening: true,
        controlFlowFlatteningThreshold: 0.75,
        deadCodeInjection: true,
        deadCodeInjectionThreshold: 0.4,
        debugProtection: false,
        debugProtectionInterval: 0,
        disableConsoleOutput: false, // keep console logs if they want them
        identifierNamesGenerator: 'hexadecimal',
        log: false,
        numbersToExpressions: true,
        renameGlobals: false, // critical to avoid breaking global bindings like window.switchView
        selfDefending: true,
        simplify: true,
        splitStrings: true,
        splitStringsChunkLength: 10,
        stringArray: true,
        stringArrayCallsTransform: true,
        stringArrayCallsTransformThreshold: 0.5,
        stringArrayEncoding: ['base64'],
        stringArrayIndexShift: true,
        stringArrayRotate: true,
        stringArrayShuffle: true,
        stringArrayWrappersCount: 1,
        stringArrayWrappersChainedCalls: true,
        stringArrayWrappersParametersMaxCount: 2,
        stringArrayWrappersType: 'variable',
        stringArrayThreshold: 0.75,
        unicodeEscapeSequence: false
      });

      // Replace the inner HTML with the obfuscated code
      $(element).html('\n' + obfuscationResult.getObfuscatedCode() + '\n');
    }
  });

  if (!targetScriptFound) {
    console.warn('WARNING: Target module script not found! No obfuscation applied.');
  } else {
    console.log('Application logic successfully obfuscated.');
  }

  // Handle other html files (e.g., 404.html) if they have module scripts
  const files = await fs.readdir(distDir);
  for (const file of files) {
    if (file.endsWith('.html') && file !== 'index.html') {
      console.log(`Processing ${file}...`);
      const filePath = path.join(distDir, file);
      const content = await fs.readFile(filePath, 'utf-8');
      const fileDOM = cheerio.load(content);
      let fileModified = false;

      fileDOM('script[type="module"]').each((idx, el) => {
        const sc = fileDOM(el).html();
        if (sc && sc.trim().length > 0) {
           const obfuscated = JavaScriptObfuscator.obfuscate(sc, { compact: true, controlFlowFlattening: true, renameGlobals: false }).getObfuscatedCode();
           fileDOM(el).html('\n' + obfuscated + '\n');
           fileModified = true;
        }
      });

      if (fileModified) {
        await fs.writeFile(filePath, fileDOM.html());
        console.log(`Saved obfuscated ${file}`);
      }
    }
  }

  console.log('Writing obfuscated index.html to dist/ for static hosting...');
  await fs.writeFile(indexPath, $.html());
  
  console.log('Build complete! Obfuscated index.html is in dist/ ready for static hosting.');
}

build().catch(console.error);
