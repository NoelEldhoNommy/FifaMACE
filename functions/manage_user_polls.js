/**
 * manage_user_polls.js
 * Admin-only interactive CLI to view and manage a user's poll attendance.
 *
 * Usage (from the functions/ directory):
 *   node manage_user_polls.js
 *
 * firebase-admin is already installed in functions/node_modules.
 */

const admin = require("firebase-admin");
const readline = require("readline");

// ─── CLI EMOJI FLAG STRIPPER ──────────────────────────────────────────────────
// Overrides stdout to strip flag emojis and their preceding space. This fixes
// alignment and formatting issues in the CLI (e.g., rendering "Curaçaocw") 
// without mutating the underlying Firestore data that includes flags.
const fmt = (s) => typeof s === "string" ? s.replace(/\s*([\u{1F1E6}-\u{1F1FF}]{2}|[\u{1F3F4}][\u{E0060}-\u{E007F}]+)/gu, "") : s;
const _origWrite = process.stdout.write.bind(process.stdout);
process.stdout.write = (chunk, encoding, fd) => {
  if (typeof chunk === "string") chunk = fmt(chunk);
  return _origWrite(chunk, encoding, fd);
};
const _origLog = console.log.bind(console);
console.log = (...args) => _origLog(...args.map(fmt));

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const APP_ID = "fifa-predictions-app";
const COL = (col) => `artifacts/${APP_ID}/public/data/${col}`;

// ─── COLORS (no extra deps) ───────────────────────────────────────────────────
const g = (s) => `\x1b[32m${s}\x1b[0m`;   // green
const y = (s) => `\x1b[33m${s}\x1b[0m`;   // yellow
const c = (s) => `\x1b[36m${s}\x1b[0m`;   // cyan
const r = (s) => `\x1b[31m${s}\x1b[0m`;   // red
const b = (s) => `\x1b[1m${s}\x1b[0m`;    // bold
const d = (s) => `\x1b[2m${s}\x1b[0m`;    // dim
const m = (s) => `\x1b[35m${s}\x1b[0m`;   // magenta

// ─── READLINE ─────────────────────────────────────────────────────────────────
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, res));

// ─── INIT ─────────────────────────────────────────────────────────────────────
admin.initializeApp();
const db = admin.firestore();

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function matchLabel(poll) {
  return `${poll.teamA} vs ${poll.teamB}`;
}

function statusBadge(status) {
  const map = { published: g("OPEN"), closed: y("CLOSED"), resolved: c("RESOLVED"), draft: d("DRAFT") };
  return map[status] || d(status);
}

function sep() { console.log(d("─".repeat(62))); }

function header(title) {
  console.log();
  sep();
  console.log(b(c(`   ${title}`)));
  sep();
}

async function pause() { await ask(d("\n   [Enter to continue] ")); }

// ─── DATA ─────────────────────────────────────────────────────────────────────
async function fetchAllPolls() {
  const snap = await db.collection(COL("polls")).get();
  const polls = {};
  snap.forEach((doc) => { polls[doc.id] = { id: doc.id, ...doc.data() }; });
  return polls;
}

async function fetchPreds(userId) {
  const snap = await db.collection(COL("predictions")).where("userId", "==", userId).get();
  const preds = {};
  snap.forEach((doc) => {
    const data = doc.data();
    preds[data.pollId] = { docId: doc.id, ...data };
  });
  return preds;
}

async function findUser(input) {
  const snap = await db.collection(COL("userProfiles")).get();
  const q = input.trim().toLowerCase();
  let found = null;
  snap.forEach((doc) => {
    const data = doc.data();
    if (
      doc.id.toLowerCase() === q ||
      (data.displayName || "").toLowerCase().includes(q) ||
      (data.email || "").toLowerCase().includes(q)
    ) {
      found = { id: doc.id, ...data };
    }
  });
  return found;
}

