const admin = require("firebase-admin");
if (!admin.apps.length) {
  admin.initializeApp();
}

async function debugStats() {
  const db = admin.firestore();
  const appId = "fifa-predictions-app";

  const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).get();
  const polls = pollsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  const predsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).get();
  const predictions = predsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
  const profiles = profilesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  profiles.forEach(profile => {
    const myPreds = predictions.filter(p => p.userId === profile.id);
    let perfect = 0; let correct = 0; let wrong = 0; let pending = 0;

    polls.forEach(poll => {
      const pred = myPreds.find(p => p.pollId === poll.id);
      if (poll.status === 'resolved') {
        if (pred) {
          const resultMatch = pred.selection === poll.result;
          const scoreMatch = resultMatch && (Number(pred.scoreA) === Number(poll.finalScoreA) && Number(pred.scoreB) === Number(poll.finalScoreB));
          if (scoreMatch) perfect++;
          else if (resultMatch) correct++;
          else wrong++;
        } else {
          wrong++;
        }
      } else {
        if (pred) {
          pending++;
        }
      }
    });

    const totalResolved = perfect + correct + wrong;
    const hitRate = totalResolved > 0 ? (((perfect + correct) / totalResolved) * 100).toFixed(0) : 0;

    console.log(`User: ${profile.displayName} (${profile.email})`);
    console.log(`  Perfect: ${perfect}`);
    console.log(`  Correct: ${correct}`);
    console.log(`  Missed: ${wrong}`);
    console.log(`  Pending: ${pending}`);
    console.log(`  Total Resolved: ${totalResolved}`);
    console.log(`  Hit Rate: ${hitRate}%`);
    console.log("---------------------------------------");
  });
}

debugStats().catch(console.error);
