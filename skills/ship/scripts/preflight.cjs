#!/usr/bin/env node
// Preflight for the ship skill: is this the repository, branch, working tree,
// upstream and identity the user means to commit, push and deploy from, and
// what does .ship.json allow here?
//
// Usage: node preflight.cjs [--deploy] [target]   (run inside the repository)
//   target    a key of .ship.json "targets"; also checks it may deploy here
//   --deploy  the run just before deploying: also blocks unless the tree is
//             clean and every commit is pushed, so what deploys is a pushed
//             commit
//
// Prints one line per check -- ok, info, warn, confirm or block -- and a
// summary. Exit 0: no block. Exit 1: at least one block. Exit 2: a usage
// error, no git, or not inside a work tree.
//
// Its only write is `git fetch`, which updates remote-tracking refs so that
// ahead/behind is current. Node and git only, so it runs the same on Windows,
// macOS and Linux. It is self-contained: a skill is installed as a directory
// of its own, so nothing outside this file can be required.
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const CONFIG = ".ship.json";
const MIB = 1024 * 1024;
const LARGE = 50 * MIB;

const USAGE = "usage: node preflight.cjs [--deploy] [target]";

const isFile = (p) => {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
};
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// git by its full path on Windows, where a bare name would be looked for
// first in the working directory: the repository being checked. Only
// absolute PATH entries are searched, and a batch file needs a shell to
// start, so only a program counts.
function gitExecutable() {
  if (process.platform !== "win32") return "git";
  const key = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH");
  const exts = (process.env.PATHEXT || ".COM;.EXE").split(";").map((ext) => ext.toLowerCase())
    .filter((ext) => ext === ".com" || ext === ".exe");
  for (const dir of (key ? process.env[key] : "").split(path.delimiter)) {
    const unquoted = dir.replace(/^"(.*)"$/, "$1");
    if (!unquoted || !path.isAbsolute(unquoted)) continue;
    for (const ext of exts) {
      const file = path.join(unquoted, `git${ext}`);
      if (isFile(file)) return file;
    }
  }
  return null;
}
const GIT = gitExecutable();
// A fetch must fail rather than wait for a password nobody will type.
const GIT_ENV = { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" };
function git(args, timeout = 30000) {
  const r = spawnSync(GIT, args, { encoding: "utf8", windowsHide: true, env: GIT_ENV, timeout });
  const raw = r.stdout || "";
  return {
    status: r.error || r.status === null ? -1 : r.status,
    raw,
    out: raw.replace(/\r?\n$/, ""),
    err: (r.stderr || "").trim().split(/\r?\n/)[0] || (r.error ? r.error.code || String(r.error) : ""),
  };
}

function quit(code, message) {
  process.stderr.write(`ship preflight: ${message}\n`);
  process.exit(code);
}

let deploy = false;
let target = null;
for (const arg of process.argv.slice(2)) {
  if (arg === "-h" || arg === "--help") {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  } else if (arg === "--deploy") {
    deploy = true;
  } else if (arg.startsWith("-")) {
    quit(2, `unknown option ${arg}; ${USAGE}`);
  } else if (target === null) {
    target = arg;
  } else {
    quit(2, `one target at most; ${USAGE}`);
  }
}
if (deploy && target === null) quit(2, `--deploy needs a target; ${USAGE}`);
if (GIT === null) quit(2, "git is not on PATH");

const startDir = process.cwd();
const inside = git(["rev-parse", "--is-inside-work-tree"]);
if (inside.status !== 0 || inside.out !== "true") quit(2, `not inside a git work tree: ${startDir}`);
const top = path.resolve(git(["rev-parse", "--show-toplevel"]).out);
process.chdir(top);

const lines = [];
let blocks = 0;
let warns = 0;
function say(level, what, detail) {
  if (level === "block") blocks += 1;
  if (level === "warn") warns += 1;
  lines.push(`${level.padEnd(7)} ${what}: ${detail}`);
}
const redact = (url) => url.replace(/\/\/[^/@\s]*@/, "//***@");

// --- repository -------------------------------------------------------------
const head = git(["rev-parse", "--short", "HEAD"]);
const unborn = head.status !== 0;
say("ok", "repo", `${top} at ${unborn ? "(no commits yet)" : head.out}`);
const gitDir = path.resolve(git(["rev-parse", "--git-dir"]).out);
const commonDir = path.resolve(git(["rev-parse", "--git-common-dir"]).out);
if (gitDir !== commonDir) say("info", "worktree", `linked worktree; the main repository is ${path.dirname(commonDir)}`);
if (path.resolve(startDir) !== top && !git(["ls-files", "--", path.resolve(startDir)]).out) {
  say("warn", "repo", `nothing under ${startDir} is tracked: ${top} may be an unrelated parent repository`);
}

// --- operation in progress --------------------------------------------------
const gitPath = (name) => path.resolve(top, git(["rev-parse", "--git-path", name]).out);
for (const [name, operation] of [["MERGE_HEAD", "merge"], ["rebase-merge", "rebase"], ["rebase-apply", "rebase or am"],
  ["CHERRY_PICK_HEAD", "cherry-pick"], ["REVERT_HEAD", "revert"], ["BISECT_LOG", "bisect"]]) {
  if (fs.existsSync(gitPath(name))) say("block", "operation", `${operation} in progress; finish or abort it first`);
}

// --- branch -----------------------------------------------------------------
const symbolic = git(["symbolic-ref", "-q", "--short", "HEAD"]);
const branch = symbolic.status === 0 ? symbolic.out : null;
if (branch) say("ok", "branch", branch);
else say("block", "branch", "detached HEAD; check out a branch first");

// --- config -----------------------------------------------------------------
function validate(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) {
    say("block", "config", `${CONFIG} must hold a JSON object`);
    return null;
  }
  let valid = true;
  const bad = (message) => {
    say("block", "config", message);
    valid = false;
  };
  const keys = ["remote", "verify", "commit_email", "targets"];
  for (const key of Object.keys(c)) if (!keys.includes(key)) say("warn", "config", `unknown key "${key}" (known: ${keys.join(", ")})`);
  for (const key of ["remote", "verify", "commit_email"]) {
    if (has(c, key) && (typeof c[key] !== "string" || !c[key].trim())) bad(`"${key}" must be a non-empty string`);
  }
  const targets = has(c, "targets") ? c.targets : {};
  if (!targets || typeof targets !== "object" || Array.isArray(targets)) {
    bad('"targets" must be an object of name: target');
    return null;
  }
  const targetKeys = ["command", "branches", "check", "rollback", "production"];
  for (const [name, t] of Object.entries(targets)) {
    const at = `targets.${name}`;
    if (!t || typeof t !== "object" || Array.isArray(t)) {
      bad(`${at} must be an object`);
      continue;
    }
    for (const key of Object.keys(t)) if (!targetKeys.includes(key)) say("warn", "config", `${at}: unknown key "${key}" (known: ${targetKeys.join(", ")})`);
    if (typeof t.command !== "string" || !t.command.trim()) bad(`${at}.command must be a non-empty string`);
    if (!Array.isArray(t.branches) || !t.branches.length || !t.branches.every((b) => typeof b === "string" && b.trim())) {
      bad(`${at}.branches must be a non-empty list of branch names, or ["*"] for any branch`);
    }
    for (const key of ["check", "rollback"]) {
      if (has(t, key) && (typeof t[key] !== "string" || !t[key].trim())) bad(`${at}.${key} must be a non-empty string`);
    }
    if (has(t, "production") && typeof t.production !== "boolean") bad(`${at}.production must be true or false`);
  }
  return valid ? { ...c, targets } : null;
}

