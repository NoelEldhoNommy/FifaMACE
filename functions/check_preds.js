const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();

async function check() {
  const preds = await db.collection("artifacts/fifa-predictions-app/public/data/predictions").where("pollId", "==", "UQ77rn0zIDfjTz5MOL6d").get();
  preds.forEach(doc => {
      const d = doc.data();
      if (d.scoreA === 0 && d.scoreB === 1) {
          console.log(doc.id, "points:", d.pointsAwarded, "isCorrect:", d.isCorrect, "isPerfect:", d.isPerfect);
      }
  });
}
check();
