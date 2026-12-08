---
description: deploy the project to firebase
---

**CRITICAL RULE:** For all future updates, first and foremost ALWAYS deploy to a preview channel before deploying to production.

To deploy to a preview channel, run these commands:
1. `npm run env:staging` (Switch App ID to staging database)
2. `npm test` (Ensure all automated tests pass first)
3. `npm run build` (Rebuild HTML to use staging App ID)
4. `npx -y firebase-tools hosting:channel:deploy preview_name` (or whatever name makes sense for the preview)

ONLY push to production when the user explicitly says "push to prod". When they do, use:
1. `npm run env:prod` (Switch App ID back to production database)
2. `npm run build` (Rebuild HTML to use prod App ID)
3. `npx -y firebase-tools deploy --only hosting,functions` (or whatever components are requested)
*Beware this is a windows environment, so use `;` instead of `&&` in powershell.*
