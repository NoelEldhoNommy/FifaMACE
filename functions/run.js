const admin = require("firebase-admin");
admin.initializeApp();

async function sync() { 
  const headers={'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY || 'REDACTED_API_KEY'}; 
  const mr = await (await fetch('http://api.football-data.org/v4/competitions/2000/matches', {headers})).json(); 
  const sr = await (await fetch('http://api.football-data.org/v4/competitions/2000/standings', {headers})).json(); 
  const cr = await (await fetch('http://api.football-data.org/v4/competitions/2000/scorers', {headers})).json(); 
  
  const nextMatches=[], recentMatches=[], standings=[], scorers=[]; 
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
  
  if (mr.matches) mr.matches.forEach(m => { 
    const date = formatMatchDate(m.utcDate); 
    const homeName = m.homeTeam?.shortName || m.homeTeam?.name || 'TBD'; 
    const awayName = m.awayTeam?.shortName || m.awayTeam?.name || 'TBD'; 
    const homeCrest = m.homeTeam?.crest || ''; 
    const awayCrest = m.awayTeam?.crest || ''; 
    let scoreStr = 'vs'; 
    if (['FINISHED','IN_PLAY','PAUSED'].includes(m.status)) { 
      scoreStr = `${m.score?.fullTime?.home ?? 0} - ${m.score?.fullTime?.away ?? 0}`; 
    } 
    const obj = {date, teams: [homeName, awayName], teamLogos: [homeCrest, awayCrest], score: scoreStr, odds: ''}; 
    if (['SCHEDULED','TIMED'].includes(m.status)) nextMatches.push(obj); 
    else if (['FINISHED','IN_PLAY','PAUSED'].includes(m.status)) recentMatches.push(obj); 
  }); 
  
  recentMatches.reverse(); 
  
  if (sr.standings) sr.standings.forEach(g => { 
    if (g.type === 'TOTAL' && g.table) { 
      g.table.forEach(r => standings.push({pos: r.position, teamName: r.team?.shortName || r.team?.name, groupName: g.group, matches: r.playedGames, points: r.points, diff: r.goalDifference, goals: r.goalsFor})); 
    } 
  }); 
  
  if (cr.scorers) cr.scorers.forEach(s => scorers.push({name: s.player?.name, team: s.team?.shortName || s.team?.name, points: s.goals, goals: s.goals, assists: s.assists || 0})); 
  
  const payload = {lastUpdated: admin.firestore.FieldValue.serverTimestamp(), nextMatches, recentMatches, standings, scorers};
  
  await admin.firestore().collection('liveStats').doc('WC').set(payload);
  console.log('uploaded directly to firestore liveStats/WC successfully'); 
} 
sync();
