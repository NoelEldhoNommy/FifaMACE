const puppeteer = require("puppeteer");
const cheerio = require("cheerio");
const admin = require("firebase-admin");

admin.initializeApp({
  projectId: "demo-fifaprediction"
});

(async () => {
    console.log("Starting native-stats scraper...");
    const browser = await puppeteer.launch({
        headless: "new"
    });

    try {
        const page = await browser.newPage();
        await page.goto("https://native-stats.org/competition/WC/", { waitUntil: "networkidle2" });
        
        console.log("Waiting for tables...");
        await page.waitForSelector('#top_scorer_table tbody tr', { timeout: 15000 }).catch(() => console.log("Timeout waiting for scorers"));
        await new Promise(r => setTimeout(r, 2000));

        const html = await page.content();
        const $ = cheerio.load(html);

        const nextMatches = [];
        $('#next_matches tr').each((_, el) => {
            const date = $(el).find('th').text().trim();
            const teams = [];
            $(el).find('td:nth-child(2) img').each((i, img) => {
                teams.push($(img).attr('src'));
            });
            const teamNames = [];
            $(el).find('td:nth-child(2) span.hidden.md\\:inline-block').each((i, span) => {
                teamNames.push($(span).text().trim());
            });
            const scoreStr = $(el).find('td:nth-child(3)').text().trim();
            const oddsStr = $(el).find('td:nth-child(4)').text().trim();
            if (date) nextMatches.push({ date, teams: teamNames, teamLogos: teams, score: scoreStr, odds: oddsStr });
        });

        const recentMatches = [];
        $('#last_matches tr').each((_, el) => {
            const date = $(el).find('th').text().trim();
            const teams = [];
            $(el).find('td:nth-child(2) img').each((i, img) => {
                teams.push($(img).attr('src'));
            });
            const teamNames = [];
            $(el).find('td:nth-child(2) span.hidden.md\\:inline-block').each((i, span) => {
                teamNames.push($(span).text().trim());
            });
            const scoreStr = $(el).find('td:nth-child(3)').text().trim();
            const oddsStr = $(el).find('td:nth-child(4)').text().trim();
            if (date) recentMatches.push({ date, teams: teamNames, teamLogos: teams, score: scoreStr, odds: oddsStr });
        });

        const standings = [];
        $('table').each((_, table) => {
            const thText = $(table).find('th').first().text().trim();
            if (thText === 'Pos' || thText.includes('Pos')) {
                $(table).find('tbody tr').each((i, tr) => {
                    const pos = $(tr).find('td').eq(0).text().trim();
                    const teamName = $(tr).find('td').eq(1).text().trim();
                    const matches = $(tr).find('td').eq(2).text().trim();
                    const points = $(tr).find('td').eq(3).text().trim();
                    const diff = $(tr).find('td').eq(4).text().trim();
                    const goals = $(tr).find('td').eq(5).text().trim();
                    if (pos) standings.push({ pos, teamName, matches, points, diff, goals });
                });
            }
        });

        const scorers = [];
        $('#top_scorer_table tbody tr').each((_, el) => {
            const name = $(el).find('td').eq(0).text().trim();
            const team = $(el).find('td').eq(1).text().trim();
            const points = $(el).find('td').eq(2).text().trim();
            const goals = $(el).find('td').eq(3).text().trim();
            const assists = $(el).find('td').eq(4).text().trim();
            if (name) scorers.push({ name, team, points, goals, assists });
        });

        console.log(`Parsed: ${nextMatches.length} next, ${recentMatches.length} recent, ${standings.length} standings, ${scorers.length} scorers.`);

        const dataPayload = {
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
            nextMatches,
            recentMatches,
            standings,
            scorers
        };

        // Write to local json file to be safe so I can read it during development without firebase emulator
        const fs = require('fs');
        fs.writeFileSync('native_stats_dump.json', JSON.stringify(dataPayload, null, 2));

        console.log("Dumped to native_stats_dump.json");
    } catch (err) {
        console.error("Error:", err);
    } finally {
        await browser.close();
    }
})();
