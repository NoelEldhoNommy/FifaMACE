const admin = require("firebase-admin");
admin.initializeApp();

async function debugUser() {
  const db = admin.firestore();
  const appId = "fifa-predictions-app";

  // Find the user by email
  const targetEmail = process.env.TARGET_USER_EMAIL || "REDACTED_USER_EMAIL";
  
  console.log("=== DEBUGGING USER SCORES ===\n");
  
  // 1. Find user profile
  const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
  let targetProfile = null;
  profilesSnap.forEach(doc => {
    const data = doc.data();
    if (data.email === targetEmail) {
      targetProfile = { id: doc.id, ...data };
    }
  });

  if (!targetProfile) {
    console.log("User not found by email:", targetEmail);
    return;
  }

  console.log("PROFILE FOUND:");
  console.log("  ID:", targetProfile.id);
  console.log("  Name:", targetProfile.displayName);
  console.log("  Score in DB:", targetProfile.score, `(type: ${typeof targetProfile.score})`);
  console.log("");

  // 2. Get ALL resolved polls
  const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).where("status", "==", "resolved").get();
  console.log("RESOLVED POLLS:");
  const polls = {};
  pollsSnap.forEach(doc => {
    const data = doc.data();
    polls[doc.id] = data;
    console.log(`  Poll ${doc.id}:`);
    console.log(`    ${data.teamA} vs ${data.teamB}`);
    console.log(`    Result: ${data.result}`);
    console.log(`    Final Score: ${data.finalScoreA} (type: ${typeof data.finalScoreA}) - ${data.finalScoreB} (type: ${typeof data.finalScoreB})`);
  });
  console.log("");

  // 3. Get ALL predictions for this user (not just resolved ones)
  const predsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`)
    .where("userId", "==", targetProfile.id)
    .get();

  console.log(`PREDICTIONS FOR ${targetProfile.displayName} (${predsSnap.size} total):`);
  let calculatedTotal = 0;

  predsSnap.forEach(doc => {
    const pred = doc.data();
    const poll = polls[pred.pollId];
    
    console.log(`\n  Prediction ${doc.id}:`);
    console.log(`    pollId: ${pred.pollId}`);
    console.log(`    selection: ${pred.selection} (type: ${typeof pred.selection})`);
    console.log(`    scoreA: ${pred.scoreA} (type: ${typeof pred.scoreA})`);
    console.log(`    scoreB: ${pred.scoreB} (type: ${typeof pred.scoreB})`);
    console.log(`    status: ${pred.status}`);
    console.log(`    pointsAwarded: ${pred.pointsAwarded} (type: ${typeof pred.pointsAwarded})`);

    if (poll) {
      console.log(`    --- vs poll data ---`);
      console.log(`    poll.result: ${poll.result} (type: ${typeof poll.result})`);
      console.log(`    selection === result? ${pred.selection === poll.result}`);
      console.log(`    scoreA match (===)? ${pred.scoreA === poll.finalScoreA}`);
      console.log(`    scoreA match (Number)? ${Number(pred.scoreA) === Number(poll.finalScoreA)}`);
      console.log(`    scoreB match (===)? ${pred.scoreB === poll.finalScoreB}`);
      console.log(`    scoreB match (Number)? ${Number(pred.scoreB) === Number(poll.finalScoreB)}`);
      
      let points = 0;
      if (pred.selection === poll.result) points += 1;
      if (Number(pred.scoreA) === Number(poll.finalScoreA) && Number(pred.scoreB) === Number(poll.finalScoreB) && pred.selection === poll.result) points += 3;
      console.log(`    CALCULATED POINTS: ${points}`);
      calculatedTotal += points;
    } else {
      console.log(`    (poll not resolved or not found)`);
    }
  });

  console.log(`\n=== SUMMARY ===`);
  console.log(`  Score stored in Firestore: ${targetProfile.score}`);
  console.log(`  Score we calculated just now: ${calculatedTotal}`);
  console.log(`  Match? ${targetProfile.score === calculatedTotal}`);
}

debugUser().catch(console.error);
