const admin = require("firebase-admin");
admin.initializeApp();

async function recalculate() {
  const db = admin.firestore();
  const appId = "fifa-predictions-app";
  
  // --- STEP 0: Find and delete duplicate predictions ---
  console.log("Scanning for duplicate predictions...");
  const allPredsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).get();
  
  const groups = {};
  allPredsSnap.forEach(doc => {
    const pred = doc.data();
    const key = `${pred.pollId}_${pred.userId}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push({ id: doc.id, ref: doc.ref, timestamp: pred.timestamp });
  });

  const toDelete = [];
  for (const [key, entries] of Object.entries(groups)) {
    if (entries.length > 1) {
      entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      const dupes = entries.slice(1);
      dupes.forEach(d => toDelete.push(d.ref));
      console.log(`  Duplicate: ${key} — keeping 1, deleting ${dupes.length}`);
    }
  }

  if (toDelete.length > 0) {
    let delBatch = db.batch();
    let delCount = 0;
    for (const ref of toDelete) {
      delBatch.delete(ref);
      delCount++;
      if (delCount % 400 === 0) {
        await delBatch.commit();
        delBatch = db.batch();
      }
    }
    if (delCount % 400 !== 0) await delBatch.commit();
    console.log(`Deleted ${delCount} duplicates.\n`);
  } else {
    console.log("No duplicates found.\n");
  }

  // --- STEP 1: Recalculate scores ---
  console.log("Recalculating scores...");
  const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).where("status", "==", "resolved").get();
  const polls = {};
  pollsSnap.forEach(doc => {
    polls[doc.id] = doc.data();
  });
  console.log(`Found ${Object.keys(polls).length} resolved polls.`);

  const predictionsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).get();
  const userScores = {};
  
  // Deduplicate: keep only one prediction per user per poll (latest by timestamp)
  const predMap = {}; // key: `pollId_userId` -> { doc, data }
  predictionsSnap.forEach(doc => {
    const pred = doc.data();
    const key = `${pred.pollId}_${pred.userId}`;
    if (!predMap[key] || new Date(pred.timestamp) > new Date(predMap[key].data.timestamp)) {
      predMap[key] = { doc, data: pred };
    }
  });

  const uniquePreds = Object.values(predMap);
  console.log(`Found ${predictionsSnap.size} total predictions, ${uniquePreds.length} unique (after dedup).`);

  uniquePreds.forEach(({ data: pred }) => {
    if (polls[pred.pollId]) {
      const poll = polls[pred.pollId];
      const winningSelection = poll.result;
      const finalScoreA = poll.finalScoreA;
      const finalScoreB = poll.finalScoreB;
      const isKnockout = poll.isKnockout;
      const matchEndedIn = poll.matchEndedIn || 'FT';
      
      let pointsEarned = 0;
      let effSel = pred.selection;
      let effSA = pred.scoreA;
      let effSB = pred.scoreB;

      const { calculatePoints } = require('./utils/pointsCalculator');
      
      // recalc.js has a slight nuance where it uses effSel, effSA, effSB variables.
      // But they are just pred.selection, pred.scoreA, pred.scoreB.
      // Wait, in recalc.js it uses winningSelection instead of poll.result. Let's make sure calculatePoints uses poll.result.
      // Wait, let's map winningSelection to poll.result and effSel etc to pred properties for calculatePoints.
      const mockPoll = { ...poll, result: winningSelection, isKnockout };
      const mockPred = { ...pred, selection: effSel, scoreA: effSA, scoreB: effSB };
      
      const { pointsEarned: pts, isCorrect: corr, isPerfect: perf } = calculatePoints(mockPoll, mockPred);
      
      pointsEarned = pts;
      let isCorrect = corr;
      let isPerfect = perf;
      
      // We must push the updated points to the prediction document as well
      pred.pointsAwarded = pointsEarned;
      pred.isCorrect = isCorrect;
      pred.isPerfect = isPerfect;

      if (pointsEarned > 0) {
        if (!userScores[pred.userId]) userScores[pred.userId] = 0;
        userScores[pred.userId] += pointsEarned;
      }
    }
  });

  console.log(`Calculated scores for ${Object.keys(userScores).length} users.`);

  let batch = db.batch();
  let count = 0;
  
  // Save predictions
  for (const { doc: predDoc, data: pred } of uniquePreds) {
    if (polls[pred.pollId]) {
      batch.set(predDoc.ref, { 
        pointsAwarded: pred.pointsAwarded, 
        isCorrect: pred.isCorrect, 
        isPerfect: pred.isPerfect,
        status: "resolved"
      }, { merge: true });
      count++;
      if (count % 400 === 0) {
        await batch.commit();
        batch = db.batch();
      }
    }
  }
  
  for (const [userId, score] of Object.entries(userScores)) {
    const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${userId}`);
    batch.set(profileRef, { score: score }, { merge: true });
    count++;
    
    if (count % 400 === 0) {
      await batch.commit();
      batch = db.batch();
    }
  }
  
  // also handle users who have predictions but 0 score (we should set them to 0 just to be safe)
  // wait, the userScores only has users who earned points. Let's just grab ALL user profiles and set score to what we calculated or 0.
  const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
  const allUserIds = [];
  profilesSnap.forEach(doc => allUserIds.push(doc.id));
  
  for (const userId of allUserIds) {
    if (userScores[userId] === undefined) {
      const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${userId}`);
      batch.set(profileRef, { score: 0 }, { merge: true });
      count++;
      
      if (count % 400 === 0) {
        await batch.commit();
        batch = db.batch();
      }
    }
  }
  
  if (count % 400 !== 0) {
    await batch.commit();
  }

  console.log(`Successfully updated scores for ${count} users.`);
}

recalculate().catch(console.error);