// ─── DISPLAY POLLS ────────────────────────────────────────────────────────────
function renderPollRow(poll, pred, globalIndex) {
  const attended = !!pred;
  const num      = b(String(globalIndex).padStart(3, " "));
  const att      = attended ? g("✔ attended") : r("✘ missed  ");

  console.log(`  ${num}. ${b(matchLabel(poll))}   ${att}  [${statusBadge(poll.status)}]`);

  if (pred) {
    const sel =
      pred.selection === "A" ? poll.teamA :
      pred.selection === "B" ? poll.teamB : "Draw";
    const pts = pred.pointsAwarded != null ? `  pts: ${g(pred.pointsAwarded)}` : "";
    const scoreLabel = poll.isKnockout ? "FT+ET" : "score";
    let predLine = `        ${d("→")} predicted: ${m(sel)}  ${d(`${scoreLabel}: ${pred.scoreA}–${pred.scoreB}`)}${pts}`;
    if (poll.isKnockout && pred.penScoreA != null && pred.penScoreB != null) {
      predLine += d(`  pens: ${pred.penScoreA}–${pred.penScoreB}`);
    }
    let motms = [];
    if (pred.motm1Team && pred.motm1Jersey) motms.push(`1st: ${pred.motm1Team} (#${pred.motm1Jersey})`);
    if (pred.motm2Team && pred.motm2Jersey) motms.push(`2nd: ${pred.motm2Team} (#${pred.motm2Jersey})`);
    if (pred.motm3Team && pred.motm3Jersey) motms.push(`3rd: ${pred.motm3Team} (#${pred.motm3Jersey})`);
    if (motms.length > 0) {
      predLine += d(`  motm: ${motms.join(" | ")}`);
    } else if (pred.motmTeam && pred.motmJersey) {
      predLine += d(`  motm: ${pred.motmTeam} (#${pred.motmJersey})`);
    }
    console.log(predLine);
  }

  if (poll.status === "resolved") {
    const winner =
      poll.result === "A" ? poll.teamA :
      poll.result === "B" ? poll.teamB : "Draw";
    const stage = poll.isKnockout && poll.matchEndedIn ? ` [${poll.matchEndedIn}]` : "";
    let resultLine = `        ${d("→")} result:    ${c(winner)}  ${d(`(${poll.finalScoreA}–${poll.finalScoreB})${stage}`)}`;
    if (poll.isKnockout && poll.penScoreA != null && poll.penScoreB != null) {
      resultLine += d(`  pens: ${poll.penScoreA}–${poll.penScoreB}`);
    }
    console.log(resultLine);
  }
  console.log();
}

function displayPolls(polls, preds, filter = "all") {
  const statusOrder = { published: 0, closed: 1, resolved: 2, draft: 3 };
  const sorted = Object.values(polls).sort(
    (a, bv) => (statusOrder[a.status] ?? 9) - (statusOrder[bv.status] ?? 9)
  );

  const list = sorted.filter((poll) => {
    const attended = !!preds[poll.id];
    if (filter === "attended") return attended;
    if (filter === "missed")   return !attended;
    return true;
  });

  if (list.length === 0) {
    console.log(r("   No polls match this filter.\n"));
    return list;
  }

  const knockout = list.filter((p) => p.isKnockout);
  const regular  = list.filter((p) => !p.isKnockout);

  let globalIdx = 1;

  if (knockout.length > 0) {
    console.log(`\n  ${b(y("⚡ KNOCKOUT MATCHES"))}  ${d(`(${knockout.length})`)}`);
    console.log(d("  " + "─".repeat(58)));
    knockout.forEach((poll) => {
      renderPollRow(poll, preds[poll.id], globalIdx++);
    });
  }

  if (regular.length > 0) {
    console.log(`\n  ${b(c("🏟  GROUP STAGE / REGULAR"))}  ${d(`(${regular.length})`)}`);
    console.log(d("  " + "─".repeat(58)));
    regular.forEach((poll) => {
      renderPollRow(poll, preds[poll.id], globalIdx++);
    });
  }

  console.log();
  return [...knockout, ...regular]; // order: knockout first, then regular (matches globalIdx)
}