const configPath = path.join(top, CONFIG);
const configExists = fs.existsSync(configPath);
let config = null;
if (configExists) {
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(configPath, "utf8").replace(/^﻿/, ""));
  } catch (error) {
    say("block", "config", `${CONFIG} is not valid JSON: ${error.message}`);
  }
  if (parsed !== undefined) config = validate(parsed);
  if (config) say("ok", "config", `${CONFIG}: ${Object.keys(config.targets).length} target(s)`);
} else {
  say("info", "config", `no ${CONFIG}: commit and push only, no deploy targets`);
}

// --- remote and upstream ----------------------------------------------------
const branchRemote = branch ? git(["config", `branch.${branch}.remote`]).out : "";
const remote = branchRemote && branchRemote !== "." ? branchRemote : (config && config.remote) || "origin";
if (config && config.remote && branchRemote && branchRemote !== config.remote) {
  say("warn", "remote", `the branch tracks ${branchRemote}, ${CONFIG} names ${config.remote}`);
}
const url = git(["remote", "get-url", remote]);
const remoteKnown = url.status === 0;
if (remoteKnown) say("ok", "remote", `${remote} ${redact(url.out)}`);
else say("block", "remote", `no remote "${remote}"; add it, or set "remote" in ${CONFIG}`);

if (remoteKnown) {
  const fetched = git(["fetch", "--quiet", remote], 60000);
  if (fetched.status !== 0) {
    say("warn", "fetch", `git fetch ${remote} failed (${fetched.err || "no output"}); ahead and behind below are from the last fetch`);
  }
}

const verifyRef = (ref) => git(["rev-parse", "--verify", "-q", ref]).status === 0;
// An upstream on a remote; a branch that tracks a local branch (remote ".")
// has nothing on the remote to be ahead of.
let upstream = null;
if (branch && branchRemote && branchRemote !== ".") {
  const u = git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  if (u.status === 0 && u.out) upstream = u.out;
}
let base = upstream;
if (!base && branch && verifyRef(`refs/remotes/${remote}/${branch}`)) base = `${remote}/${branch}`;
// The commits a push would send: those on no branch the remote has.
const notOnRemote = ["HEAD", "--not", `--remotes=${remote}`];

