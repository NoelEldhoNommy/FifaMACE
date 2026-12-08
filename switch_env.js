// Setup: For staging mode, optionally set STAGING_TEST_EMAIL, STAGING_TEST_PASSWORD, and FIREBASE_APPCHECK_DEBUG_TOKEN in your environment.
const fs = require('fs');
const path = require('path');

const targetEnv = process.argv[2];
if (!targetEnv || (targetEnv !== 'prod' && targetEnv !== 'staging')) {
  console.log("Usage: node switch_env.js [prod|staging]");
  process.exit(1);
}

const prodAppId = 'fifa-predictions-app';
const stagingAppId = 'fifa-predictions-staging';
const newAppId = targetEnv === 'prod' ? prodAppId : stagingAppId;

const filesToUpdate = [
  path.join(__dirname, 'public', 'index.html'),
  path.join(__dirname, 'public', 'premium.html')
];

const autoLoginCode = `
        // STAGING_AUTO_LOGIN_START
        try {
          const email = '${process.env.STAGING_TEST_EMAIL || 'REDACTED_STAGING_EMAIL'}';
          const pwd = '${process.env.STAGING_TEST_PASSWORD || 'REDACTED_STAGING_PASSWORD'}';
          let user;
          try {
            const cred = await signInWithEmailAndPassword(auth, email, pwd);
            user = cred.user;
          } catch(e) {
            const cred = await createUserWithEmailAndPassword(auth, email, pwd);
            user = cred.user;
          }
          if (user) {
            await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'userProfiles', user.uid), {
              displayName: 'Preview Admin',
              email: email,
              isAdmin: true
            }, { merge: true });
          }
        } catch(e) { 
          console.error("Auto login failed", e); 
          alert("Auto Login Failed: " + e.message + "\\nDid you enable Email/Password in Firebase Console?"); 
        }
        // STAGING_AUTO_LOGIN_END
`;

for (const file of filesToUpdate) {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf-8');
    
    // 1. Swap the App ID
    const regex = /const\s+appId\s*=\s*typeof\s+__app_id\s*!==\s*(['"])undefined\1\s*\?\s*__app_id\s*:\s*(['"])[^'"]+\2;/g;
    if (regex.test(content)) {
      const replacement = `const appId = typeof __app_id !== 'undefined' ? __app_id : '${newAppId}';`;
      content = content.replace(regex, replacement);
      console.log(`[HTML] Updated ${path.basename(file)} to use: ${newAppId}`);
    }

    // 2. Inject or Remove Auto-Login in initAuth()
    content = content.replace(/\s*\/\/\s*STAGING_AUTO_LOGIN_START[\s\S]*?\/\/\s*STAGING_AUTO_LOGIN_END\s*/g, '\n');
    
    // 3. Inject or Remove AppCheck Debug Token
    content = content.replace(/\s*self\.FIREBASE_APPCHECK_DEBUG_TOKEN\s*=\s*['"][^'"]+['"];\s*/g, '\n    ');

    if (targetEnv === 'staging') {
      const initAuthRegex = /(async function initAuth\(\)\s*\{\s*try\s*\{)/;
      if (initAuthRegex.test(content)) {
        content = content.replace(initAuthRegex, `$1${autoLoginCode}`);
        console.log(`[HTML] Injected Auto-Login into ${path.basename(file)}`);
      }
      
      const appCheckRegex = /(const appCheck = initializeAppCheck\(app,\s*\{)/;
      if (appCheckRegex.test(content)) {
        const debugToken = process.env.FIREBASE_APPCHECK_DEBUG_TOKEN || 'REDACTED_APPCHECK_DEBUG_TOKEN';
        content = content.replace(appCheckRegex, `self.FIREBASE_APPCHECK_DEBUG_TOKEN = '${debugToken}';\n    $1`);
        console.log(`[HTML] Injected AppCheck Debug Token into ${path.basename(file)}`);
      }
    } else {
      console.log(`[HTML] Removed Auto-Login & Debug Token from ${path.basename(file)} (if existed)`);
    }

    fs.writeFileSync(file, content);
  }
}

const managePollsFile = path.join(__dirname, 'functions', 'manage_user_polls.js');
if (fs.existsSync(managePollsFile)) {
  let content = fs.readFileSync(managePollsFile, 'utf-8');
  const regex = /const\s+APP_ID\s*=\s*(["'])[^"']+\1;/;
  if (regex.test(content)) {
    const replacement = `const APP_ID = "${newAppId}";`;
    content = content.replace(regex, replacement);
    fs.writeFileSync(managePollsFile, content);
    console.log(`[CLI] Updated manage_user_polls.js to use: ${newAppId}`);
  }
}

console.log(`\nSuccessfully switched environment to: ${targetEnv.toUpperCase()}`);