// ─── EDIT / CREATE PREDICTION ─────────────────────────────────────────────────
async function upsertPrediction(userId, poll, existing) {
  const isKO = !!poll.isKnockout;
  header(`${existing ? "Edit" : "Add"} Prediction — ${matchLabel(poll)}`);
  console.log(`   Status:   ${statusBadge(poll.status)}${isKO ? y("  [KNOCKOUT]") : ""}`);

  if (poll.status === "resolved") {
    const w = poll.result === "A" ? poll.teamA : poll.result === "B" ? poll.teamB : "Draw";
    const stage = poll.matchEndedIn ? ` via ${poll.matchEndedIn}` : "";
    console.log(`   Result:   ${c(w)}${stage}`);
    if (isKO) {
      console.log(`   FT+ET:    ${poll.teamA} ${c(poll.finalScoreA)} – ${c(poll.finalScoreB)} ${poll.teamB}`);
      if (poll.penScoreA != null && poll.penScoreB != null) {
        console.log(`   Pens:     ${poll.teamA} ${c(poll.penScoreA)} – ${c(poll.penScoreB)} ${poll.teamB}`);
      }
    } else {
      console.log(`   Score:    ${poll.teamA} ${c(poll.finalScoreA)} – ${c(poll.finalScoreB)} ${poll.teamB}`);
    }
  }
  console.log();

  if (existing) {
    const cur = existing.selection === "A" ? poll.teamA : existing.selection === "B" ? poll.teamB : "Draw";
    const pts = existing.pointsAwarded != null ? `  pts: ${g(existing.pointsAwarded)}` : "";
    if (isKO) {
      console.log(`   Current prediction: ${m(cur)}${pts}`);
      console.log(`   FT+ET score: ${existing.scoreA}–${existing.scoreB}`);
      if (existing.penScoreA != null && existing.penScoreB != null) {
        console.log(`   Pen score:   ${existing.penScoreA}–${existing.penScoreB}`);
      }
    } else {
      console.log(`   Current: ${m(cur)} (${existing.scoreA}–${existing.scoreB})${pts}`);
    }
    let motms = [];
    if (existing.motm1Team && existing.motm1Jersey) motms.push(`1st: ${existing.motm1Team} (#${existing.motm1Jersey})`);
    if (existing.motm2Team && existing.motm2Jersey) motms.push(`2nd: ${existing.motm2Team} (#${existing.motm2Jersey})`);
    if (existing.motm3Team && existing.motm3Jersey) motms.push(`3rd: ${existing.motm3Team} (#${existing.motm3Jersey})`);
    if (motms.length > 0) {
      console.log(`   MotM:      ${motms.join(" | ")}`);
    } else if (existing.motmTeam && existing.motmJersey) {
      console.log(`   MotM:      ${existing.motmTeam} (#${existing.motmJersey})`);
    }
    console.log();
  }

  // ── Winner selection ──
  console.log(`   Who wins?`);
  console.log(`     ${b("A")} → ${c(poll.teamA)}`);
  if (!isKO) console.log(`     ${b("D")} → Draw`);
  console.log(`     ${b("B")} → ${c(poll.teamB)}`);
  console.log(`     ${b("X")} → cancel`);

  let selRaw;
  while (true) {
    selRaw = (await ask(`   ${g(">")} `)).trim().toUpperCase();
    if (selRaw === "X") { console.log(d("   Cancelled.")); return false; }
    if (selRaw === "A" || selRaw === "B") break;
    if (selRaw === "D" && !isKO) break;
    console.log(r(`   Invalid. Enter A${isKO ? "" : ", D,"} or B.`));
  }
  const selection = selRaw === "D" ? "Draw" : selRaw;

  const askScore = async (label) => {
    while (true) {
      const val = (await ask(`   ${b(label)}: `)).trim();
      const n = parseInt(val, 10);
      if (!isNaN(n) && n >= 0) return n;
      console.log(r("   Enter a non-negative integer."));
    }
  };

  // ── Scores ──
  const scoreLabel = isKO ? "FT+ET score" : "Score";
  console.log(`\n   ${b(scoreLabel)}:`);
  const scoreA = await askScore(`  ${poll.teamA}`);
  const scoreB = await askScore(`  ${poll.teamB}`);

  // ── Penalty scores (knockout only, when FT+ET is a draw) ──
  let penScoreA = null;
  let penScoreB = null;
  if (isKO) {
    console.log();
    if (scoreA === scoreB) {
      console.log(`   ${y("FT+ET is a draw → penalty scores required:")}`);
      penScoreA = await askScore(`  ${poll.teamA} pens`);
      penScoreB = await askScore(`  ${poll.teamB} pens`);
    } else {
      const addPen = (await ask(`   Add penalty scores? (FT+ET not a draw) [y/N]: `)).trim().toLowerCase();
      if (addPen === "y") {
        penScoreA = await askScore(`  ${poll.teamA} pens`);
        penScoreB = await askScore(`  ${poll.teamB} pens`);
      }
    }
  }

  // ── Man of the Match ──
  let motm1Team = existing?.motm1Team ?? null;
  let motm1Jersey = existing?.motm1Jersey ?? null;
  let motm2Team = existing?.motm2Team ?? null;
  let motm2Jersey = existing?.motm2Jersey ?? null;
  let motm3Team = existing?.motm3Team ?? null;
  let motm3Jersey = existing?.motm3Jersey ?? null;

  let currentMotms = [];
  if (motm1Team) currentMotms.push(`1st: ${motm1Team} (#${motm1Jersey})`);
  if (motm2Team) currentMotms.push(`2nd: ${motm2Team} (#${motm2Jersey})`);
  if (motm3Team) currentMotms.push(`3rd: ${motm3Team} (#${motm3Jersey})`);
  let currentMotmStr = currentMotms.length > 0 ? currentMotms.join(" | ") : (existing?.motmTeam ? `${existing.motmTeam} (#${existing.motmJersey})` : "none");

  const motmChg = (await ask(`   Edit Man of the Match? (current: ${currentMotmStr}) [y/N]: `)).trim().toLowerCase();
  if (motmChg === "y") {
    const askMotm = async (priorityLabel) => {
      while (true) {
          const t = (await ask(`   ${priorityLabel} MotM Team ("A", "B", or "none"): `)).trim().toLowerCase();
          if (t === "none" || t === "") { return { team: null, jersey: null }; }
          if (t === "a" || t === "b") {
              const team = t === "a" ? poll.teamA : poll.teamB;
              while (true) {
                  const j = (await ask(`   ${priorityLabel} MotM Jersey No: `)).trim();
                  const jn = parseInt(j, 10);
                  if (!isNaN(jn) && jn >= 1 && jn <= 99) { return { team, jersey: jn }; }
                  console.log(r("   Enter a valid jersey number (1-99)."));
              }
          }
          console.log(r("   Enter 'A', 'B', or 'none'."));
      }
    };
    const motm1 = await askMotm("1st Priority");
    motm1Team = motm1.team; motm1Jersey = motm1.jersey;
    const motm2 = await askMotm("2nd Priority");
    motm2Team = motm2.team; motm2Jersey = motm2.jersey;
    const motm3 = await askMotm("3rd Priority");
    motm3Team = motm3.team; motm3Jersey = motm3.jersey;
  }

  // ── Points override ──
  let pointsAwarded = existing?.pointsAwarded ?? null;
  const chg = (await ask(`   Override points awarded? (current: ${pointsAwarded ?? "not set"}) [y/N]: `)).trim().toLowerCase();
  if (chg === "y") {
    while (true) {
      const val = (await ask(`   Points: `)).trim();
      const n = parseInt(val, 10);
      if (!isNaN(n) && n >= 0) { pointsAwarded = n; break; }
      console.log(r("   Enter a non-negative integer."));
    }
  }

  // ── Summary ──
  const selLabel = selection === "A" ? poll.teamA : selection === "B" ? poll.teamB : "Draw";
  console.log();
  console.log(`   ${b("Confirm save:")}`);
  console.log(`     Match:     ${c(matchLabel(poll))}`);
  console.log(`     Winner:    ${m(selLabel)}`);
  console.log(`     ${isKO ? "FT+ET:" : "Score:"}    ${poll.teamA} ${g(scoreA)} – ${g(scoreB)} ${poll.teamB}`);
  if (isKO && penScoreA !== null) {
    console.log(`     Pens:      ${poll.teamA} ${g(penScoreA)} – ${g(penScoreB)} ${poll.teamB}`);
  }
  if (pointsAwarded !== null) console.log(`     Points:    ${g(pointsAwarded)}`);

  const ok = (await ask(`   ${y("Save? [Y/n]: ")}`)).trim().toLowerCase();
  if (ok === "n") { console.log(d("   Cancelled.")); return false; }

  const data = {
    userId, pollId: poll.id,
    selection, scoreA, scoreB,
    ...(isKO && penScoreA !== null ? { penScoreA, penScoreB } : {}),
    ...(pointsAwarded !== null ? { pointsAwarded } : {}),
  };

  const setOrDel = (team, jersey, teamKey, jerseyKey) => {
    if (team !== null) {
      data[teamKey] = team;
      data[jerseyKey] = jersey;
    } else if (existing && existing[teamKey]) {
      data[teamKey] = admin.firestore.FieldValue.delete();
      data[jerseyKey] = admin.firestore.FieldValue.delete();
    }
  };

  setOrDel(motm1Team, motm1Jersey, "motm1Team", "motm1Jersey");
  setOrDel(motm2Team, motm2Jersey, "motm2Team", "motm2Jersey");
  setOrDel(motm3Team, motm3Jersey, "motm3Team", "motm3Jersey");

  if (existing && existing.motmTeam) {
      data.motmTeam = admin.firestore.FieldValue.delete();
      data.motmJersey = admin.firestore.FieldValue.delete();
  }

  if (existing) {
    await db.collection(COL("predictions")).doc(existing.docId).update(data);
    console.log(g(`   ✔ Updated (${existing.docId})`));
  } else {
    const ref = await db.collection(COL("predictions")).add(data);
    console.log(g(`   ✔ Created (${ref.id})`));
  }
  return true;
}