let ahead = null;
let behind = 0;
if (base && !unborn) {
  const counted = git(["rev-list", "--left-right", "--count", `${base}...HEAD`]);
  const counts = counted.out.split(/\s+/).map(Number);
  if (counted.status !== 0 || counts.length !== 2 || counts.some(Number.isNaN)) {
    say("warn", "upstream", `could not compare HEAD with ${base} (${counted.err || "no output"})`);
  } else {
    [behind, ahead] = counts;
    if (behind > 0) say("block", "upstream", `${behind} behind ${base}; pull or rebase first (ask the user), then rerun`);
    else say("ok", "upstream", `${ahead} ahead of ${base}, 0 behind`);
  }
}
if (branch && !upstream) {
  const how = `git push -u ${remote} ${branch}`;
  if (base) say("warn", "upstream", `no upstream set, though ${base} exists; push with: ${how}`);
  else say("info", "upstream", `new branch on ${remote}; push with: ${how}`);
}
// Commits on no branch of the remote: what a push would send, whatever the
// branch tracks.
const onlyHere = unborn || !remoteKnown ? NaN : Number(git(["rev-list", "--count", ...notOnRemote]).out || "x");
const unpushed = unborn ? 0 : Number.isFinite(onlyHere) ? onlyHere : 1;

// --- working tree -----------------------------------------------------------
const SECRET = [
  /\.env$/, /^\.env\.(?!example$|sample$|template$|dist$|defaults$)[^/]+$/,
  /\.(pem|key|p12|pfx|jks|keystore|ppk)$/i, /^id_(rsa|dsa|ecdsa|ed25519)$/,
  /^credentials\.json$/i, /^service[-_]?account.*\.json$/i, /^\.netrc$/, /^\.pgpass$/, /\.tfstate(\.backup)?$/,
];
const secretLike = (p) => SECRET.some((re) => re.test(path.posix.basename(p.replace(/\\/g, "/"))));

const entries = [];
const status = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
const fields = status.raw.split("\0");
for (let i = 0; i < fields.length; i += 1) {
  const field = fields[i];
  if (!field) continue;
  const xy = field.slice(0, 2);
  entries.push({ xy, path: field.slice(3) });
  if (/[RC]/.test(xy)) i += 1; // the source path of a rename or copy follows
}
const UNMERGED = ["DD", "AU", "UD", "UA", "DU", "AA", "UU"];
const unmerged = entries.filter((e) => UNMERGED.includes(e.xy));
if (unmerged.length) say("block", "changes", `unmerged: ${unmerged.map((e) => e.path).join(", ")}`);
const staged = entries.filter((e) => e.xy[0] !== " " && e.xy[0] !== "?" && !UNMERGED.includes(e.xy));
const untracked = entries.filter((e) => e.xy === "??");
const unstaged = entries.filter((e) => e.xy[1] !== " " && e.xy !== "??" && !UNMERGED.includes(e.xy));
if (entries.length) {
  say("ok", "changes", `${entries.length} path(s): ${staged.length} staged, ${unstaged.length} unstaged, ${untracked.length} untracked`);
} else if (unpushed === 0) {
  say("info", "changes", "nothing to commit or push");
} else {
  say("ok", "changes", "clean tree");
}
const deleted = (e) => e.xy[0] === "D" || (e.xy[0] === " " && e.xy[1] === "D");
for (const e of entries) {
  if (deleted(e) || !secretLike(e.path)) continue;
  if (staged.includes(e)) say("block", "secret", `${e.path} is staged and looks like a secret; unstage it: git restore --staged -- ${e.path}`);
  else say("warn", "secret", `${e.path} looks like a secret; never stage it (add it to .gitignore)`);
}
for (const e of entries) {
  if (deleted(e)) continue;
  let size = 0;
  try {
    size = fs.statSync(path.join(top, e.path)).size;
  } catch {
    continue;
  }
  if (size >= LARGE) say("warn", "large", `${e.path} is ${Math.round(size / MIB)} MiB; many hosts refuse files this size`);
}
if (remoteKnown && !unborn) {
  // every commit, not the net diff: a secret added and then deleted is still
  // in the history the push publishes
  // and NUL-separated: without -z git quotes a non-ASCII path
  const sent = git(["log", "-z", "--format=", "--name-only", "--diff-filter=AMR", ...notOnRemote])
    .raw.split("\0").map((name) => name.replace(/^\n+/, "")).filter(Boolean);
  for (const p of [...new Set(sent)].filter(secretLike)) {
    say("block", "secret", `${p} looks like a secret and is in a commit not yet on ${remote}; ask the user before pushing it`);
  }
}

