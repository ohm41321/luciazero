#!/usr/bin/env node
"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function usage(message) {
  if (message) console.error(`luciazero discipline: ${message}`);
  console.error("usage: luciazero discipline [--days N] [--project PATH_OR_ID] [--json] [--log FILE] [--now ISO]");
  process.exit(64);
}

const options = { days: 30, project: null, json: false, log: null, now: new Date() };
const argv = process.argv.slice(2);
for (let index = 0; index < argv.length; index += 1) {
  const arg = argv[index];
  if (arg === "--json") options.json = true;
  else if (arg === "--days") {
    const value = argv[++index];
    if (!value || !/^\d+$/.test(value) || Number(value) < 1) usage("--days requires a positive integer");
    options.days = Number(value);
  } else if (arg === "--project") {
    options.project = argv[++index];
    if (!options.project) usage("--project requires a value");
  } else if (arg === "--log") {
    options.log = argv[++index];
    if (!options.log) usage("--log requires a file");
  } else if (arg === "--now") {
    const value = argv[++index];
    options.now = new Date(value || "");
    if (Number.isNaN(options.now.valueOf())) usage("--now requires an ISO-8601 timestamp");
  } else usage(`unknown option: ${arg}`);
}

const configDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
options.log = path.resolve(options.log || path.join(configDir, "luciazero-stats.log"));

function projectId(projectPath) {
  let normalized = path.resolve(projectPath);
  try { normalized = fs.realpathSync(normalized); } catch (_) { /* path may be remote */ }
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 12);
}

// Rows written before 3.2.1 say neither who stopped nor why a nudge fired;
// those, and a word this reader does not know, are "unknown", never guessed.
const AGENTS = ["claude", "codex"];
const REASONS = ["no-check", "changed-after-check", "background-check", "failed-check"];
const known = (values, value) => (values.includes(value) ? value : "unknown");

function parseLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    let row;
    try { row = JSON.parse(trimmed); } catch (_) { return { malformed: true }; }
    // Schema 2 rows carry turn/Bash/skill aggregates; schema 3 adds how long
    // verify commands ran and how many greens repeated a green with no edit
    // between. Either is read; anything else is a row this reader cannot vouch for.
    if (![2, 3].includes(row.schema) || !["stop-clean", "nudge", "strict-block"].includes(row.event)) {
      return { malformed: true };
    }
    const timestamp = new Date(row.timestamp);
    if (Number.isNaN(timestamp.valueOf()) || typeof row.project_id !== "string" || typeof row.project !== "string") {
      return { malformed: true };
    }
    let telemetry = null;
    if (row.telemetry && typeof row.telemetry === "object") {
      const count = (key) => Number.isSafeInteger(row.telemetry[key]) && row.telemetry[key] >= 0;
      const keys = ["turn_ms", "bash_ms", "bash_count", "verify_count", "skill_count"];
      if (keys.every(count)) {
        telemetry = Object.fromEntries(keys.map((key) => [key, row.telemetry[key]]));
        // The verify aggregates are optional on purpose: a schema-2 row never
        // had them, and a schema-3 row missing or garbling them still counts
        // for everything else. `null` means "not measured", never zero.
        const verifyKeys = ["verify_ms", "redundant_green_count"];
        const measured = verifyKeys.every(count);
        for (const key of verifyKeys) telemetry[key] = measured ? row.telemetry[key] : null;
      }
    }
    return {
      timestamp,
      event: row.event,
      project: row.project,
      projectId: row.project_id,
      verifyMode: ["regex", "exact", "strict"].includes(row.verify_mode) ? row.verify_mode : "unknown",
      agent: known(AGENTS, row.agent),
      reason: known(REASONS, row.reason),
      telemetry,
      legacy: false,
    };
  }
  const match = trimmed.match(/^(\S+)\s+(stop-clean|nudge|strict-block)\s+(.+)$/);
  if (!match) return { malformed: true };
  const timestamp = new Date(match[1]);
  if (Number.isNaN(timestamp.valueOf())) return { malformed: true };
  return {
    timestamp,
    event: match[2],
    project: match[3],
    projectId: `legacy-${crypto.createHash("sha256").update(match[3]).digest("hex").slice(0, 12)}`,
    verifyMode: "unknown",
    agent: "unknown",
    reason: "unknown",
    telemetry: null,
    legacy: true,
  };
}

let content = "";
try {
  content = fs.readFileSync(options.log, "utf8");
} catch (error) {
  if (error.code !== "ENOENT") {
    console.error(`luciazero discipline: cannot read ${options.log}: ${error.message}`);
    process.exit(1);
  }
}

