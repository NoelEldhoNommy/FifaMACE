// Setup: Set FOOTBALL_DATA_API_KEY and GA_PROPERTY_ID in functions/.env (or Firebase Functions secrets)
// and run `firebase use <your-project-id>` (or update .firebaserc) before deploying.
const { onDocumentUpdated, onDocumentDeleted, onDocumentCreated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const { BetaAnalyticsDataClient } = require('@google-analytics/data');
const { calculatePoints } = require('./utils/pointsCalculator');

admin.initializeApp();


exports.footballDataProxy = onRequest({ cors: true }, async (req, res) => {
    try {
        const url = new URL("https://api.football-data.org/v4/matches");
        // Forward query params
        for (const [key, val] of Object.entries(req.query)) {
            url.searchParams.append(key, val);
        }

        const apiKey = process.env.FOOTBALL_DATA_API_KEY;
        if (!apiKey) {
            return res.status(500).send({ error: "Missing API Key" });
        }

        const response = await fetch(url.toString(), {
            headers: {
                'X-Auth-Token': apiKey
            }
        });
        const data = await response.json();
        res.status(response.status).send(data);
    } catch (err) {
        console.error("Football Data API Error:", err);
        res.status(500).send({ error: err.message });
    }
});



exports.onPollUpdate = onDocumentUpdated("artifacts/{appId}/public/data/polls/{pollId}", async (event) => {
    const beforeData = event.data.before.data();
    const afterData = event.data.after.data();

    // Status hasn't changed, ignore
    if (beforeData.status === afterData.status) return;

    const db = admin.firestore();
    const pollId = event.params.pollId;
    const appId = event.params.appId;

    // Check if newly published to send push notifications
    if (beforeData.status === "draft" && afterData.status === "published") {
        try {
            await sendFCMNotification(
                'New Match Prediction! ⚽️',
                `${afterData.teamA} vs ${afterData.teamB} is now open for predictions!`
            );
            // Mark as notified so the scheduled notifyNewPolls doesn't send a duplicate
            await event.data.after.ref.update({ newNotified: true });
        } catch (err) {
            console.error("Error sending new poll notifications", err);
        }
    }

    // Get all predictions for this poll
    const predictionsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`)
        .where("pollId", "==", pollId)
        .get();

    if (predictionsSnap.empty) return;

    // Deduplicate: keep only latest prediction per user for this poll
    const userPredMap = {};
    predictionsSnap.forEach(docSnap => {
        const pred = docSnap.data();
        const existing = userPredMap[pred.userId];
        if (!existing || new Date(pred.timestamp) > new Date(existing.data.timestamp)) {
            userPredMap[pred.userId] = { ref: docSnap.ref, data: pred };
        }
    });
    const dedupedPreds = Object.values(userPredMap);

    const batches = [];
    let currentBatch = db.batch();
    let opCount = 0;

    function getBatch() {
        if (opCount >= 490) {
            batches.push(currentBatch);
            currentBatch = db.batch();
            opCount = 0;
        }
        opCount++;
        return currentBatch;
    }

    // CASE 1: Poll was resolved
    if (afterData.status === "resolved") {
        let winningSelection = afterData.result;
        let finalScoreA = afterData.finalScoreA;
        let finalScoreB = afterData.finalScoreB;
        const isKnockout = afterData.isKnockout;
        const matchEndedIn = afterData.matchEndedIn || 'FT';

        dedupedPreds.forEach(({ ref, data: pred }) => {
            const oldPointsAwarded = typeof pred.pointsAwarded === 'number' ? pred.pointsAwarded : 0;
            const oldIsCorrect = pred.isCorrect ? 1 : 0;
            const oldIsPerfect = pred.isPerfect ? 1 : 0;
            
            // Note: If the poll was already resolved before this update, it means we are re-calculating (e.g. MOTM was added).
            // We must deduct the old points before adding the new ones so we don't double-count.
            let pointsToDeduct = 0;
            let correctToDeduct = 0;
            let perfectToDeduct = 0;
            if (beforeData.status === "resolved") {
                pointsToDeduct = oldPointsAwarded;
                correctToDeduct = oldIsCorrect;
                perfectToDeduct = oldIsPerfect;
            }

            const { pointsEarned, isCorrect, isPerfect } = calculatePoints(afterData, pred);
            
            getBatch().set(ref, { pointsAwarded: pointsEarned, status: "resolved", isCorrect: isCorrect, isPerfect: isPerfect }, { merge: true });
            
            const pointsDifference = pointsEarned - pointsToDeduct;
            const correctDifference = (isCorrect ? 1 : 0) - correctToDeduct;
            const perfectDifference = (isPerfect ? 1 : 0) - perfectToDeduct;

            const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${pred.userId}`);
            const updates = {};
            
            // Only increment resolvedPredictions if it wasn't already resolved
            if (beforeData.status !== "resolved") {
                updates.resolvedPredictions = FieldValue.increment(1);
            }
            
            if (pointsDifference !== 0) updates.score = FieldValue.increment(pointsDifference);
            if (correctDifference !== 0) updates.correctPredictions = FieldValue.increment(correctDifference);
            if (perfectDifference !== 0) updates.perfectPredictions = FieldValue.increment(perfectDifference);
            
            if (Object.keys(updates).length > 0) {
                getBatch().set(profileRef, updates, { merge: true });
            }
        });
        
        // Recalculate weekly champions after a poll is resolved
        getBatch().commit().then(() => {
            recalcWeeklyChampions(db, appId).catch(console.error);
        }).catch(err => console.error("Error committing batch:", err));
        return; // we committed manually to ensure order
    }

    // CASE 2: Poll was UN-resolved (reverted back to draft/published)
    if (beforeData.status === "resolved" && afterData.status !== "resolved") {
        dedupedPreds.forEach(({ ref, data: pred }) => {
            const pointsToDeduct = pred.pointsAwarded || 0;
            const wasCorrect = pred.isCorrect ? 1 : 0;
            const wasPerfect = pred.isPerfect ? 1 : 0;
            
            getBatch().set(ref, { pointsAwarded: 0, status: "pending", isCorrect: FieldValue.delete(), isPerfect: FieldValue.delete() }, { merge: true });
            
            const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${pred.userId}`);
            const updates = { resolvedPredictions: FieldValue.increment(-1) };
            if (pointsToDeduct > 0) updates.score = FieldValue.increment(-pointsToDeduct);
            if (wasCorrect > 0) updates.correctPredictions = FieldValue.increment(-wasCorrect);
            if (wasPerfect > 0) updates.perfectPredictions = FieldValue.increment(-wasPerfect);
            getBatch().set(profileRef, updates, { merge: true });
        });
    }

    // Commit batches first
    if (opCount > 0) batches.push(currentBatch);
    for (const b of batches) {
        await b.commit();
    }


});


exports.onPollDelete = onDocumentDeleted("artifacts/{appId}/public/data/polls/{pollId}", async (event) => {
    const pollData = event.data.previous.data();
    const db = admin.firestore();
    const pollId = event.params.pollId;
    const appId = event.params.appId;

    const predictionsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`)
        .where("pollId", "==", pollId)
        .get();

    if (predictionsSnap.empty) return;

    const batches = [];
    let currentBatch = db.batch();
    let opCount = 0;

    function getBatch() {
        if (opCount >= 490) {
            batches.push(currentBatch);
            currentBatch = db.batch();
            opCount = 0;
        }
        opCount++;
        return currentBatch;
    }

    const affectedUsers = new Set();

    // Clean up orphaned predictions and record affected users
    predictionsSnap.forEach(docSnap => {
        const pred = docSnap.data();
        if (pollData.status === "resolved") {
            const pointsToDeduct = pred.pointsAwarded || 0;
            const wasCorrect = pred.isCorrect ? 1 : 0;
            const wasPerfect = pred.isPerfect ? 1 : 0;

            const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${pred.userId}`);
            const updates = { lockedPredictions: FieldValue.increment(-1), resolvedPredictions: FieldValue.increment(-1) };
            if (pointsToDeduct > 0) updates.score = FieldValue.increment(-pointsToDeduct);
            if (wasCorrect > 0) updates.correctPredictions = FieldValue.increment(-wasCorrect);
            if (wasPerfect > 0) updates.perfectPredictions = FieldValue.increment(-wasPerfect);
            getBatch().set(profileRef, updates, { merge: true });
        } else {
            const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${pred.userId}`);
            getBatch().set(profileRef, { lockedPredictions: FieldValue.increment(-1) }, { merge: true });
        }
        getBatch().delete(docSnap.ref);
    });

    if (opCount > 0) batches.push(currentBatch);
    for (const b of batches) {
        await b.commit();
    }


});

