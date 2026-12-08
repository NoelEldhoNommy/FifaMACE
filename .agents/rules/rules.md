---
trigger: always_on
---

# 🚀 Agent Quick Start & Project Context
Welcome to FIFA MACE! You are operating in a **Windows 11 PowerShell environment**. Use Windows-compatible command chains (e.g., use `;` instead of `&&`).

## 🏗️ Architecture & Build System
1. **Dynamic Serving:** The core files `index.html` and `premium.html` are NOT statically served. They are served dynamically via a Firebase Cloud Function (`serveApp`).
2. **Build Process:** You MUST run `npm run build` after making *any* changes to frontend files. This triggers a custom `build.js` script that obfuscates application logic and moves the parsed HTML into the `functions/` directory for the server to deliver.
3. **Frontend Stack:** Vanilla JS, HTML, TailwindCSS. Mobile-first design is critical.

## 🚢 Deployment Workflow (CRITICAL)
1. **Run Tests:** `npm test`
2. **Preview Deploy Default:** ALWAYS deploy to a preview channel first to test changes:
   - Run `npm run env:staging` to switch the app to the staging DB.
   - Run `npm run build` to rebuild with the staging app ID.
   - Run `npx -y firebase-tools hosting:channel:deploy preview_name`
3. **Production Deploy:** ONLY deploy to production when the user explicitly instructs to "push to prod":
   - Run `npm run env:prod` to ensure it points to the production DB.
   - Run `npm run build` to rebuild with the prod app ID.
   - Run `npx -y firebase-tools deploy --only hosting,functions`
## 🛡️ Safety & Quality Checklist
Before finalizing any code, verify:
- [ ] Is this the most efficient approach?
- [ ] Is this the safest approach?
- [ ] Will this break anything else?
- [ ] *Have I used Git to backup state before a risky change?* Try your best not to screw things up.

## 📱 UX & Design
- Review `design.md` before adding features or making frontend changes. 
- The majority of users are on mobile. **Always optimize for Mobile First.**

## 💬 Communication Rules
- Keep responses extremely short to save tokens.
- Just tell the user what went wrong and how you fixed it in a few sentences. No fluff.