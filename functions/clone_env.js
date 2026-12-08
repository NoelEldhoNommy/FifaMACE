const admin = require("firebase-admin");
const readline = require("readline");

admin.initializeApp();
const db = admin.firestore();

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, res));

async function run() {
  console.log("=== Firestore Environment Cloner ===");
  console.log("This will copy data from one App ID prefix to another within the same database.");
  const sourceAppId = (await ask("Source App ID (e.g. fifa-predictions-app): ")).trim();
  const targetAppId = (await ask("Target App ID (e.g. fifa-predictions-staging): ")).trim();

  if (!sourceAppId || !targetAppId) {
    console.log("Source and Target App IDs are required.");
    process.exit(1);
  }
  if (sourceAppId === targetAppId) {
    console.log("Source and Target cannot be the same.");
    process.exit(1);
  }

  const collectionsToClone = ["polls", "predictions", "userProfiles"];

  console.log(`\nCloning from [${sourceAppId}] to [${targetAppId}]...`);
  const ok = (await ask("Type 'YES' to confirm: ")).trim();
  if (ok !== "YES") {
    console.log("Cancelled.");
    process.exit(0);
  }

  for (const colName of collectionsToClone) {
    const sourcePath = `artifacts/${sourceAppId}/public/data/${colName}`;
    const targetPath = `artifacts/${targetAppId}/public/data/${colName}`;
    
    console.log(`\nReading from: ${sourcePath}`);
    const snap = await db.collection(sourcePath).get();
    if (snap.empty) {
      console.log(`No documents found in ${sourcePath}.`);
      continue;
    }

    console.log(`Copying ${snap.size} documents to ${targetPath}...`);
    
    const docs = snap.docs;
    // Firestore batches have a limit of 500 writes
    const CHUNK_SIZE = 450;
    
    for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
      const batch = db.batch();
      const chunk = docs.slice(i, i + CHUNK_SIZE);
      
      for (const doc of chunk) {
        const targetRef = db.collection(targetPath).doc(doc.id);
        batch.set(targetRef, doc.data());
      }
      
      await batch.commit();
      console.log(`  -> Committed batch of ${chunk.length} documents...`);
    }

    console.log(`✔ Finished copying ${docs.length} documents for ${colName}`);
  }

  console.log("\nDone! Environment successfully cloned.");
  process.exit(0);
}

run().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