const { onSchedule } = require("firebase-functions/v2/scheduler");

exports.syncFootballDataWC = onSchedule({
    schedule: "every 10 minutes",
    timeoutSeconds: 60,
    memory: "256MiB"
}, async (event) => {
    console.log("Starting football-data.org sync...");
    const apiKey = process.env.FOOTBALL_DATA_API_KEY;
    if (!apiKey) {
        console.error("Missing FOOTBALL_DATA_API_KEY");
        return;
    }
    const headers = { 'X-Auth-Token': apiKey };

    try {
        const matchesRes = await fetch("http://api.football-data.org/v4/competitions/2000/matches", { headers });
        const matchesData = await matchesRes.json();
        
        const standingsRes = await fetch("http://api.football-data.org/v4/competitions/2000/standings", { headers });
        const standingsData = await standingsRes.json();
        
        const scorersRes = await fetch("http://api.football-data.org/v4/competitions/2000/scorers", { headers });
        const scorersData = await scorersRes.json();

        const formatMatchDate = (utcStr) => {
            const d = new Date(utcStr);
            return d.toLocaleString('en-US', {
                timeZone: 'Asia/Kolkata',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23'
            }) + ' IST';
        };

        const nextMatches = [];
        const recentMatches = [];

        if (matchesData.matches) {
            matchesData.matches.forEach(m => {
                const date = formatMatchDate(m.utcDate);
                const homeName = m.homeTeam?.shortName || m.homeTeam?.name || 'TBD';
                const awayName = m.awayTeam?.shortName || m.awayTeam?.name || 'TBD';
                const homeCrest = m.homeTeam?.crest || '';
                const awayCrest = m.awayTeam?.crest || '';
                
                let scoreStr = "vs";
                if (m.status === "FINISHED" || m.status === "IN_PLAY" || m.status === "PAUSED") {
                    scoreStr = `${m.score?.fullTime?.home ?? 0} - ${m.score?.fullTime?.away ?? 0}`;
                }

                const matchObj = {
                    id: m.id,
                    stage: m.stage,
                    timestamp: m.utcDate,
                    date,
                    teams: [homeName, awayName],
                    teamLogos: [homeCrest, awayCrest],
                    score: scoreStr,
                    odds: "" // Removed odds as they require premium
                };

                if (m.status === "SCHEDULED" || m.status === "TIMED") {
                    nextMatches.push(matchObj);
                } else if (m.status === "FINISHED" || m.status === "IN_PLAY" || m.status === "PAUSED") {
                    recentMatches.push(matchObj);
                }
            });
        }
        
        recentMatches.reverse(); // simple reverse so the latest finished is first

        const standings = [];
        if (standingsData.standings) {
            standingsData.standings.forEach(group => {
                if (group.type === "TOTAL" && group.table) {
                    group.table.forEach(row => {
                        standings.push({
                            pos: row.position,
                            teamName: row.team?.shortName || row.team?.name,
                            groupName: group.group,
                            matches: row.playedGames,
                            points: row.points,
                            diff: row.goalDifference,
                            goals: row.goalsFor
                        });
                    });
                }
            });
        }

        const scorers = [];
        if (scorersData.scorers) {
            scorersData.scorers.forEach(s => {
                scorers.push({
                    name: s.player?.name,
                    team: s.team?.shortName || s.team?.name,
                    points: s.goals,
                    goals: s.goals,
                    assists: s.assists || 0
                });
            });
        }

        const dataPayload = {
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
            nextMatches,
            recentMatches,
            standings,
            scorers
        };

        const db = admin.firestore();
        await db.collection('liveStats').doc('WC').set(dataPayload);
        console.log("Successfully fetched football-data and synced to liveStats/WC");

    } catch (err) {
        console.error("API sync error:", err);
    }
});