// ─── DELETE PREDICTION ────────────────────────────────────────────────────────
async function deletePrediction(pred, poll) {
  console.log();
  console.log(r(`   Delete prediction for ${b(matchLabel(poll))}?`));
  const ok = (await ask(`   Type ${r("DELETE")} to confirm, anything else to cancel: `)).trim();
  if (ok === "DELETE") {
    await db.collection(COL("predictions")).doc(pred.docId).delete();
    console.log(g("   ✔ Deleted."));
    return true;
  }
  console.log(d("   Cancelled."));
  return false;
}

// ─── MAIN MENU ────────────────────────────────────────────────────────────────
async function mainMenu(user, pollsIn, predsIn) {
  let polls = pollsIn;
  let preds = predsIn;

  while (true) {
    const totalPolls  = Object.keys(polls).length;
    const totalPreds  = Object.keys(preds).length;
    const totalMissed = totalPolls - totalPreds;

    header(`User: ${b(user.displayName || user.email)}`);
    console.log(`   ID:       ${d(user.id)}`);
    console.log(`   Score:    ${g(user.score ?? 0)}`);
    console.log(`   Attended: ${g(totalPreds)} / ${totalPolls}  |  Missed: ${r(totalMissed)}`);
    console.log();
    console.log(`   ${b("1.")} View ALL polls`);
    console.log(`   ${b("2.")} View ATTENDED polls`);
    console.log(`   ${b("3.")} View MISSED polls`);
    console.log(`   ${b("4.")} Edit / add a prediction`);
    console.log(`   ${b("5.")} Delete a prediction`);
    console.log(`   ${b("6.")} Refresh data`);
    console.log(`   ${b("0.")} Back (search another user)`);
    console.log();

    const ch = (await ask(`   ${g(">")} `)).trim();

    if (ch === "0") break;

    if (ch === "1" || ch === "2" || ch === "3") {
      const filter = ch === "2" ? "attended" : ch === "3" ? "missed" : "all";
      const title  = filter === "attended" ? "Attended Polls" : filter === "missed" ? "Missed Polls" : "All Polls";
      header(title);
      displayPolls(polls, preds, filter);
      await pause();
    }

    if (ch === "4") {
      header("Select a Poll to Edit / Add");
      const list = displayPolls(polls, preds, "all");
      if (!list.length) { await pause(); continue; }
      const idx = parseInt((await ask(`   Poll number (0 to cancel): `)).trim(), 10);
      if (!idx || idx < 1 || idx > list.length) { console.log(d("   Cancelled.")); continue; }
      const changed = await upsertPrediction(user.id, list[idx - 1], preds[list[idx - 1].id] || null);
      if (changed) preds = await fetchPreds(user.id);
    }

    if (ch === "5") {
      header("Select a Poll to Delete Prediction");
      const list = displayPolls(polls, preds, "attended");
      if (!list.length) { await pause(); continue; }
      const idx = parseInt((await ask(`   Poll number (0 to cancel): `)).trim(), 10);
      if (!idx || idx < 1 || idx > list.length) { console.log(d("   Cancelled.")); continue; }
      const poll = list[idx - 1];
      if (!preds[poll.id]) { console.log(r("   No prediction found.")); continue; }
      const del = await deletePrediction(preds[poll.id], poll);
      if (del) delete preds[poll.id];
    }

    if (ch === "6") {
      process.stdout.write(c("   Refreshing..."));
      polls = await fetchAllPolls();
      preds = await fetchPreds(user.id);
      console.log(g(` done. ${Object.keys(polls).length} polls, ${Object.keys(preds).length} predictions`));
      await pause();
    }
  }
}

