const { calculatePoints } = require('../utils/pointsCalculator');

describe('pointsCalculator', () => {

    test('should calculate points for a standard match correctly', () => {
        const poll = {
            isKnockout: false,
            result: 'Team A',
            finalScoreA: 2,
            finalScoreB: 1
        };
        const pred = {
            selection: 'Team A',
            scoreA: 2,
            scoreB: 1
        };

        const result = calculatePoints(poll, pred);
        expect(result.isCorrect).toBe(true);
        expect(result.isPerfect).toBe(true);
        expect(result.pointsEarned).toBe(4); // 1 for result + 3 for score
    });

    test('should calculate points for a knockout match correctly', () => {
        const poll = {
            isKnockout: true,
            result: 'Team A',
            finalScoreA: 2,
            finalScoreB: 1
        };
        const pred = {
            selection: 'Team A',
            scoreA: 2,
            scoreB: 1
        };

        const result = calculatePoints(poll, pred);
        expect(result.isCorrect).toBe(true);
        expect(result.isPerfect).toBe(true);
        expect(result.pointsEarned).toBe(6); // 2 for result + 4 for score
    });

    test('should correctly award knockout draw penalty bonus points', () => {
        const poll = {
            isKnockout: true,
            result: 'Team A',
            finalScoreA: 1,
            finalScoreB: 1,
            penScoreA: 4,
            penScoreB: 3
        };
        const pred = {
            selection: 'Team A',
            scoreA: 1,
            scoreB: 1,
            penScoreA: 4,
            penScoreB: 2
        };

        const result = calculatePoints(poll, pred);
        expect(result.isCorrect).toBe(true);
        expect(result.isPerfect).toBe(true);
        // Result: 2 points
        // Perfect score (1-1): 4 points
        // Penalty A correct (4): 3 points
        // Penalty B incorrect (2 != 3): 0 points
        // Total: 2 + 4 + 3 = 9 points
        expect(result.pointsEarned).toBe(9);
    });

    test('should correctly award MOTM points', () => {
        const poll = {
            isKnockout: false,
            result: 'Team A',
            finalScoreA: 2,
            finalScoreB: 0,
            motmTeam: 'Team A',
            motmJersey: 10
        };
        const pred = {
            selection: 'Team B', // wrong selection
            scoreA: 1,
            scoreB: 2,
            motm1Team: 'Team A',
            motm1Jersey: 7,
            motm2Team: 'Team A',
            motm2Jersey: 10, // Match 2nd preference
            motm3Team: 'Team B',
            motm3Jersey: 9
        };

        const result = calculatePoints(poll, pred);
        expect(result.isCorrect).toBe(false);
        expect(result.isPerfect).toBe(false);
        // Wrong result (0), wrong score (0)
        // MOTM match on 2nd preference (6 points)
        expect(result.pointsEarned).toBe(6);
    });

    test('should award 0 points for completely wrong prediction', () => {
        const poll = {
            isKnockout: false,
            result: 'Draw',
            finalScoreA: 1,
            finalScoreB: 1
        };
        const pred = {
            selection: 'Team A',
            scoreA: 2,
            scoreB: 0
        };

        const result = calculatePoints(poll, pred);
        expect(result.isCorrect).toBe(false);
        expect(result.isPerfect).toBe(false);
        expect(result.pointsEarned).toBe(0);
    });

});
