const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();

async function fix() {
  const pollRef = db.collection("artifacts/fifa-predictions-app/public/data/polls").doc("UQ77rn0zIDfjTz5MOL6d");
  
  // Set to published to revert points
  await pollRef.update({ status: "published" });
  console.log("Set to published");
  
  // Wait 3 seconds for CF to process
  await new Promise(r => setTimeout(r, 3000));
  
  // Resolve again
  await pollRef.update({ 
      status: "resolved",
      result: "B",
      finalScoreA: 0,
      finalScoreB: 1
  });
  console.log("Resolved again");
}
fix();
