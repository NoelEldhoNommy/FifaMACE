const admin = require("firebase-admin");
if (!admin.apps.length) {
  admin.initializeApp();
}

async function getConsistentPerformers() {
  const db = admin.firestore();
  const appId = "fifa-predictions-app";

  console.log("Fetching data from Firestore...");
  
  const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).where("status", "==", "resolved").get();
  const polls = pollsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  const predsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).get();
  const predictions = predsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
  const profiles = profilesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  console.log("Calculating consistency...");
  const userStats = [];

  profiles.forEach(profile => {
    const myPreds = predictions.filter(p => p.userId === profile.id);
    let perfect = 0; let correct = 0; let wrong = 0;

    polls.forEach(poll => {
      // Find the user's latest prediction for this poll
      const pollPreds = myPreds.filter(p => p.pollId === poll.id);
      let pred = null;
      if (pollPreds.length > 0) {
        pollPreds.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        pred = pollPreds[0];
      }

      if (pred) {
        const resultMatch = pred.selection === poll.result;
        const scoreMatch = resultMatch && (Number(pred.scoreA) === Number(poll.finalScoreA) && Number(pred.scoreB) === Number(poll.finalScoreB));
        
        if (scoreMatch) perfect++;
        else if (resultMatch) correct++;
        else wrong++;
      }
    });

    const totalResolved = perfect + correct + wrong;
    if (totalResolved > 0) {
      const hitRate = ((perfect + correct) / totalResolved) * 100;
      userStats.push({
        name: profile.displayName || 'Unknown',
        email: profile.email,
        score: profile.score || 0,
        totalResolved,
        perfect,
        correct,
        wrong,
        hitRate
      });
    }
  });

  // Filter: Minimum threshold of predictions to be considered "consistent"
  // Let's say they must have predicted at least 5 resolved matches
  const consistentThreshold = 5;
  const eligibleUsers = userStats.filter(u => u.totalResolved >= consistentThreshold);

  // Sort by hit rate descending, then by score descending to break ties
  eligibleUsers.sort((a, b) => {
    if (b.hitRate !== a.hitRate) {
      return b.hitRate - a.hitRate;
    }
    return b.score - a.score;
  });

  const topConsistent = eligibleUsers.slice(0, 10);

  console.log(`\n=== MOST CONSISTENT PERFORMERS (Min. ${consistentThreshold} Predictions) ===`);
  topConsistent.forEach((u, index) => {
    console.log(`${index + 1}. ${u.name} (${u.email})`);
    console.log(`    Hit Rate: ${u.hitRate.toFixed(1)}% | Score: ${u.score}`);
    console.log(`    Predictions: ${u.perfect} Perfect, ${u.correct} Correct, ${u.wrong} Wrong (Total: ${u.totalResolved})`);
  });
  console.log("=====================================================================");
}

getConsistentPerformers().catch(console.error);
