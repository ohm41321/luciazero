---
name: ship
description: Commit, push, and deploy verified work in one pass, after preflight checks of the repository, branch, tree, upstream, and identity; deploy targets come from .ship.json. Use to ship, commit and push, deploy, or "ส่งงาน", "commit push deploy".
---

# Ship

One request runs commit, push and deploy, each step proven. `/ship` grants
no authority: asking before production stays the rule.

## Config

`.ship.json` at the repository root holds the project's facts. Without it,
`/ship` commits and pushes only. Its commands run as written, so it holds no
secrets: name an ssh alias, a server-side env file, the platform's login.

```json
{
  "remote": "origin",
  "verify": "npm run verify",
  "commit_email": "1234+you@users.noreply.github.com",
  "targets": {
    "prod": {
      "command": "scripts/deploy.sh",
      "branches": ["main"],
      "check": "curl -fsS -o /dev/null https://example.com/health",
      "rollback": "scripts/rollback.sh"
    },
    "preview": {"command": "npx vercel", "branches": ["*"], "production": false}
  }
}
```

A target is production unless it says `"production": false`. Asked to deploy
a repository without one, read how it deploys (deploy scripts, Makefile
targets, package scripts, CI workflows, platform config, the notes file)
and propose `.ship.json`; write it only once the user confirms its commands.

## 1. Preflight

Run `node <this-skill-dir>/scripts/preflight.cjs [target]` in the repository,
naming the target the user named. Exit 1: report every `block` line and stop.
Exit 2: it could not inspect the repository. Read each `warn`; a toplevel or
branch other than the one the user means is a block too.

Batch every question (unclear files, a production `confirm` or the production
targets the `targets` line allows here, a changed config) into one, asked now,
so the remaining steps run unattended.

## 2. Verify

Run `.ship.json` `verify`, else the full tier as `/done` defines it. A
green from after the last edit counts. Red means no commit. Never pass
`--no-verify`.

## 3. Commit

Stage this work's files by name, never one preflight flags as a secret.
Write the message from the diff in the repository's convention
(`git log --oneline -10`). When preflight prints a `commit_email` override,
commit with it.

## 4. Push

Push to the remote preflight names, with `-u` for a new branch. Never
force-push; never pull or rebase unasked. A rejected push is reported with
its line.

## 5. Deploy

- Deploy only when the request is `/ship` alone, asks to deploy, or names a
  target; "commit and push" ends at step 4.
- A production target runs only after the user confirms it or named it in
  this request (`/ship prod`). A target with `"production": false` that
  allows this branch runs without asking.
- A config this ship adds or edits: show its commands and ask, whatever the target.
- Rerun preflight with `--deploy <target>`; it must exit 0, so a pushed commit deploys.
- Run `check` after the command. Red means the deploy failed: report it
  with `rollback`, which runs only when the user asks.
- No `check`: report the deploy as unchecked, not as working.

## 6. Report

```
Shipped: <sha> on <branch> → <remote>
Verify: <command> → <decisive line>
Deploy: <target>: <command> → <decisive line> | skipped (<reason>)
Check: <command> → <decisive line> | none configured
```
