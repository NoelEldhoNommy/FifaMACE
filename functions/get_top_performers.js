const admin = require("firebase-admin");
if (!admin.apps.length) {
  admin.initializeApp();
}

async function getTopPerformers() {
  const db = admin.firestore();
  const appId = "fifa-predictions-app";
  
  const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
  const profiles = profilesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  // Filter out users with no score or 0 score to get actual performers
  const performers = profiles.filter(p => p.score > 0);

  // Sort by score descending
  performers.sort((a, b) => (b.score || 0) - (a.score || 0));

  // Get top 10
  const topPerformers = performers.slice(0, 10);

  console.log("=== TOP PERFORMERS ===");
  topPerformers.forEach((p, index) => {
    console.log(`${index + 1}. ${p.displayName || 'Unknown'} (${p.email}) - Score: ${p.score}`);
  });
  console.log("======================");
}

getTopPerformers().catch(console.error);
