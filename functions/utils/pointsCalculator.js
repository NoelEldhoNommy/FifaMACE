/**
 * Calculates the points earned by a user for a single prediction.
 * @param {Object} poll The poll object.
 * @param {Object} pred The prediction object.
 * @returns {Object} An object containing pointsEarned, isCorrect, and isPerfect.
 */
function calculatePoints(poll, pred) {
    let pointsEarned = 0;
    let isCorrect = false;
    let isPerfect = false;

    let resultPts = 1;
    let scorePts = 3;
    if (poll.isKnockout) {
        resultPts = 2;
        scorePts = 4;
    }

    if (pred.selection === poll.result) {
        pointsEarned += resultPts;
        isCorrect = true;
    }
    
    if (Number(pred.scoreA) === Number(poll.finalScoreA) && Number(pred.scoreB) === Number(poll.finalScoreB) && pred.selection === poll.result) {
        pointsEarned += scorePts;
        isPerfect = true;
    }

    if (poll.isKnockout && Number(poll.finalScoreA) === Number(poll.finalScoreB) && pred.selection === poll.result && Number(pred.scoreA) === Number(pred.scoreB)) {
        if (pred.penScoreA !== undefined && pred.penScoreA !== '') {
            if (Number(pred.penScoreA) === Number(poll.penScoreA)) pointsEarned += 3;
        }
        if (pred.penScoreB !== undefined && pred.penScoreB !== '') {
            if (Number(pred.penScoreB) === Number(poll.penScoreB)) pointsEarned += 3;
        }
    }

    if (poll.motmTeam && poll.motmJersey) {
        const motmPts = poll.isKnockout ? [10, 8, 6] : [8, 6, 4];
        if (pred.motm1Team === poll.motmTeam && Number(pred.motm1Jersey) === Number(poll.motmJersey)) {
            pointsEarned += motmPts[0];
        } else if (pred.motm2Team === poll.motmTeam && Number(pred.motm2Jersey) === Number(poll.motmJersey)) {
            pointsEarned += motmPts[1];
        } else if (pred.motm3Team === poll.motmTeam && Number(pred.motm3Jersey) === Number(poll.motmJersey)) {
            pointsEarned += motmPts[2];
        }
    }

    return { pointsEarned, isCorrect, isPerfect };
}

module.exports = { calculatePoints };
