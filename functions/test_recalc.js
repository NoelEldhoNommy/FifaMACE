const admin = require('firebase-admin');
// Setup: Set FIREBASE_PROJECT_ID env var or run `firebase use <your-project-id>` with GOOGLE_APPLICATION_CREDENTIALS
admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || 'YOUR_FIREBASE_PROJECT_ID' });
const db = admin.firestore();

async function run() {
  const appId = 'fifa-predictions-app';
  const now = Date.now();
  const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
  
  const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).where('status', '==', 'resolved').get();
  const recentPolls = [];
  pollsSnap.forEach(doc => {
    const p = doc.data();
    let closeMs = 0;
    if (typeof p.closeTime === 'string') closeMs = new Date(p.closeTime).getTime();
    else if (typeof p.closeTime === 'number') closeMs = p.closeTime;
    
    if (closeMs > sevenDaysAgo) {
      recentPolls.push({ id: doc.id, name: `${p.teamA} vs ${p.teamB}`, closeMs });
    }
  });
  
  const userPerfectMap = {}; 
  
  for (const poll of recentPolls) {
    const predsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`)
        .where('pollId', '==', poll.id)
        .where('isPerfect', '==', true).get();
        
    predsSnap.forEach(predDoc => {
       const pred = predDoc.data();
       if (!userPerfectMap[pred.userId]) {
           userPerfectMap[pred.userId] = { userId: pred.userId, polls: [], name: 'Unknown' };
       }
       userPerfectMap[pred.userId].polls.push(poll.name);
    });
  }
  
  const userIds = Object.keys(userPerfectMap);
  if (userIds.length > 0) {
      const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
      profilesSnap.forEach(doc => {
          if (userPerfectMap[doc.id]) {
              userPerfectMap[doc.id].name = doc.data().displayName || 'Unknown';
          }
      });
  }
  
  const champions = Object.values(userPerfectMap).sort((a, b) => b.polls.length - a.polls.length);
  
  await db.doc(`liveStats/weeklyChampions`).set({
      champions: champions,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });
  console.log("Updated liveStats/weeklyChampions");
}
run().catch(console.error);