const { onCall, HttpsError } = require("firebase-functions/v2/https");

exports.adminRecalcScores = onCall(async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Must be logged in.");
    const db = admin.firestore();
    const appId = request.data.appId || "fifa-predictions-app";

    const adminRef = await db.doc(`artifacts/${appId}/public/data/userProfiles/${request.auth.uid}`).get();
    if (!adminRef.exists || adminRef.data().isAdmin !== true) {
        throw new HttpsError("permission-denied", "Must be admin.");
    }

    // 1. Delete duplicate predictions (keep latest per user per poll)
    const allPreds = await db.collection(`artifacts/${appId}/public/data/predictions`).get();
    const groups = {};
    allPreds.forEach(doc => {
        const pred = doc.data();
        const key = `${pred.pollId}_${pred.userId}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push({ ref: doc.ref, timestamp: pred.timestamp });
    });

    let dupesDeleted = 0;
    const delBatches = [];
    let delBatch = db.batch();
    let delOps = 0;
    for (const entries of Object.values(groups)) {
        if (entries.length > 1) {
            entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            entries.slice(1).forEach(d => {
                delBatch.delete(d.ref);
                dupesDeleted++;
                delOps++;
                if (delOps % 400 === 0) { delBatches.push(delBatch); delBatch = db.batch(); }
            });
        }
    }
    if (delOps > 0) { if (delOps % 400 !== 0) delBatches.push(delBatch); }
    for (const b of delBatches) { await b.commit(); }

    // 2. Get all resolved polls
    const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).where("status", "==", "resolved").get();
    const polls = {};
    pollsSnap.forEach(doc => { polls[doc.id] = doc.data(); });

    // 3. Get clean predictions (after dedup deletion) and calculate scores
    const predictionsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).get();
    const userStats = {};
    const updateBatches = [];
    let updateBatch = db.batch();
    let updateOps = 0;

    predictionsSnap.forEach(doc => {
        const pred = doc.data();
        if (!userStats[pred.userId]) userStats[pred.userId] = { score: 0, locked: 0, correct: 0, perfect: 0, resolved: 0 };
        
        userStats[pred.userId].locked += 1;

        if (polls[pred.pollId]) {
            userStats[pred.userId].resolved += 1;
            const poll = polls[pred.pollId];
            let pointsEarned = 0;
            let isCorrect = false;
            let isPerfect = false;

            const { calculatePoints } = require('./utils/pointsCalculator');
            const { pointsEarned: pts, isCorrect: corr, isPerfect: perf } = calculatePoints(poll, pred);
            
            pointsEarned += pts;
            isCorrect = corr;
            isPerfect = perf;

            if (isCorrect) userStats[pred.userId].correct += 1;
            if (isPerfect) userStats[pred.userId].perfect += 1;

            userStats[pred.userId].score += pointsEarned;
            
            // Fix prediction document itself if it's missing isCorrect/isPerfect flags
            updateBatch.set(doc.ref, { pointsAwarded: pointsEarned, status: "resolved", isCorrect, isPerfect }, { merge: true });
            updateOps++;
            if (updateOps % 400 === 0) { updateBatches.push(updateBatch); updateBatch = db.batch(); }
        }
    });

    if (updateOps > 0 && updateOps % 400 !== 0) updateBatches.push(updateBatch);
    for (const b of updateBatches) { await b.commit(); }

    // 4. Update ALL user profiles (set calculated score and stats, or 0 if none)
    const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
    const batches = [];
    let batch = db.batch();
    let count = 0;

    profilesSnap.forEach(doc => {
        const stats = userStats[doc.id] || { score: 0, locked: 0, correct: 0, perfect: 0, resolved: 0 };
        batch.update(doc.ref, { 
            score: stats.score,
            lockedPredictions: stats.locked,
            correctPredictions: stats.correct,
            perfectPredictions: stats.perfect,
            resolvedPredictions: stats.resolved
        });
        count++;
        if (count % 400 === 0) {
            batches.push(batch);
            batch = db.batch();
        }
    });

    if (count % 400 !== 0) batches.push(batch);
    for (const b of batches) { await b.commit(); }

    return { success: true, usersUpdated: count, resolvedPolls: Object.keys(polls).length, dupesDeleted };
});


exports.deleteUserAccount = onCall(async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Must be logged in.");

    const db = admin.firestore();
    const uid = request.auth.uid;
    const targetUserId = request.data.userId;
    const appId = request.data.appId || "fifa-predictions-app";

    let isAdmin = false;
    const adminRef = await db.doc(`artifacts/${appId}/public/data/userProfiles/${uid}`).get();
    if (adminRef.exists && adminRef.data().isAdmin === true) {
        isAdmin = true;
    }

    if (targetUserId && targetUserId !== uid && !isAdmin) {
        throw new HttpsError("permission-denied", "Cannot delete another user.");
    }

    const deleteUid = targetUserId || uid;

    try {
        await admin.auth().deleteUser(deleteUid);
    } catch (err) {
        console.error("Auth delete error", err);
    }

    const batch = db.batch();

    const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${deleteUid}`);
    batch.delete(profileRef);

    const predictionsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`).where("userId", "==", deleteUid).get();
    predictionsSnap.forEach(doc => batch.delete(doc.ref));

    const quizzesSnap = await db.collection(`artifacts/${appId}/public/data/quizResponses`).where("userId", "==", deleteUid).get();
    quizzesSnap.forEach(doc => batch.delete(doc.ref));

    await batch.commit();

    return { success: true };
});

exports.adminResetData = onCall(async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Must be logged in.");
    const db = admin.firestore();
    const appId = request.data.appId || "fifa-predictions-app";
    const resetType = request.data.resetType;

    const adminRef = await db.doc(`artifacts/${appId}/public/data/userProfiles/${request.auth.uid}`).get();
    if (!adminRef.exists || adminRef.data().isAdmin !== true) {
        throw new HttpsError("permission-denied", "Must be admin.");
    }

    async function deleteQueryBatch(query) {
        const snapshot = await query.get();
        if (snapshot.size === 0) return;

        const batch = db.batch();
        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        await batch.commit();

        process.nextTick(() => {
            deleteQueryBatch(query);
        });
    }

    try {
        if (resetType === 'userHistory') {
            const targetUserId = request.data.userId;
            if (!targetUserId) throw new HttpsError("invalid-argument", "Missing userId for userHistory reset.");

            await deleteQueryBatch(db.collection(`artifacts/${appId}/public/data/quizResponses`).where("userId", "==", targetUserId).limit(400));
            await deleteQueryBatch(db.collection(`artifacts/${appId}/public/data/predictions`).where("userId", "==", targetUserId).limit(400));

            const profileRef = db.doc(`artifacts/${appId}/public/data/userProfiles/${targetUserId}`);
            await profileRef.update({ score: 0 });
        }

        if (resetType === 'trivia' || resetType === 'all') {
            await deleteQueryBatch(db.collection(`artifacts/${appId}/public/data/quizzes`).limit(400));
            await deleteQueryBatch(db.collection(`artifacts/${appId}/public/data/quizResponses`).limit(400));
        }

        if (resetType === 'predictions' || resetType === 'all') {
            await deleteQueryBatch(db.collection(`artifacts/${appId}/public/data/polls`).limit(400));
            await deleteQueryBatch(db.collection(`artifacts/${appId}/public/data/predictions`).limit(400));

            // Also reset all user scores to 0
            const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
            const batch = db.batch();
            let count = 0;
            profilesSnap.forEach(doc => {
                batch.update(doc.ref, { score: 0 });
                count++;
            });
            if (count > 0) await batch.commit();
        }

        if (resetType === 'all') {
            // Delete all user auth accounts except the admin making the request
            const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
            const uidsToDelete = [];
            profilesSnap.forEach(doc => {
                if (doc.id !== request.auth.uid) {
                    uidsToDelete.push(doc.id);
                }
            });

            for (let i = 0; i < uidsToDelete.length; i += 1000) {
                const chunk = uidsToDelete.slice(i, i + 1000);
                await admin.auth().deleteUsers(chunk);
            }

            await deleteQueryBatch(db.collection(`artifacts/${appId}/public/data/userProfiles`).where("__name__", "!=", request.auth.uid).limit(400));
        }

        return { success: true };
    } catch (err) {
        console.error("Error resetting data:", err);
        throw new HttpsError("internal", err.message);
    }
});
// Helper: replace {teamA} and {teamB} placeholders in notification text
function replaceTemplateVars(text, poll) {
    return (text || '').replace(/\{teamA\}/g, poll.teamA || 'Team A').replace(/\{teamB\}/g, poll.teamB || 'Team B');
}

exports.notifyClosingPolls = onSchedule({
    schedule: "every 15 minutes",
    timeoutSeconds: 60,
    memory: "256MiB"
}, async (event) => {
    const db = admin.firestore();
    const appId = "fifa-predictions-app";

    // Read admin settings
    const settingsSnap = await db.doc(`artifacts/${appId}/public/data/notificationAutomations/closing_poll`).get();
    const settings = settingsSnap.exists ? settingsSnap.data() : { enabled: true };
    if (settings.enabled === false) { console.log('closing_poll automation disabled by admin'); return; }

    const timeBeforeMs = (settings.timeBeforeCloseMinutes || 60) * 60 * 1000;
    const now = Date.now();

    const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`)
        .where('status', '==', 'published')
        .get();

    if (pollsSnap.empty) return;

    for (const docSnap of pollsSnap.docs) {
        const poll = docSnap.data();
        if (poll.closeNotified) continue;

        // Check if we're within the notification window
        const closeTime = poll.closeTime ? new Date(poll.closeTime).getTime() : 0;
        if (!closeTime || (closeTime - now) > timeBeforeMs || now > closeTime) continue;

        const title = settings.title ? replaceTemplateVars(settings.title, poll) : `Poll Closing Soon! ⏰`;
        const body = settings.body ? replaceTemplateVars(settings.body, poll) : `${poll.teamA} vs ${poll.teamB} is closing soon. Lock in your prediction!`;

        await sendFCMNotification(title, body);
        await docSnap.ref.update({ closeNotified: true });
    }
});



