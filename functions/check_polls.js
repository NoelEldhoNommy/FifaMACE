const admin = require('firebase-admin');
// Setup: Set FIREBASE_PROJECT_ID env var or run `firebase use <your-project-id>` with GOOGLE_APPLICATION_CREDENTIALS
admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || 'YOUR_FIREBASE_PROJECT_ID' });
const db = admin.firestore();

async function run() {
  const pollsSnap = await db.collection('artifacts/fifa-predictions-app/public/data/polls').where('status', '==', 'resolved').get();
  console.log(`Resolved polls: ${pollsSnap.size}`);
  
  const now = Date.now();
  const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
  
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
  
  console.log(`Recent polls (last 7 days): ${recentPolls.length}`);
  
  for (const poll of recentPolls) {
    const predsSnap = await db.collection('artifacts/fifa-predictions-app/public/data/predictions').where('pollId', '==', poll.id).where('isPerfect', '==', true).get();
    console.log(`Poll ${poll.name}: ${predsSnap.size} perfect predictions`);
  }
}
run().catch(console.error);