const cutoff = new Date(options.now.valueOf() - options.days * 86400 * 1000);
let malformed = 0;
let legacyRecords = 0;
let rows = [];
// The span the log holds, whatever the period or project asked for: rows older
// than its first one were rotated out, or never written.
let first = null;
let last = null;
for (const line of content.split(/\r?\n/)) {
  const row = parseLine(line);
  if (!row) continue;
  if (row.malformed) { malformed += 1; continue; }
  if (row.timestamp > options.now) continue;
  if (first === null || row.timestamp < first) first = row.timestamp;
  if (last === null || row.timestamp > last) last = row.timestamp;
  if (row.timestamp < cutoff) continue;
  if (row.legacy) legacyRecords += 1;
  rows.push(row);
}

if (options.project) {
  const raw = options.project;
  const looksLikePath = raw === "." || raw.includes(path.sep) || fs.existsSync(raw);
  const id = looksLikePath ? projectId(raw) : raw;
  rows = rows.filter((row) => row.projectId === id || row.project === raw);
}

const counts = { "stop-clean": 0, nudge: 0, "strict-block": 0 };
const modes = { regex: 0, exact: 0, strict: 0, unknown: 0 };
const agents = Object.fromEntries([...AGENTS, "unknown"].map((name) => [name, { stops: 0, nudges: 0 }]));
let uncheckedByRegex = 0; // nudges with no check, in a session that detects checks by regex
const reasons = Object.fromEntries([...REASONS, "unknown"].map((name) => [name, 0]));
const telemetry = {
  measured_turns: 0, turn_ms: 0, bash_ms: 0, non_bash_ms: 0,
  bash_count: 0, verify_count: 0, skill_count: 0,
  verify_measured_turns: 0, verify_ms: 0, redundant_green_count: 0,
};
const projects = new Map();
for (const row of rows) {
  counts[row.event] += 1;
  modes[row.verifyMode] = (modes[row.verifyMode] || 0) + 1;
  agents[row.agent].stops += 1;
  if (row.event === "nudge") {
    agents[row.agent].nudges += 1;
    reasons[row.reason] += 1;
    if (row.reason === "no-check" && row.verifyMode === "regex") uncheckedByRegex += 1;
  }
  if (row.telemetry) {
    telemetry.measured_turns += 1;
    telemetry.turn_ms += row.telemetry.turn_ms;
    telemetry.bash_ms += row.telemetry.bash_ms;
    telemetry.non_bash_ms += Math.max(0, row.telemetry.turn_ms - row.telemetry.bash_ms);
    telemetry.bash_count += row.telemetry.bash_count;
    telemetry.verify_count += row.telemetry.verify_count;
    telemetry.skill_count += row.telemetry.skill_count;
    if (row.telemetry.verify_ms !== null) {
      telemetry.verify_measured_turns += 1;
      telemetry.verify_ms += row.telemetry.verify_ms;
      telemetry.redundant_green_count += row.telemetry.redundant_green_count;
    }
  }
  const current = projects.get(row.projectId) || {
    project: row.project,
    project_id: row.projectId,
    clean: 0,
    nudges: 0,
    strict_blocks: 0,
  };
  if (row.event === "stop-clean") current.clean += 1;
  if (row.event === "nudge") current.nudges += 1;
  if (row.event === "strict-block") current.strict_blocks += 1;
  projects.set(row.projectId, current);
}

const total = rows.length;
const topNudged = [...projects.values()]
  .filter((item) => item.nudges > 0)
  .sort((a, b) => b.nudges - a.nudges || a.project_id.localeCompare(b.project_id));
const recommendations = [];
// A recommendation speaks only for the nudges that logged its reason.
const unchecked = reasons["no-check"];
if (unchecked > 0) {
  if (uncheckedByRegex > 0) {
    recommendations.push(
      `Likely: establish a fast repo-owned verify command and run it after edits. ${unchecked} nudge(s) came with no recognized check, ${uncheckedByRegex} of them in sessions using regex detection; set LUCIAZERO_VERIFY_CMD only after the command is proven.`
    );
  } else {
    recommendations.push(`Likely: make the configured verify command faster or easier to run; ${unchecked} edit session(s) ended without a recognized later verification.`);
  }
}
if (reasons["changed-after-check"] > 0) {
  recommendations.push(`Run the verify command last: ${reasons["changed-after-check"]} nudge(s) came after a check that files changed after.`);
}
if (reasons["background-check"] > 0) {
  recommendations.push(`Read a background check's result before stopping: ${reasons["background-check"]} nudge(s) came while its result was not on record.`);
}
if (reasons["failed-check"] > 0) {
  recommendations.push(`Fix the red check or hand it back as red: ${reasons["failed-check"]} nudge(s) came after a check that failed.`);
}
if (reasons.unknown > 0) {
  recommendations.push(`${reasons.unknown} nudge(s) have no reason on record; the log says that they happened, not why.`);
}
if (counts["strict-block"] > 0) {
  recommendations.push(`Investigate the configured strict command: it returned red at ${counts["strict-block"]} stop attempt(s).`);
}
if (telemetry.redundant_green_count > 0) {
  recommendations.push(
    `Likely: ${telemetry.redundant_green_count} verify run(s) came back green with no edit since the previous green` +
    ` (${Math.round(telemetry.verify_ms / telemetry.verify_measured_turns)} ms of verify per measured turn);` +
    " re-run the verify command after an edit, not to reconfirm a result nothing changed."
  );
}
if (total > 0 && recommendations.length === 0) {
  recommendations.push("No recurring gap is supported by the selected records.");
}

