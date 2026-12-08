const admin = require('./functions/node_modules/firebase-admin');
admin.initializeApp();
const db = admin.firestore();

const run = async () => {
    const appId = 'fifa-predictions-app';
    const profilesSnap = await db.collection('artifacts/' + appId + '/public/data/userProfiles').get();
    let targetUserId = null;
    profilesSnap.forEach(d => {
        if(d.data().email === (process.env.TARGET_USER_EMAIL || 'REDACTED_USER_EMAIL')) targetUserId = d.id;
    });

    if(!targetUserId){
        console.log('User not found!');
        return;
    }

    const pollsSnap = await db.collection('artifacts/' + appId + '/public/data/polls').get();
    const polls = [];
    pollsSnap.forEach(d => polls.push({id: d.id, ...d.data()}));

    // Find the 4 polls
    const p1 = polls.find(p => p.teamA.includes('Qatar') && p.teamB.includes('Switzerland'));
    const p2 = polls.find(p => p.teamA.includes('Australia') && p.teamB.includes('Türkiye'));
    const p3 = polls.find(p => p.teamA.includes('Haiti') && p.teamB.includes('Scotland'));
    const p4 = polls.find(p => p.teamA.includes('Brazil') && p.teamB.includes('Morocco'));

    const toInject = [
        { pollId: p1.id, selection: 'B', scoreA: 1, scoreB: 2 }, // Qatar 1 - 2 Switzerland
        { pollId: p2.id, selection: 'B', scoreA: 0, scoreB: 3 }, // Australia 0 - 3 Turkey
        { pollId: p3.id, selection: 'B', scoreA: 0, scoreB: 2 }, // Haiti 0 - 2 Scotland
        { pollId: p4.id, selection: 'A', scoreA: 2, scoreB: 1 }  // Brazil 2 - 1 Morocco
    ];

    // Delete existing predictions for this user for these polls
    const predsSnap = await db.collection('artifacts/' + appId + '/public/data/predictions')
        .where('userId', '==', targetUserId)
        .get();

    const targetPollIds = [p1.id, p2.id, p3.id, p4.id];
    let deleted = 0;
    for(const doc of predsSnap.docs) {
        if (targetPollIds.includes(doc.data().pollId)) {
            await doc.ref.delete();
            deleted++;
        }
    }
    console.log('Deleted old bad predictions:', deleted);

    for(const data of toInject) {
        await db.collection('artifacts/' + appId + '/public/data/predictions').add({
            pollId: data.pollId,
            userId: targetUserId,
            selection: data.selection,
            scoreA: data.scoreA,
            scoreB: data.scoreB,
            timestamp: new Date().toISOString()
        });
        console.log('Injected prediction for poll:', data.pollId);
    }
};

run().then(() => process.exit(0)).catch(console.error);