exports.gaStatsProxy = onRequest({ cors: true }, async (req, res) => {
    try {
        const propertyId = process.env.GA_PROPERTY_ID || 'REDACTED_GA_PROPERTY_ID';
        const analyticsDataClient = new BetaAnalyticsDataClient();

        const [response] = await analyticsDataClient.runReport({
            property: `properties/${propertyId}`,
            dateRanges: [
                {
                    startDate: '30daysAgo',
                    endDate: 'today',
                },
            ],
            dimensions: [
                {
                    name: 'country',
                },
            ],
            metrics: [
                {
                    name: 'totalUsers',
                },
            ],
        });

        const data = response.rows.map(row => {
            return {
                country: row.dimensionValues[0].value,
                totalUsers: parseInt(row.metricValues[0].value, 10)
            };
        });

        // Filter out zero users and '(not set)'
        const filteredData = data.filter(d => d.totalUsers > 0 && d.country !== '(not set)');
        
        // Sort by total users descending
        filteredData.sort((a, b) => b.totalUsers - a.totalUsers);

        // Cache on the CDN for 1 hour to minimize costs and API quota usage
        res.set('Cache-Control', 'public, max-age=3600, s-maxage=3600');
        res.status(200).send(filteredData);
    } catch (err) {
        console.error("GA Data API Error:", err);
        res.status(500).send({ error: err.message });
    }
});

