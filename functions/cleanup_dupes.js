const admin = require("firebase-admin");
admin.initializeApp();

async function cleanupDuplicates() {
  const db = admin.firestore();
  const appId = "fifa-predictions-app";

  console.log("Scanning for duplicate predictions...\n");

  const predictionsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).get();

  // Group by pollId + userId, keep latest
  const groups = {};
  predictionsSnap.forEach(doc => {
    const pred = doc.data();
    const key = `${pred.pollId}_${pred.userId}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push({ id: doc.id, ref: doc.ref, timestamp: pred.timestamp, data: pred });
  });

  // Find duplicates
  const toDelete = [];
  for (const [key, entries] of Object.entries(groups)) {
    if (entries.length > 1) {
      // Sort by timestamp descending, keep the latest
      entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      const kept = entries[0];
      const dupes = entries.slice(1);
      console.log(`Duplicate: ${key}`);
      console.log(`  Keeping: ${kept.id} (${kept.timestamp})`);
      dupes.forEach(d => {
        console.log(`  Deleting: ${d.id} (${d.timestamp})`);
        toDelete.push(d.ref);
      });
    }
  }

  if (toDelete.length === 0) {
    console.log("\nNo duplicates found! Database is clean.");
    return;
  }

  console.log(`\nDeleting ${toDelete.length} duplicate predictions...`);

  // Batch delete
  let batch = db.batch();
  let count = 0;
  for (const ref of toDelete) {
    batch.delete(ref);
    count++;
    if (count % 400 === 0) {
      await batch.commit();
      batch = db.batch();
    }
  }
  if (count % 400 !== 0) {
    await batch.commit();
  }

  console.log(`Done! Deleted ${count} duplicates.`);
}

cleanupDuplicates().catch(console.error);