const report = {
  schema: 1,
  generated_at: options.now.toISOString(),
  period: { days: options.days, from: cutoff.toISOString(), to: options.now.toISOString() },
  data: {
    first: first && first.toISOString(),
    last: last && last.toISOString(),
    covers_period: first !== null && first <= cutoff,
  },
  filter: { project: options.project },
  source: options.log,
  records: total,
  malformed_records_ignored: malformed,
  legacy_records: legacyRecords,
  outcomes: counts,
  nudge_reasons: reasons,
  agents,
  verify_modes: modes,
  telemetry,
  top_nudged_projects: topNudged,
  recommendations,
};

if (options.json) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

function percent(value) {
  return total === 0 ? "0.0%" : `${(value * 100 / total).toFixed(1)}%`;
}

console.log("=== Luciazero Discipline Report ===");
console.log(`Period: Last ${options.days} days (${total} session stops)`);
if (first === null) {
  console.log("Data:   the log holds no stops");
} else {
  const day = (date) => date.toISOString().slice(0, 10);
  const held = Math.max(0, (options.now - first) / 86400000).toFixed(1);
  console.log(`Data:   ${day(first)} to ${day(last)}${first <= cutoff ? ""
    : `, so only the last ${held} of ${options.days} days; earlier stops are not in the log`}`);
}
if (options.project) console.log(`Project filter: ${options.project}`);
console.log("");
console.log("Stop Outcomes:");
console.log(`  Clean stops:   ${String(counts["stop-clean"]).padStart(5)} (${percent(counts["stop-clean"])})`);
console.log(`  Nudges:        ${String(counts.nudge).padStart(5)} (${percent(counts.nudge)})`);
console.log(`  Strict blocks: ${String(counts["strict-block"]).padStart(5)} (${percent(counts["strict-block"])})`);
const named = (entries) => entries.map(([name, text]) => `${name} ${text}`).join(", ");
const seen = Object.entries(agents).filter(([, item]) => item.stops > 0);
if (seen.length) {
  console.log(`  By agent:      ${named(seen.map(([name, item]) => [name, `${item.stops} (${item.nudges} nudged)`]))}`);
}
if (counts.nudge > 0) {
  console.log(`  Nudge reasons: ${named(Object.entries(reasons).filter(([, count]) => count > 0))}`);
}
console.log("");
console.log("Latency Telemetry:");
if (telemetry.measured_turns === 0) {
  console.log("  No measured turns (new hooks collect this locally).");
} else {
  const average = (value) => Math.round(value / telemetry.measured_turns);
  console.log(`  Measured turns:    ${telemetry.measured_turns}`);
  console.log(`  Average turn:      ${average(telemetry.turn_ms)} ms`);
  console.log(`  Average Bash time: ${average(telemetry.bash_ms)} ms`);
  console.log(`  Average non-Bash:  ${average(telemetry.non_bash_ms)} ms`);
  console.log(`  Bash / verify / skill calls: ${telemetry.bash_count} / ${telemetry.verify_count} / ${telemetry.skill_count}`);
  if (telemetry.verify_measured_turns > 0) {
    const perTurn = Math.round(telemetry.verify_ms / telemetry.verify_measured_turns);
    console.log(`  Verify time:       ${perTurn} ms per turn over ${telemetry.verify_measured_turns} turn(s), ${telemetry.redundant_green_count} redundant green(s)`);
  } else {
    console.log("  Verify time:       not measured yet (schema-3 hooks record it)");
  }
}
console.log("");
console.log("Top Nudged Repositories:");
if (topNudged.length === 0) console.log("  None in the selected period.");
for (const [index, item] of topNudged.entries()) {
  console.log(`  ${index + 1}. ${item.project} [${item.project_id}] — ${item.nudges} nudge(s)`);
}
console.log("");
console.log("Actionable Recommendations:");
if (recommendations.length === 0) console.log("  No evidence yet; collect more stop outcomes.");
for (const item of recommendations) console.log(`  - ${item}`);
if (legacyRecords || malformed) {
  console.log("");
  console.log(`Data notes: ${legacyRecords} legacy record(s); ${malformed} malformed record(s) ignored.`);
}