// --- identity ---------------------------------------------------------------
const ident = git(["var", "GIT_AUTHOR_IDENT"]);
const email = ident.status === 0 ? (ident.out.match(/<([^>]*)>/) || [])[1] || "" : "";
const wanted = config && config.commit_email;
// git guesses an address from the host name when nothing sets one
const configured = git(["config", "user.email"]).out || process.env.GIT_AUTHOR_EMAIL || process.env.EMAIL;
if (wanted && email !== wanted) {
  // author.email and committer.email outrank user.email, so all three
  const flags = ["user", "author", "committer"].map((role) => `-c ${role}.email=${wanted}`).join(" ");
  say("warn", "identity", `commits would use ${email || "no address"}; commit with: git ${flags} commit`);
} else if (!email) {
  say("block", "identity", `git has no author email (${ident.err || "empty"}); set user.email, or commit_email in ${CONFIG}`);
} else if (!configured) {
  say("warn", "identity", `${email} is guessed from the host name; set user.email`);
} else {
  say("ok", "identity", email);
}
if (wanted) {
  const overriding = ["GIT_AUTHOR_EMAIL", "GIT_COMMITTER_EMAIL"].filter((key) => process.env[key] && process.env[key] !== wanted);
  if (overriding.length) say("warn", "identity", `${overriding.join(", ")} set in the environment override every -c; unset them for the commit`);
  if (remoteKnown && !unborn) {
    const authored = git(["log", "--format=%h%x09%ae%x09%ce", ...notOnRemote]).out.split("\n").filter(Boolean)
      .map((line) => line.split("\t")).filter(([, author, committer]) => author !== wanted || committer !== wanted);
    for (const [sha, author, committer] of authored.slice(0, 5)) {
      say("block", "identity", `commit ${sha} is by ${author} / ${committer}, not ${wanted}; amend it before pushing (ask the user)`);
    }
    if (authored.length > 5) say("block", "identity", `${authored.length - 5} more commit(s) not by ${wanted}`);
  }
}

// --- verify -----------------------------------------------------------------
if (config && config.verify) say("ok", "verify", `${config.verify} (from ${CONFIG})`);
else say("info", "verify", `none in ${CONFIG}; use the full verify tier /done uses`);

// --- targets ----------------------------------------------------------------
const allows = (t) => Boolean(branch) && (t.branches.includes("*") || t.branches.includes(branch));
const targets = config ? Object.entries(config.targets) : [];
if (target === null) {
  if (targets.length) {
    say("info", "targets", targets.map(([name, t]) => `${name} (${t.production === false ? "not production" : "production"}, `
      + `${allows(t) ? "allowed on" : "not allowed on"} ${branch || "a detached HEAD"})`).join("; "));
  }
} else if (!config) {
  say("block", `target ${target}`, `needs a valid ${CONFIG}`);
} else if (!has(config.targets, target)) {
  say("block", `target ${target}`, `not in ${CONFIG} (targets: ${targets.map(([name]) => name).join(", ") || "none"})`);
} else {
  const t = config.targets[target];
  if (allows(t)) say("ok", `target ${target}`, t.command);
  else say("block", `target ${target}`, `${branch || "a detached HEAD"} may not deploy (allowed: ${t.branches.join(", ")})`);
  if (t.production !== false) say("confirm", `target ${target}`, `production: ask before running, unless the user named "${target}" in this request`);
  if (t.check) say("ok", `check ${target}`, t.check);
  else say("warn", `check ${target}`, "none; report the deploy as unchecked, not as working");
  if (t.rollback) say("info", `rollback ${target}`, `${t.rollback} (run only when the user asks)`);
  if (deploy) {
    if (entries.length) say("block", "deploy", "the tree has uncommitted changes; deploy only a pushed commit");
    if (unpushed > 0) say("block", "deploy", `${unpushed} commit(s) not on ${remote}; push first`);
  }
}

// A config this ship adds or edits is code nobody has run yet.
if (configExists && git(["check-ignore", "-q", "--", CONFIG]).status === 0) {
  say("warn", "config", `${CONFIG} is ignored by git, so no commit records what it runs; show its commands to the user and confirm before running any`);
} else if (configExists) {
  let changed = Boolean(git(["status", "--porcelain", "--", CONFIG]).out);
  if (!changed && !unborn) changed = Boolean(git(["log", "-1", "--format=%h", ...notOnRemote, "--", CONFIG]).out);
  if (changed) {
    say("warn", "config", `${CONFIG} is new or changed in work not yet on ${remote}; show its commands to the user and confirm before running any`);
  }
}

process.stdout.write(`ship preflight: ${top}\n${lines.join("\n")}\nresult: ${blocks} block, ${warns} warn\n`);
process.exit(blocks ? 1 : 0);