// --- Custom Notification Functions ---

// Helper: send FCM to all users with pushEnabled + fcmToken
async function sendFCMNotification(title, body) {
    try {
        const db = admin.firestore();
        const appId = 'fifa-predictions-app';
        const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`)
            .where('pushEnabled', '==', true)
            .get();

        const tokens = [];
        const tokenToDoc = new Map();
        profilesSnap.forEach(docSnap => {
            const data = docSnap.data();
            if (data.fcmToken) {
                tokens.push(data.fcmToken);
                tokenToDoc.set(data.fcmToken, docSnap.ref);
            }
        });

        if (tokens.length === 0) {
            console.log('No FCM tokens found, skipping notification.');
            return 0;
        }

        const message = {
            notification: {
                title: title,
                body: body || ''
            },
            webpush: {
                notification: {
                    icon: 'https://fifa-mace.web.app/soccer.svg',
                    badge: 'https://fifa-mace.web.app/soccer.svg'
                },
                fcmOptions: {
                    link: 'https://fifa-mace.web.app'
                }
            },
            tokens: tokens
        };

        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(`FCM sent: ${response.successCount} success, ${response.failureCount} failures`);

        // Clean up stale tokens
        if (response.failureCount > 0) {
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    const errorCode = resp.error?.code;
                    if (errorCode === 'messaging/registration-token-not-registered' ||
                        errorCode === 'messaging/invalid-registration-token') {
                        const staleToken = tokens[idx];
                        const docRef = tokenToDoc.get(staleToken);
                        if (docRef) {
                            docRef.update({ fcmToken: FieldValue.delete(), pushEnabled: false });
                            console.log('Removed stale FCM token for user.');
                        }
                    }
                }
            });
        }

        return response.successCount;
    } catch (e) {
        console.error('FCM notification error:', e);
        return 0;
    }
}

// Instant notifications: trigger when a new customNotification doc is created
exports.onCustomNotificationCreated = onDocumentCreated(
    "artifacts/{appId}/public/data/customNotifications/{notifId}",
    async (event) => {
        const data = event.data.data();
        if (!data) return;

        // If it has a scheduledTime, skip — the scheduler will handle it
        if (data.scheduledTime) {
            console.log(`Notification ${event.params.notifId} is scheduled for ${data.scheduledTime}, skipping instant send.`);
            return;
        }

        // Send immediately
        console.log(`Sending instant notification: "${data.title}"`);
        const sentCount = await sendFCMNotification(data.title, data.body);

        // Mark as sent
        await event.data.ref.update({
            sent: true,
            sentAt: new Date().toISOString(),
            sentCount: sentCount
        });
        console.log(`Instant notification sent to ${sentCount} devices.`);
    }
);

// Scheduled notifications: check every 15 minutes for due notifications
exports.processScheduledNotifications = onSchedule({
    schedule: "every 15 minutes",
    timeoutSeconds: 120,
    memory: "256MiB"
}, async (event) => {
    const db = admin.firestore();
    const appId = "fifa-predictions-app";
    const now = new Date().toISOString();

    const notifsSnap = await db.collection(`artifacts/${appId}/public/data/customNotifications`)
        .where('sent', '==', false)
        .get();

    if (notifsSnap.empty) return;

    for (const docSnap of notifsSnap.docs) {
        const data = docSnap.data();

        // Only process scheduled notifications that are due
        if (!data.scheduledTime) continue; // instant ones are handled by the trigger
        if (data.scheduledTime > now) continue; // not yet time

        console.log(`Processing scheduled notification: "${data.title}" (scheduled for ${data.scheduledTime})`);
        const sentCount = await sendFCMNotification(data.title, data.body);

        await docSnap.ref.update({
            sent: true,
            sentAt: new Date().toISOString(),
            sentCount: sentCount
        });
        console.log(`Scheduled notification sent to ${sentCount} devices.`);
    }
});

exports.onPollPublished = onDocumentWritten(
    "artifacts/{appId}/public/data/polls/{pollId}",
    async (event) => {
        const dataAfter = event.data.after.data();
        const dataBefore = event.data.before ? event.data.before.data() : null;

        if (!dataAfter) return; // Document deleted

        const isNewlyPublished = dataAfter.status === 'published' &&
                                 (!dataBefore || dataBefore.status !== 'published');

        if (isNewlyPublished && dataAfter.newNotified !== true) {
            const db = admin.firestore();
            const appId = event.params.appId;

            // Read admin settings
            const settingsSnap = await db.doc(`artifacts/${appId}/public/data/notificationAutomations/new_poll`).get();
            const settings = settingsSnap.exists ? settingsSnap.data() : { enabled: true };
            if (settings.enabled === false) { 
                console.log('new_poll automation disabled by admin'); 
                return; 
            }

            const title = settings.title ? replaceTemplateVars(settings.title, dataAfter) : 'New Match Poll! ⚽';
            const body = settings.body ? replaceTemplateVars(settings.body, dataAfter) : `${dataAfter.teamA} vs ${dataAfter.teamB} is now open for predictions.`;
            
            await sendFCMNotification(title, body);
            await event.data.after.ref.update({ newNotified: true });
        }
    }
);

exports.notifyGracePeriodPolls = onSchedule({
    schedule: "every 15 minutes",
    timeoutSeconds: 60,
    memory: "256MiB"
}, async (event) => {
    const db = admin.firestore();
    const appId = "fifa-predictions-app";

    // Read admin settings
    const settingsSnap = await db.doc(`artifacts/${appId}/public/data/notificationAutomations/grace_period`).get();
    const settings = settingsSnap.exists ? settingsSnap.data() : { enabled: true };
    if (settings.enabled === false) { console.log('grace_period automation disabled by admin'); return; }

    const now = Date.now();
    const graceMinutes = settings.timeAfterCloseMinutes || 60;
    const graceWindowMs = graceMinutes * 60 * 1000;
    const nowIso = new Date(now).toISOString();
    const windowStartIso = new Date(now - graceWindowMs).toISOString();

    const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`)
        .where('status', '==', 'published')
        .where('closeTime', '<=', nowIso)
        .where('closeTime', '>', windowStartIso)
        .get();

    if (pollsSnap.empty) return;

    for (const docSnap of pollsSnap.docs) {
        const poll = docSnap.data();
        if (poll.graceNotified) continue;

        const pollId = docSnap.id;

        const predsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`)
            .where('pollId', '==', pollId)
            .get();

        const predictedUserIds = new Set();
        predsSnap.forEach(p => predictedUserIds.add(p.data().userId));

        const title = settings.title ? replaceTemplateVars(settings.title, poll) : 'Premium Grace Period! ⏱️';
        const body = settings.body ? replaceTemplateVars(settings.body, poll) : `You missed the regular deadline for ${poll.teamA} vs ${poll.teamB}, but as a Donater member you still have time to lock in!`;
        await sendFCMNotification(title, body);

        await docSnap.ref.update({ graceNotified: true });
    }
});

async function recalcWeeklyChampions(db, appId) {
    try {
        const now = Date.now();
        const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
        
        const pollsSnap = await db.collection(`artifacts/${appId}/public/data/polls`).where('status', '==', 'resolved').get();
        const recentPolls = [];
        pollsSnap.forEach(doc => {
            const p = doc.data();
            let closeMs = 0;
            if (typeof p.closeTime === 'string') closeMs = new Date(p.closeTime).getTime();
            else if (typeof p.closeTime === 'number') closeMs = p.closeTime;
            
            if (closeMs > sevenDaysAgo) {
                recentPolls.push({ id: doc.id, name: `${p.teamA} vs ${p.teamB}` });
            }
        });
        
        const userPerfectMap = {}; 
        
        for (const poll of recentPolls) {
            const predsSnap = await db.collection(`artifacts/${appId}/public/data/predictions`)
                .where('pollId', '==', poll.id)
                .where('isPerfect', '==', true).get();
                
            predsSnap.forEach(predDoc => {
                const pred = predDoc.data();
                if (!userPerfectMap[pred.userId]) {
                    userPerfectMap[pred.userId] = { userId: pred.userId, polls: [], name: 'Unknown' };
                }
                userPerfectMap[pred.userId].polls.push(poll.name);
            });
        }
        
        const userIds = Object.keys(userPerfectMap);
        if (userIds.length > 0) {
            const profilesSnap = await db.collection(`artifacts/${appId}/public/data/userProfiles`).get();
            profilesSnap.forEach(doc => {
                if (userPerfectMap[doc.id]) {
                    userPerfectMap[doc.id].name = doc.data().displayName || 'Unknown';
                }
            });
        }
        
        const champions = Object.values(userPerfectMap).sort((a, b) => b.polls.length - a.polls.length);
        
        await db.doc(`liveStats/weeklyChampions`).set({
            champions: champions,
            updatedAt: FieldValue.serverTimestamp()
        });
    } catch (err) {
        console.error("Error in recalcWeeklyChampions:", err);
    }
}

exports.newsProxy = onRequest({ cors: true }, async (req, res) => {
    try {
        const url = "https://news.google.com/rss/search?q=FIFA+World+Cup+2026&hl=en-IN&gl=IN&ceid=IN:en";
        const response = await fetch(url);
        const text = await response.text();
        res.set('Content-Type', 'application/xml');
        res.status(200).send(text);
    } catch (err) {
        console.error("News Fetch Error:", err);
        res.status(500).send({ error: err.message });
    }
});