// ─── ENTRY ────────────────────────────────────────────────────────────────────
async function run() {
  console.clear();
  header("FIFA MACE — Poll Attendance Manager");
  console.log(d("   Admin-only. Ctrl+C to quit at any time.\n"));

  while (true) {
    const input = (await ask(`   ${b("User ID / name / email")} (or "exit"): `)).trim();
    if (!input || input.toLowerCase() === "exit") break;

    process.stdout.write(c("   Searching... "));
    const user = await findUser(input);
    if (!user) {
      console.log(r(`no match for "${input}". Try again.`));
      continue;
    }
    console.log(g(`found: ${user.displayName || "?"} (${user.email})`));

    process.stdout.write(c("   Loading data... "));
    const [polls, preds] = await Promise.all([fetchAllPolls(), fetchPreds(user.id)]);
    console.log(g(`${Object.keys(polls).length} polls, ${Object.keys(preds).length} predictions`));

    await mainMenu(user, polls, preds);

    const again = (await ask(`\n   ${b("Search another user?")} [Y/n]: `)).trim().toLowerCase();
    if (again === "n") break;
  }

  rl.close();
  console.log(g("\n   Bye!\n"));
  process.exit(0);
}

run().catch((err) => {
  console.error(r("\n   Fatal error:"), err.message || err);
  process.exit(1);
});
