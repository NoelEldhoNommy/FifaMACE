const admin = require("firebase-admin");
if (!admin.apps.length) {
  admin.initializeApp();
}

async function dumpAll() {
  const db = admin.firestore();
  const appId = "fifa-predictions-app";

  console.log("=== DUMPING ALL PROFILES ===");
  const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
  profilesSnap.forEach(doc => {
    const data = doc.data();
    console.log(`Profile: ${data.displayName} | Email: ${data.email} | ID: ${doc.id}`);
  });

  console.log("\n=== DUMPING ALL POLLS ===");
  const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).get();
  pollsSnap.forEach(doc => {
    const data = doc.data();
    console.log(`Poll ID: ${doc.id} | ${data.teamA} vs ${data.teamB} | Status: ${data.status} | CloseTime: ${new Date(data.closeTime).toISOString()}`);
  });

  console.log("\n=== DUMPING ALL PREDICTIONS ===");
  const predsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).get();
  predsSnap.forEach(doc => {
    const data = doc.data();
    console.log(`Pred ID: ${doc.id} | userId: ${data.userId} | pollId: ${data.pollId} | selection: ${data.selection}`);
  });
}

dumpAll().catch(console.error);
