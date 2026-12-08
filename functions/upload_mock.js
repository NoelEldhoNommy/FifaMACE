const admin = require("firebase-admin");
const fs = require("fs");

admin.initializeApp();

const db = admin.firestore();

async function uploadMock() {
  try {
    const rawData = fs.readFileSync("native_stats_dump.json", "utf8");
    const data = JSON.parse(rawData);

    await db.collection("liveStats").doc("WC").set(data, { merge: true });
    console.log("Successfully uploaded native_stats_dump.json to liveStats/WC");
  } catch (error) {
    console.error("Error uploading:", error);
  }
}

uploadMock();
