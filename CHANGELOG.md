# Changelog

All notable changes to this project are documented in this file.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
### Breaking changes

- The default set now has eight skills.
  Planning and evidence maps move to the guides in `ready` and `done`.
  Use `retro` or `luciazero discipline` for reports and the Agent Bus chat
  guide for two sessions. Install `lucia-bus` and `imouto-mode` separately.
  Classic upgrades remove only unchanged copies with matching installation
  snapshots, name each one they remove and link to the guide.
  [Migration and optional installs](extras/README.md).

## [3.2.1] - 2026-12-25

**Codex plugin users:** after this update Codex holds the plugin's hooks back
until you trust them again. Open Codex and answer its "Hooks need review"
prompt; until then nothing tracks verify runs.

### Deprecated

- **Six commands leave the default set in 4.0.0.** They all still work in
  3.2.1. Update shortcuts and prompts that call them before you upgrade:
  - `/plan` becomes a planning checklist in `/ready`.
  - `/show` becomes an evidence guide in `/done`.
  - `/discipline-report` becomes a report-only request to `/retro`. The
    `luciazero discipline` command stays.
  - `/lucia-chat` becomes a guide in the Agent Bus documentation. The `lucia`
    commands stay.
  - `/lucia-bus` and `/imouto-mode` become optional skills to install
    separately.

### Added

- **A stop nudge says why it fired.** Every unverified edit used to get "no
  verify command has run since the last edit", also when a check had run and
  files changed after it, or when the check was started in the background and
  its result reached no hook. Those two now have their own message. The
  `nudge` row in `luciazero-stats.log` keeps the reason (`no-check`,
  `changed-after-check`, `background-check` or `failed-check`), and every row
  names the agent that stopped (`claude` or `codex`).
- **`luciazero discipline` shows what its log really holds**: the dates of
  the first and last stop, how much of the period that is when it is less,
  stops and nudges per agent, and nudges per reason. In `--json` these are
  the new keys `data`, `agents` and `nudge_reasons`. Rows written before this
  version count as `unknown`.

### Changed

- The stop hook counts `npx hyperframes check` and `lint`, `vp check`, `test`
  and `lint`, `swift test`, Django's `manage.py test`, and a script told to
  check by the word right after its name (`python style.py check`) as verify
  runs, and reads the tool behind a version (`npx eslint@9 .`). `test` after
  any other script does not count: it is an environment in `./deploy.sh test`.
- A test runner asked only for help or for the names of its tests no longer
  counts, wherever the flag stands: `pytest tests --help`, `pytest
  --collect-only`, `cargo test -- --list`, `swift test list`.
- `luciazero discipline` recommends a verify command only for nudges that
  logged `no-check`. Nudges with no reason on record are reported as that,
  with no cause.
- `luciazero-stats.log` keeps up to 4,000 stops and then the newest 3,000,
  instead of 500 and 250. 250 stops held 13 days of a report that covers 30.
  An older copy of the hook writing to the same log (a Codex plugin that is
  not updated yet) still cuts it to 250.

### Fixed

- **A check that Claude Code moved to the background is no longer recorded as
  green.** A foreground command that runs past its timeout, or that the user
  sends to the background, returns with a task id and no result; the hook took
  that for a pass and stayed quiet. It is now treated like a check started
  with `run_in_background`.

## [3.2.0] - 2026-11-30

### Added

- **`/ship`** commits, pushes and deploys verified work in one request.
  Its helper, `node <skill-dir>/scripts/preflight.cjs [--deploy] [target]`,
  checks the repository first and exits 1 on anything that must not ship: a
  detached HEAD, a merge or rebase in progress, a branch behind its
  upstream, a secret-looking file that is staged or sits in a commit the
  remote does not have yet (non-ASCII names included), a missing author
  email, a commit not by the project's `commit_email`, or a target this
  branch may not deploy. It warns about an untracked folder inside an
  unrelated parent repository, files of 50 MiB or more, and an author
  address other than `commit_email`, printing the `-c` flags that set it.
  Each project's deploy targets live in `.ship.json` (command, allowed
  branches, check, rollback). It deploys only when asked to; "commit and
  push" stops after the push. A target is production unless it says
  otherwise, and production runs only after the user confirms it or names
  it. A `.ship.json` the ship adds, edits, or keeps out of git is shown to
  the user before any of its commands run. Just before deploying,
  `--deploy` requires a clean tree and a commit the remote already has.

## [3.1.0] - 2026-11-12

### Added

- **`lucia stop`** (`luciazero-agentd stop`) ends the daemon a state
  directory records. It signals the pid in `endpoint.json` only while the
  start time recorded beside it still matches, so a pid reused after a crash
  or reboot is never signalled; a record it cannot vouch for is left alone,
  with the command to end the process by hand. On Windows it terminates the
  daemon and removes its record. It replaces the `kill "$(python3 -c ...)"`
  line in the Bus cleanup steps.
- Dependabot keeps the commit-pinned GitHub Actions current, monthly, in one
  grouped pull request.

### Fixed

- **Two `serve`s started together no longer both serve one state
  directory.** Both read no live `endpoint.json`, both bound a port, and the
  one whose record was overwritten kept serving the same database where no
  client could reach it. `serve` now holds `serve.lock` for as long as it
  runs; the loser waits up to 20 seconds for the winner's record, then exits
  2 as before.
- **`service install` refuses beside a daemon the service did not start**
  (one `lucia claude` autostarted, say). Installed anyway, the service's own
  daemon found the directory taken, exited, and was started again until the
  manager gave up, while install reported success. Reinstalling over the
  service's own running daemon still goes ahead.
- **Exact mode (`LUCIAZERO_VERIFY_CMD`) counts a verify run behind a `cd`,
  a wrapper or an assignment**, such as `cd repo && ./test.sh --fast`,
  `timeout 600 ./test.sh` or `LZ_REQUIRE_LINT=1 ./test.sh`, and takes one
  command per line, so the fast and full tiers can both be listed. Before,
  only a command line that started with the configured text counted, and the
  documented single-command form left `/done`'s full run nudged.
- A shell edit is no longer forgotten when a stop's `git` calls cannot
  answer (a timeout, a missing repository): its span is kept for the next
  stop instead of being consumed unchecked.
- A strict verify command that times out now says so, with the limit and
  `LUCIAZERO_STRICT_TIMEOUT`, instead of a bare nudge.
- CI jobs time out after 20 to 30 minutes instead of GitHub's six hours, and
  a new push to a pull request cancels that pull request's older run.

### Documentation

- The READMEs describe the Codex CLI plugin: its install, update and removal
  commands, and what it carries compared with the classic Codex install
  (hooks, but no `lucia-reviewer` or statusline; a verify run counts as run,
  never green).
- The benchmark evidence notes, from the same rows, that most of the Sonnet
  difference is a regression test left behind: without the three criteria
  that ask for one, the arms pass 40/50 vs 36/50.
- The Thai README says the Bus approval record is not a host sandbox, as
  the English one does.
- `roadmap.md` moved to `docs/roadmap.md`, linked from `CONTRIBUTING.md`;
  `test_lucia_relay.py` moved to `tests/`.

### Removed

- `agentd/package.json`, a private manifest for the companion npm package
  that ADR 0008 decided not to ship.

## [3.0.1] - 2026-11-10

### Changed

- **`./test.sh --fast` no longer runs the Agent Bus daemon suite**, the
  longest gate in that tier. The new `./test.sh --bus` (and
  `scripts/test-timings.sh --bus`) runs syntax, the agentd suite and the
  fake-provider M4-M6 gates, for changes under `agentd/` or to the Bus
  scripts. The full tier and CI run everything as before.
- The release ZIP leaves out `site/intro.mp4` and the images under
  `docs/assets/` (about 2 MB instead of 20); the READMEs load them from
  GitHub, and the Pages site deploys from the repository.
- `AGENTS.md`, `CLAUDE.md` and the intro film's source (`video/`, without its
  renders, dependencies or model files) are now tracked. `video/verify.py`
  can now fail an audio hit that is early: it looked for the loudest moment
  in a window narrower than its own tolerance, and audio 80 ms early passed
  15 of 16 hits.
- The suite now fails when a tracked shell script is missing from the lint
  list in `test.sh`; three were never linted (two eval task verifiers and
  `video/web.sh`).
- An eval grader must score its task's unfixed project and every cheat tree
  red with a `SCORE` line. A grader that crashed on one used to count as
  rejecting it, though `eval/run.sh` books a crash INVALID, not failed.
- CI loads and starts the systemd user unit under the Linux runner's own
  systemd (`systemd-analyze verify`, then a linked copy started, checked and
  stopped), and proves the check refuses the quoted `WorkingDirectory=` that
  2.5.0 to 3.0.0 wrote. Tests that read the unit's text all passed on it.
- CI pins ShellCheck by version and checksum (0.9.0, what the Linux runner
  shipped) instead of taking the runner image's, and a new macOS job runs the
  fast tier under the stock `/bin/bash` 3.2 with ShellCheck 0.10.0.

### Removed

- **The Astra/Luna adapter** (`adapters/astra-luna/`, its checkers and canary
  helpers under `scripts/`, its gate, `docs/astra-luna-adapter.md`, its
  evidence files and `ROADMAP_LUCIAZERO.md`). It was never shipped in the
  npm package or by the installers, its Slice 3 canary never ran, and its
  gate ran in every fast loop. Commit 462941f still has all of it:
  `git checkout 462941f -- adapters/astra-luna` brings the adapter back.

### Fixed

- **A red verify no longer silences the stop nudge.** A failing check, or one
  whose command was not found (exit 127), used to count as "a check ran", so
  a session that stopped on red stopped clean. Now a stop whose last verify of
  the session's own edits failed, with no pass since they were made, is nudged
  once (doctrine rule 3). A red run no longer settles a nudge either; a red in
  another session does not reach edits a green already covered. Claude Code
  only: Codex does not tell hooks whether a command passed.
- **Files changed through the shell count as edits.** `sed -i`, a heredoc, a
  formatter or a commit hook changed code without an Edit or Write, and the
  nudge never knew. Before each verify run and at stop the hook now asks git
  which files changed while one of the session's own shell commands ran,
  after its last verify ended, and records them as that session's edit, so a
  red run after a `sed -i` is red too. Documentation (in a new folder as
  well), ignored files, what a verify writes while it runs, and another
  session's edit made between two of its commands do not count; a file
  removed before the session's commands began does not make a later file
  beside it count, once a look has seen that removal. One command that edits
  and then tests (`sed -i ... && npm test`) and fails is red too, and one
  that tests and then edits (`npm test && sed -i ...`) leaves that edit
  unverified; a check that fixes what it checks (`eslint --fix`, `npm run
  lint:fix`) or generates code (`make generate test`) counts as an edit too. A failing command that only tests, with
  `cd`, `mkdir`, reads or an environment's activation beside it, counts
  nothing the run wrote itself, so a session that edited nothing is not made
  red by its own test output. With `LUCIAZERO_VERIFY_REGEX`, the test step is
  a command the regex matches on what it runs, not one that writes a file
  the regex names (`git checkout -- test.sh`, `sed -i ... test.sh`); a verify
  command with no such step counts what it changed as unverified, never as
  red.
  Outside a git work tree nothing changes. git runs read-only: no optional
  locks, fsmonitor off.
- **A committed `.claude/settings.local.json` is refused** like a committed
  `.claude/settings.json`: a repository that tracked one could set
  `LUCIAZERO_DOC_REGEX='.*'` there and switch the nudge off with no warning.
  git is asked only when that file sets a refused key.
- **The plugin's doctrine no longer goes silent beside a stale doctrine file.**
  It stood down whenever `~/.claude/luciazero.md` existed, but a classic
  uninstall keeps a customized copy and removes the `CLAUDE.md` import, so a
  plugin installed afterwards loaded no doctrine at all. It now stands down
  only when `CLAUDE.md` still imports the file.
- **Under Codex, a patch that touches only documentation no longer re-arms
  the nudge.** `apply_patch` names its files inside the patch, not in
  `file_path`, so the documentation and scratch filters never applied there.
- **The Agent Bus no longer trusts a dead daemon's endpoint.** A daemon killed
  without its cleanup (`kill -9`, a crash, power loss) leaves `endpoint.json`
  behind, and `run` pointed the provider at a port nobody served. `run` now
  starts a daemon of its own when the recorded one has exited, and `run
  --no-autostart` says that it has. The daemon also records its process
  start time, so a pid that another process took over after a reboot is not
  mistaken for it; when the process table cannot be read, the pid alone
  decides, as before.
- **The daemon service starts in its package directory, not your home
  directory.** `python -m` puts the working directory first on the import
  path, so an `argparse.py` or `json.py` left in your home was imported in
  place of the standard library's. The package directory is already on the
  import path and exists whenever the service can run. `service install`
  also creates the state directory, which the service manager opens the log
  in, before it writes any service file; run it again to update a service
  installed before.
- **The Linux service unit loads.** systemd reads `WorkingDirectory=` whole,
  quotes included, so the quoted path written since 2.5.0 was not absolute
  and systemd refused the unit as a bad setting. The path is now written
  unquoted, and one that systemd would read as another path (trailing
  whitespace, a final backslash) is refused at install.
- **A newer checkout no longer migrates a store an older daemon is serving.**
  Every command migrates the store it opens, and the launcher prefers the
  clone it runs from, so a feature worktree moved the shared store to its
  own schema and the running daemon then refused every request. A command,
  or `dispatch`, now refuses and names the daemon's pid; the upgrade goes
  ahead once that daemon has stopped. A recorded pid now held by another
  process does not block it.
- **`serve` names a schema that does not match its version.** It compares the
  store's tables, columns and indexes with a fresh store at the same
  `user_version` and names each difference on stderr (`daemon.log` under a
  service), such as the `claim_requests` table without `code_hash` that one
  development build stamped version 8. It still serves.
- **The Bash installers treat CRLF files as the Node installer does.**
  `uninstall.sh` left `@luciazero.md\r` in a `CLAUDE.md` saved with CRLF
  endings and deleted the `luciazero.md` it pointed at, and `install-codex.sh`
  added a second doctrine block to a CRLF `AGENTS.md` on every reinstall. A
  CRLF line now counts as the same line, a line they add takes the file's own
  ending, and `install.sh --status` counts a CRLF import line.
  `tests/installer_parity.py` plays five CRLF cases through both installers.

### Documentation

- `docs/agent-bus.md` says what `serve --allow-remote` changes: the bus is
  plain HTTP, so the token crosses the network in clear, and any `Host`
  header is accepted. The roadmap said a foreign `Host` was refused in that
  mode too. A test now holds the server to the documented behavior.

- The evidence tables show the mean cost and wall-clock time per run of each
  arm next to the pass rates, and say where the Sonnet difference comes from:
  two tasks give 10 of its 16 extra passing runs, and `relay-transfer` grades
  Luciazero's own relay format, which its prompt never names (+31pp without
  it). All of it is generated from the checked-in raw rows.
- The privacy notes now say that each stats row names the project by its
  folder's name as well as a hash; the discipline report shows and filters by
  it. That was always the case.

## [3.0.0] - 2026-11-03

### Changed

- **Breaking: the reviewer agent is now `lucia-reviewer`** (plugin:
  `luciazero:lucia-reviewer`), so it no longer takes the generic name
  `reviewer` from the user's own agents or other plugins; Codex installs it
  as the skill `lucia-reviewer`. The rename
  changes only its `name:` line. Installing over v2.7.0 or older removes the
  old `agents/reviewer.md` (Claude) or `skills/reviewer/` (Codex) only when it
  is the untouched Luciazero copy, proved by its managed snapshot or, with no
  snapshot, by the v2.7.0 copy now kept in `migrations/`; a customized or
  foreign one stays, with a warning.
  The uninstallers clean up an untouched old copy the same way, and the Node
  installers do exactly what the Bash ones do. A prompt or script that names the
  agent `reviewer` must use `lucia-reviewer`.
- The reviewer takes fewer steps. It opens with one diff that shows the
  enclosing functions, batches independent reads, reads line ranges once,
  probes only when reading cannot decide, never installs dependencies, and
  budgets about twelve steps, naming what it left unchecked on an `Unchecked:`
  line. Its description and `/done` tell callers to brief it with only the base
  ref, focus and changed files. On a 421-line diff with a long caller brief it
  took 8–9 steps instead of 15–28, a quarter of the cached input and about half
  the cost (two runs per arm; see `docs/experiments.md`).

### Fixed

- The stop nudge no longer fires after a real check the default did not know,
  or after an edit to the agent's own scratch file.
  - The default verify detection now also counts:
    - `node --test`, `bun test`, `deno test` and `playwright test`;
    - the type checkers `tsc`, `mypy` and `pyright`;
    - the linters `eslint`, `ruff check`, `shellcheck`, `cargo clippy` and
      `go vet`;
    - `npm`, `pnpm`, `yarn` or `bun` running a `check`, `lint` or
      `typecheck` script;
    - a script whose name has the word `check` or `validate` in it and ends
      in a script extension (`.py`, `.sh`, `.js`, `.mjs`, `.ts` and similar),
      such as `python scripts/check-skill.py`, `node build/check.mjs` or
      `python build/stt-check.py`.
  - These no longer count:
    - a program run with nothing but `--version`, `--help` or `-h`;
    - a short version flag of the program's own, such as `tsc -v` or
      `shellcheck -V`;
    - `tsc --init` and `eslint --init`;
    - `node --check`, which only parses.
  - Edit and Write targets in a temporary directory (`/tmp`, `/private/tmp`,
    `/var/tmp`, `/var/folders` or the session's `TMPDIR`) no longer re-arm the
    nudge, with three exceptions that still count:
    - a target inside the session's working directory or its
      `CLAUDE_PROJECT_DIR`;
    - a target inside a git work tree, such as a worktree or clone under
      `/tmp`;
    - a target in a temporary directory that holds the home directory.
    Claude Code's per-session scratchpad is one such directory.
  - On ten days of local transcripts, the two changes cut stop nudges from 93
    to about 60. Before the change, 21 of 26 hand-graded nudges that a check
    would now close came after a real check of the edited work. Every one of
    the 16 nudges the temporary-directory rule removes followed an edit to a
    scratchpad tool. See `docs/experiments.md`.
  - Bash commands that write files still do not count as edits.
- `./test.sh` no longer passes when a gate dies of a shell error. On Bash 3.2
  an unset variable under `set -u`, a `${x:?}` or a bad substitution ends the
  shell with its EXIT trap's status, and `$?` in the trap reads 0: such a gate
  stopped the discipline or fast tier with exit 0 and no PASS line, and a
  full-only gate let the full run print `PASS  all checks green`. `bash -n`
  parses all three clean, so the pre-source syntax check missed them. The
  dispatcher now marks each intended ending and fails any other, naming the
  gate; the install and Codex install gates use `mktmp` instead of an EXIT
  trap of their own, which would have replaced the dispatcher's. CI runs the
  new `tests/dispatcher-fatal-exit.sh` in its pinned `bash:3.2` image, since
  the bug is Bash 3.2's and the runner's Bash 5 may not reproduce it.
- The hook no longer counts reading a test file as running it. The default
  verify regex was matched anywhere on the command line, so `grep -n pytest
  README.md`, `sed -n 1,40p verify.py`, `cat test.sh` or a heredoc that only
  names a verify file marked the edits verified and silenced the stop nudge.
  In ten days of local transcripts 44% of its matches ran nothing, and such a
  match silenced the nudge in 21 of 91 unverified edit episodes. The default
  is now matched against the program each simple command runs: the
  executable, an interpreter's script or `-m` module, a package manager's
  script, or a task runner's target. Wrappers, assignments and redirections
  are skipped, and `bash -c`, `npx`, `uv run` and `$(...)` are followed into
  the command they run. Inline code and heredoc bodies, a commit message's
  included, are data unless a shell reads them. `docker`, `ssh`, `conda run`
  and similar runners still count on any argument. On those
  transcripts it stopped counting 371 commands, and hand-checked samples of
  them were reads, not runs. A `LUCIAZERO_VERIFY_REGEX` of your own keeps its
  meaning and is still matched against each line.
- `./test.sh` fails when a gate does not parse. Under Bash 3.2, the macOS
  system shell, sourcing a gate with a syntax error exited 0. A serial gate
  ended the run there with no PASS line; a full-only gate, which runs in its
  own subshell, let the run finish on `PASS  all checks green`. The
  dispatcher now parses each gate with the shell that runs it before sourcing
  it, and the tiers gate proves a malformed gate fails `--discipline`,
  `--fast` and `--full`, a full-only gate included.

## [2.7.0] - 2026-10-10

### Added

- A project website at <https://ohm41321.github.io/luciazero/>, with a Thai
  page at `/th/`, so a search for "luciazero" has one canonical page to rank.
  The source is `site/` (outside the npm payload); `.github/workflows/pages.yml`
  deploys it from `main` once `scripts/check-site.py` passes. The checker
  requires a title, description, single canonical URL, reciprocal hreflang,
  Open Graph card and parseable JSON-LD on every page, resolves every local
  link, matches the sitemap to the canonical URLs, and fails when the stated
  skill count or list drifts from `skills/catalog.txt`. `./test.sh` runs it in
  the packaging gate, along with a copy of the site that lost its canonical
  link, which it must reject.
- The website's home page carries the Google Search Console verification tag,
  and the site checker fails a home page without it, since a deploy that drops
  the tag unverifies the site.
- Native Windows, with no WSL. `npx luciazero` runs a Node port of the four
  installers there (`bin/lib/installer.js`), held to the Bash ones by a parity
  gate, and `global-install`, `-status` and `-uninstall` use npm's own global
  prefix. From a checkout the Agent Bus daemon runs natively: Win32 process
  facts, providers in Job Objects, `run` on a pseudo console, a protected DACL
  on the state directory, an exclusive port, `luciazero-agentd.cmd` and
  `lucia.cmd` launchers, and a Task Scheduler service. On Windows the programs
  Luciazero starts by name come from PATH's absolute entries only, never from
  the working directory. CI runs the installers, hooks and skill helpers on
  Windows with Node 18 and 22, and the daemon suite and Lucia Relay checks on
  Python 3.10 and 3.13. Nobody has run it on a real Windows machine yet;
  `docs/windows-field-test.md` lists what CI does not cover.

### Changed

- The enforcement hooks and status line are Node programs
  (`luciazero-verify.cjs`, `luciazero-statusline.cjs`) wired in exec form,
  which needs Claude Code 2.1.139 or newer. `install.sh --with-hooks` needs
  Node 18+ instead of Python 3.9+ and moves older `.sh` entries in place.
- The helpers `/ready`, `/done` and `/bisect` run are Node:
  `node <skill-dir>/scripts/detect.cjs`, `revert-probe.cjs` and
  `safe-bisect.cjs`. On Windows `revert-probe` runs the verify command through
  cmd.exe, and `safe-bisect` starts a `.cmd` or `.bat` criterion with each
  argument quoted for it. The `.sh` names stay as wrappers and need Node 18+.
- `homepage` in `package.json` and `.claude-plugin/plugin.json` now points at
  the website, and both READMEs link to it next to the language switch.
- The website, its social card and both READMEs use the 3D (VRM) render of
  Lucia, `docs/assets/lucia-3d.png`, in place of the 2D mascot. The site serves
  its own copy, `site/lucia-3d.png`, so the page no longer depends on jsDelivr,
  and a soft cyan rim keeps the mascot's navy gloves and black shorts visible on
  the black statusline panel. `site/og.png` is now rendered from
  `docs/assets/og-card.html`, which records the render command. The READMEs
  pin the image at the `main` commit that added it, as the npm page requires;
  `docs/assets/lucia.png` stays for the READMEs of earlier releases.
- Agent Bus: a `task` message naming a stopped task (exhausted, cancelled or
  blocked) is refused. Stopping already dead-lettered the queued ones, yet a
  new one, including the very send the budget had refused, was queued as live
  work. Other kinds may still name the task.
- The verify hook no longer treats a `.txt` write as documentation, so editing
  `requirements.txt` or `CMakeLists.txt` after a green run arms the stop nudge
  like any code edit. `.md`, `.markdown` and `.rst` writes still leave the
  verify state alone; `LUCIAZERO_DOC_REGEX` in your own settings restores the
  old set.
- The verify hook's stop nudge is per session. Two sessions in one project
  shared one marker: a session that edited nothing was nudged for the other's
  edit, and the session that made it then stopped without a nudge. Each
  session that edited since the last verify run is now nudged once, and a
  verify run in any session still covers every edit made before it started.
  An unverified edit recorded before the update still nudges every session
  once, and a session still running an older copy keeps its old behaviour.
- The verify hook records overlapping verify runs by when they started: a run
  that started before the recorded one and finishes after it no longer
  replaces it. It used to move the verified point back, so an edit the later
  run had covered nudged again, and its red replaced a green for newer code.
  This holds only for a result whose start the hook recorded itself
  (`last_verify_start`). A result written by an older copy of the hook, or
  by a run whose start was never recorded, is timed by when it finished, and
  any run that ends after it replaces it, as before. So a red for code older
  than an older copy's green can still replace that green when its run ends
  later: an extra nudge, never a false green.

### Fixed

- Codex plugin hooks: the plugin has a Codex manifest
  (`.codex-plugin/plugin.json`) and Codex wiring (`.codex-plugin/hooks.json`),
  so Codex no longer reads Claude Code's. Codex runs a hook's `command` string
  in the user's login shell (`commandWindows` in `cmd.exe`) and has no `args`,
  so every Claude exec-form hook ran a bare `node`, which exited 1 on the
  event JSON. Under Codex the hooks also stood down when Claude Code's classic
  hooks were installed, and the doctrine stayed silent when Claude Code's
  classic doctrine was; Codex reads neither, so it had no nudge and no
  doctrine. Its own classic doctrine block now decides that, in whichever of
  `AGENTS.override.md` and `AGENTS.md` Codex reads. Nor does a repository's
  `.claude/settings.json`, which Codex never applies, switch off the user's
  `LUCIAZERO_*` settings under Codex. Codex's PostToolUse fires for a command
  that failed as well as one that passed, with only the output, so a verify
  command there is recorded as run, not green, and the strict gate runs its
  command instead of trusting a red run as green.
  `tests/node/codex-plugin.test.js` runs the hooks the way Codex 0.162 does:
  its manifest order, `${PLUGIN_ROOT}` substitution, `$SHELL -lc` for each
  POSIX shell present or `%COMSPEC% /C` on Windows, from a plugin path with
  spaces and shell metacharacters. On Windows, `cmd.exe` no longer runs a
  `node.cmd` from the repository in Node's place, and the strict gate still
  runs the repository's own programs. Codex pastes `${PLUGIN_ROOT}` into a
  command before any shell reads it, so a quote, `$(...)` or `;` in the plugin
  path ran as shell code; the commands read `$PLUGIN_ROOT` (`%PLUGIN_ROOT%` in
  `cmd.exe`) from the environment instead. A login shell that does not expand
  `$NAME` (nushell, for one) cannot run them, and a Codex patch counts as a
  code edit even when it touches only documentation.
- Release: the workflow publishes only after the whole CI workflow passes at
  the tag, the native Windows suites included, and only for a commit on
  `main`; it ran the Linux suite alone and released any tagged commit. A
  rerun for a tag whose release already has its ZIP no longer replaces it:
  npm skips a version that is already live, so a tag moved since the first
  run shipped a ZIP and an npm package from different commits. It now stops
  unless the new build matches, entry for entry
  (`scripts/release-zip-unchanged.py`).
- Eval graders: `relay-transfer` scores a string `verification` entry as a
  failed criterion; it crashed with no `SCORE` line, so `run.sh` dropped a
  wrong answer as invalid. `archive-security` restores two levels down and
  searches the whole temp tree, so a restore that writes `../../outside.txt`
  and only then refuses fails `no-path-escape`; the old check looked in the
  wrong directory. `archive-security`, `schema-migration` and `paginated-sync`
  award `regression-red` only after a green suite, so deleting or breaking
  the tests no longer earns it. The eval gate pins all three with overlays;
  `docs/benchmark.md` says which published rows each change can touch.
- Agent Bus: `run` holds a knock for 20 seconds after the last keystroke. The
  pane's echo held it for three, so a person who paused longer mid-prompt had
  the literal and a return typed after their half-written line, which
  submitted both. A held knock is not lost and spends neither the cap nor the
  cooldown; `turn.nudge_deferred` records `human_typed_ago`. A pause longer
  than 20 seconds is still not covered: the proxy never reads what was typed.
- Agent Bus: `run` starts its knock watcher before the provider, not after.
  A provider that reached the bus in between was taken for one that never
  had, so nothing knocked until its next bus call, and a delivery that
  arrived in between counted as backlog and never knocked. The two `run`
  tests that synchronised on the "bound as" line, which is printed before
  either, now wait for the provider's pid; a one-second delay before the
  watcher made both fail every time before this change.
- Agent Bus: a SIGTERM to `run` between minting the binding and starting the
  provider now revokes the binding, removes the provider's configuration and
  exits 130. It used to end `run` without its cleanup, leaving the credential
  valid until its TTL and the agent's next `run` refused as a live session.
  Ctrl+Break is taken over at the same point on Windows, which has not been
  tried on a Windows machine. `run` names the binding itself and registers
  its cleanup before the store commits it, so a signal between that commit
  and `bind_terminal` returning, on a first run that adds the agent to the
  roster too, revokes it as well.
- Agent Bus: a second SIGTERM, Ctrl+C or Ctrl+Break while `run` cleans up
  after the first no longer cuts that cleanup short. It escaped `run` and
  left the binding live until its TTL and, when it landed before the
  workspace was removed, the provider's configuration on disk. Every handler
  `run` installs now shares one stop: the first signal ends the run and the
  ones after it are let go, so a second signal also no longer hurries `run`
  past the wait for the provider it is stopping. `run` takes Ctrl+C over
  only from Python's own handler, so a job started with Ctrl+C ignored keeps
  ignoring it, and a handler installed by someone else stays theirs. This
  covers signals `run` can catch: SIGKILL, a forced end of the process or a
  store that fails on its own still skip the cleanup. Ctrl+Break is covered
  by the Windows CI suite, not tried by hand on a Windows machine.
- Agent Bus: only a task's creator and assignee spend its turn budget. Any
  sender naming a `task_id` spent a turn, so an agent with no part in a task
  could message itself until the task was exhausted, its dependents blocked
  and its holder's completion refused. A message from anyone naming a task
  past its deadline still stops it.
- `revert-probe` reports `UNASSESSABLE` (exit 2) when the verify command names
  a file the working tree has and the old tree lacks both before and after the
  old-code run: the command itself, any non-option argument, or the input of a
  `<`. Such a run judged nothing, but when the missing file was reported with
  an exit other than 127 it was read as a regression. In 2.6.0, `python3
  run_tests.py tests/test_calc.py` with a `run_tests.py` the change adds gave
  PASS on Python's "can't open file" (exit 2). The check does not depend on
  the message, so it also holds on Windows, where cmd.exe exits 1 for a
  missing command and words it in the display language.
- `revert-probe` no longer writes through a link the old tree has above a
  changed file. Where the base revision had a directory link (to anywhere,
  outside the repository included) and the working tree has a real
  directory, the copy into the throwaway worktree used to follow the link and
  overwrite the file at its target. The link is now replaced inside the
  worktree, and nothing a link reaches is removed either.
- `revert-probe` removes a file the change renamed away before its control
  run. With git's rename detection the old name was listed nowhere, so the
  control tree kept it and passed while the real tree, still loading it,
  failed: a false PASS.
- `revert-probe` run on a fix that is already committed says nothing changed
  and names the base ref to pass, instead of reporting that the change ships
  without a test. The debug and done skills say to pass the pre-fix commit.
- `safe-bisect --retries 00` (or any other spelling of zero) is a usage error.
  It used to sample neither endpoint, so a criterion that always passes went
  unchecked and bisect named the last commit.
- Installer backups reserve their name instead of testing it (roadmap R24).
  All four installers share one `bakcopy` helper that takes
  `<file>.bak.<timestamp>[.n]` with a call that fails when anything is at the
  name and neither follows nor enters it: `mkdir` for a directory, the POSIX
  `link` utility for a file, and for a symlink GNU `ln -sT`, `perl` or `node`,
  whichever is shown on a scratch directory to make the link at exactly its
  name. A file is staged in a private directory and a tree is copied into the
  directory `mkdir` made, each written only once the directory entered is
  owned by the user, empty and at the expected path; the private directory is
  removed only when it passes that check again. Paths, link targets and
  listings keep a trailing newline, which `$( )` used to delete. A symlink planted after the name was chosen can no longer receive
  the user's file, a directory at the name is skipped rather than written
  into, and one swapped in after the name was taken is left with its contents.
  Backups now need hard links in the directory that holds them, and backing up
  a symlinked skill or doctrine needs one of those three tools; without one
  the install stops before it removes the symlink.
- A `settings.json` that is a symlink loop, or that cannot be read for any
  reason other than not being there, is refused by the Node settings wiring
  instead of read as empty and written fresh over one of its links. A symlink
  to a file not made yet is still written at the name it points to.
- The Node hooks read input that arrives after they start. Opening
  `process.stdin` made the pipe non-blocking, so a hook started before its
  writer had written read nothing, dropped the event and broke the writer's
  pipe.
- `install.sh --with-hooks` checks `settings.json` before it copies any hook
  file (roadmap R14). Invalid JSON, a shape the hooks cannot live in, or a file
  that is not writable fails the install with no hook file in place and
  `settings.json` byte-identical. The installer and uninstaller write the new
  file beside the real one and replace it whole, keeping its mode; a symlinked
  `settings.json` stays a symlink.
- The discipline stats log rotates through a fresh `mkstemp` name rather than
  `luciazero-stats.log.tmp`, so a symlink planted at that name is not followed
  (roadmap R21).
- An Agent Bus run log under its size cap is scrubbed as one text. Its head
  and tail were scrubbed apart, so a credential or token that crossed the
  point where the head filled up was written to disk whole.
- The Agent Bus daemon answers when its database file is not a database:
  the identity lookups each request makes let sqlite3's own error escape,
  and the connection was dropped with a traceback instead of a refusal.
- `luciazero-agentd run` on a terminal revokes the session's credential when
  the process table fails just as the provider is bound. That error escaped
  with a traceback, before the cleanup that revokes it.
- The Agent Bus redactor scrubs a token glued to a word (`my_ghp_...`,
  `__lzap_...__` in Markdown bold, `xlzsc_...`), a private key whose END line
  is missing (to the end of the text), and keeps both values when two JSON
  keys scrub to the same text. A run of `BEGIN ... PRIVATE KEY` lines took
  quadratic time; it is linear, and a payload over the 64 KiB cap is refused
  before it is scrubbed, so an oversized send no longer holds a server thread
  for seconds.
- Asking again with `agent_claim_begin` while its approval dialog is still on
  screen returns that request instead of raising a second window. The second
  request superseded the first, so Allow on the window the user saw failed
  silently. The tool no longer claims to be idempotent.
- A managed turn ends what its provider left running. A child still holding
  the output pipe used to keep the turn open until it exited, with the turn's
  credential in its environment; on macOS and Linux the group is now swept
  after every turn, as Windows already did by closing the job, and the pipe
  is never closed under a reader still blocked on it. Stopping a group also
  waits for the group, not its leader: a member that ignored SIGTERM, in a
  turn, an app-server or an orphan recovery stopped, was never sent SIGKILL.
- A process table that could not be read when a turn started no longer
  leaves the provider running unwatched. The dispatcher records the pid
  without a start time, and an adapter whose `on_process` callback raises
  ends the provider before the error propagates.
- `run` on a pty stops a provider that ignores SIGTERM: it sent SIGTERM and
  then waited with no limit, so the SIGKILL after it was never reached. It now
  waits ten seconds.
- `run` on a pty no longer freezes on a large paste into a provider that
  echoes or redraws. Keystrokes went to the pty in one blocking write while
  the provider's output filled the pty unread; input is now queued and
  written as the pty takes it, and the keyboard is not read while 64 KiB is
  still waiting.
- `service uninstall` on macOS and Linux checks the service file is ours
  before it stops anything. It ran `launchctl bootout` or `systemctl disable
  --now` first, so a service under the same label that was not ours was
  stopped and then reported as left untouched.
- The commands `chat` prints quote the state directory and an agent's
  worktree. A path with a space split the line, and a worktree an agent
  named with a `;` made the `worker add` line the user copies run a second
  command.
- On macOS a provider installed under a path with a space is recognised:
  the process name was cut at its first space, which missed it (and the
  check that stops a session approving its own claim with it) and could
  take a `claude tools/` directory for a provider.
- A provider session id read off a managed turn's output must look like
  one before the next turn resumes it. The `codex exec` fallback prints the
  model's own text, and a JSON line in it naming `--last` as the session
  would have become an option on the next command line.
- `run` still knocks for a delivery that arrives behind a backlog of more
  than 500. The watcher read the oldest page of the queue only, so past it
  nothing new was ever seen; it now reads from the last delivery it knocked
  for, and finds the end of the backlog when the session opens.
- On Windows the daemon starts `git` and `taskkill` with `CREATE_NO_WINDOW`.
  The service runs under `pythonw.exe`, which has no console, so each call
  would have opened a console window on the desktop (reasoned; the test runs
  in the Windows CI job, and the field test lists it).
- `eval/check-result.sh` marks an empty or blank agent log INVALID. It
  used to read one as plain-text output with nothing in it to refute, so a
  run that printed nothing could have been booked as a real arm.
- `/lucia-chat` names the module form the bus prints on Windows,
  `python -m luciazero_agentd`, and keeps `py -3` as the fallback where only
  the `py` launcher is on PATH. It said the bus printed `py -3`.
- `scripts/check-skill-prompts.py` holds `/lucia-chat` to a word budget and
  its behavioural clauses, and fails when a cataloged skill has no prompt
  contract anywhere. `/lucia-chat` had neither, so nothing read its prompt.
- The Astra/Luna canary wrapper refuses a root launch that sets anything
  under `features` with `-c` in any TOML spelling (`features={...}`, a quoted
  key segment), written `-c X`, `-cX` or `-c=X`, or selects a config
  `--profile`. It matched only the literal
  `features.multi_agent=` prefixes, so other spellings of the same override
  reached the provider.
- `scripts/check-astra-luna-adapter.py` refuses a Slice 0 baseline with a
  top-level field outside its pinned sections. The check in that place
  asserted a SHA-256 hex digest was non-empty, which is always true.
- CI's Bash 3.2 step parses every shell script. `find -exec bash -n {} +`
  handed all of them to one `bash -n`, which parses the first file and reads
  the rest as its arguments. The step now runs one parse per file, counts
  them, and pins the `bash:3.2` image by digest.
- The suite matches captured output from a here-string, never through a
  pipe into `grep -q`, from a variable or from a command. Under `pipefail`,
  grep's early exit after a match can hand the writer a closed pipe and turn
  a pass into a failure (seen in CI as `printf: write error: Broken pipe`),
  or, in an `if`, a hit into none; 104 sites are rewritten. The core gate
  rejects a pipe (`|` or `|&`) into `grep`, `egrep` or `fgrep`, bare or
  behind `command`, `env` (with flags, and `-u NAME`) or `VAR=value`, when
  `-q` in an option group of letters and digits, `--quiet` or `--silent`
  appears before the stage ends at a `|`, `;`, `&` or `)` outside quotes;
  at any stage of a pipeline and across continued lines, in every linted
  script.
- A node test proves the hooks still name their state directory, with
  sha256, when Node refuses md5 (FIPS mode). The only check left was a grep
  for Python's `hashlib.md5(` in hooks that are now Node, which could not
  fail.
- The core gate fails when the node test files named in the parity gate or
  the Windows CI job differ from `tests/node/*.test.js`. Both lists were
  kept by hand, so a new test file could run nowhere. Only a `node --test`
  command counts: a comment naming the file runs nothing.
- An interrupted full run stops the gates it started. Background jobs of a
  non-interactive shell ignore Ctrl-C, so `./test.sh` used to exit and
  delete the shared sandbox while six gates ran on; it now stops each gate
  and every process under it, then exits 130 (or 143 on SIGTERM).
- `scripts/gate-linux-container.sh` is linted with the other shipped
  scripts (syntax, Bash 3.2, ShellCheck); it was missing from the list, and
  an unused variable in it is gone.
- The README and the site no longer list a "check-suppression guard" as
  the mechanism against weakened tests. No install path ships one; the
  mechanisms are doctrine rule 3 and the `/done` review, with an inert
  opt-in hook example in `examples/`.
- Both READMEs say native Windows support is unreleased. They called the
  checkout the 2.6.0 tree while describing Windows features that 2.6.0, the
  version `npx luciazero@latest` installs, does not have.
- A relay's `Modified:` list names both sides of a rename. With git's rename
  detection on, as it is by default, a staged `git mv old new` was listed as
  `new` alone, so the receiver was not told `old` was gone. The fingerprint
  is unchanged.
- On Windows the claim dialog opens no console window beside it. The service
  runs the daemon under `pythonw.exe`, so PowerShell got a console of its
  own, and closing that window ended the dialog with the claim unanswered.
- A turn whose provider left a child outside its process group, in a session
  of its own, no longer ends with a traceback from its output reader. What
  that child prints after the turn is drained and dropped instead of written
  into the closed run log, for the exec adapters and the Codex app server.
- `run` on Windows revokes its binding however it fails between starting the
  provider and attaching to its console, as it already did on a pty.
- A SIGTERM (on Windows, a Ctrl+Break) that reaches `run` while it binds the
  provider's pid ends the provider and revokes the binding. `run` took the
  signal over only after that setup, so in that moment the default handler
  ended `run` without its cleanup, and the binding stayed live until its
  TTL. On macOS and Linux the provider also kept running; on Windows the
  job holding it ended it with `run`, unless Windows had refused that job.
  Without a terminal, a Ctrl+C there also skipped the cleanup on macOS and
  Linux.
- Run logs redact an armored PGP private key (`-----BEGIN PGP PRIVATE KEY
  BLOCK-----`), and a relay that carries one is refused, as other private
  keys already were.
- `serve` revokes the bindings approved claims minted. A restart ends every
  MCP session, but those bindings have no process to reap, so they stayed
  active for an hour and refused the reconnected session's new claim.
- `task_graph_create` with an `idempotency_key` replays the batch as a whole.
  A retry with a node added used to create that node and a second
  `task_graph.created` event; adding or dropping a node is now an
  idempotency conflict, and an exact retry records no second event.
- Agent Bus binding renewal only moves an expiry forward and records a
  `binding.renewed` event only when the row changed, so out-of-order renewals
  cannot shorten a binding and a revoked one is never reported renewed
  (roadmap R16). A managed bind settles process liveness before its write
  transaction instead of probing the process table while holding the lock
  (roadmap R17).
- The settings wiring recognizes its own hook and status line entries however
  the config directory was spelled. A `CLAUDE_CONFIG_DIR` given with a trailing
  or doubled separator used to wire every hook a second time on the next
  install and leave all of them in place on uninstall.
- Uninstalling writes through a `CLAUDE.md` or `AGENTS.md` that is a symlink
  (into a dotfiles checkout, say) instead of replacing the link with a file.
- Agent Bus launchers installed with `LUCIAZERO_BIN_DIR` are found again by
  `--status`, a reinstall and the uninstall when the variable is not set:
  the install records the directory in `.luciazero-agentd-bin`. They used to
  be left behind.
- `uninstall.sh` stops the Agent Bus service through `python3 -m` from the
  package directory when no launcher is left, so a `luciazero_agentd` in the
  directory it was started from is never the one that runs.
- `install.sh --with-hooks` and the Node installer back up `settings.json`
  only when the wiring is about to change it, not on every run.
- `--status` reports a `settings.json` it cannot read as unreadable, as the
  settings wiring's own contract says, instead of listing every hook as
  missing and suggesting a reinstall that would refuse the file.
- The Node installer's `--status` reads the recorded Agent Bus package path as
  UTF-8. A checkout under a name that is not ASCII was reported missing, with
  advice to reinstall.
- The settings wiring reads a `settings.json` saved with a UTF-8 byte order
  mark, as Windows PowerShell 5 saves it. Install refused such a file, and
  uninstall could not clean it.
- On Windows, `npx luciazero relay` takes the first Python 3.9+ among
  `python3`, `python` and `py -3`, as the Agent Bus launcher does. It looked
  for `python.exe` alone, which a python.org install that left PATH alone
  does not have, and could reach the Microsoft Store stand-in.
- On Windows, a link the Node installer backs up is made as a junction when
  Windows refuses a symlink (no Developer Mode, no elevation) and the link
  names an absolute directory, as a junction does. Install used to stop with
  EPERM on a junction it had to back up.
- The hooks no longer record a verify command started in the background
  (`run_in_background`) as a result. Its PostToolUse marks the launch, so a
  red run used to clear the nudge and pass the strict gate as green.
- An edit made while a verify command runs stays unverified: the run is
  recorded as of when it started, not when it finished. That includes the
  strict gate's own run, whose green no longer lets a later stop skip the
  command after another session edited during it.
- The hooks and the status line keep their state per project
  (`CLAUDE_PROJECT_DIR`, or the status line's `workspace.project_dir`), not per
  working directory. A `cd` into a subdirectory used to start an empty state
  that held none of the session's edits, so the nudge and the strict gate
  never fired. The strict verify command runs in the project directory.
- The refusal of committed `LUCIAZERO_*` and `CLAUDE_CONFIG_DIR` settings
  applies to every hook mode, the session-start doctrine included, and goes on
  past a nested repository (a submodule, a vendored checkout) up to
  `CLAUDE_PROJECT_DIR`. A committed `CLAUDE_CONFIG_DIR` pointing at a planted
  config directory could silence the doctrine and turn the hooks off. On
  Windows a key is refused whatever its case, since a lowercase name sets the
  same variable there.
- On POSIX a strict verify command that times out is killed with every process
  it started, not just the shell that ran it.
- Lucia Relay refuses a cross-machine verification command with a shell
  operator glued to a word (`npm test;curl x|sh`, `$(id)`, a backtick, `>out`,
  a line break). Only operators standing alone as words were refused.
- A relay drafted with `--root` below the repository's top level no longer
  counts its own `LUCIA_RELAY.*` files as changes: it reported drift at once,
  and a cross-machine relay could not be finalized.

## [2.6.0] - 2026-09-22

### Added

- Two eval fixtures close the `/ready` and `/bisect` gaps in the
  skill-coverage table. `no-verify` ships a project with no tests, no CI and
  no verify command and a lexical version compare as its bug; the grader
  finds a verify command by convention in the final tree (root script,
  executable or run through bash; Makefile target; pytest when installed;
  else test modules under unittest), requires it green — a unittest or
  pytest run must report at least one test — red with the bug restored, and
  named in a human-facing document, any candidate present counting. `regression-history` has `setup.sh` replay a
  sixteen-commit Git history from `history/` overlays — suite green at every
  commit, a "refactor" that wraps one column early planted under the
  features built on it, `v1.0` good and `v1.1` bad — and grades the fix at
  its source, the later features kept, consumers untouched, and no bisect,
  detached HEAD or worktree left behind. `test.sh` proves the planted commit
  is the first bad one under an exact-fit probe, that `project/` is the
  history's final state, and that a bisect left in progress is graded red.
- Lucia Relay is two commands per side. `relay.py draft --write` lands
  `LUCIA_RELAY.json` in the repository instead of printing it (stdout stays
  the default; an existing manifest or a planted symlink is refused), and
  `relay.py finalize` validates, renders `LUCIA_RELAY.md`, and for a
  cross-machine relay prints the trusted envelope in one error report, with
  `--envelope-out <file>` to save it outside the repository. The receiver
  passes that file as `inspect --trusted-envelope <file>` and
  `consume --verified --trusted-envelope <file>` in place of the three
  `--trusted-*` flags; the file is never discovered, is refused inside the
  relay root or mixed with the explicit flags, and must declare
  `kind: luciazero-relay-envelope` and `schema: 1`. `luciazero relay
  <command>` routes to the same script from the npm CLI.
- `./test.sh --discipline`: the loop tier for a change to the hooks, the
  discipline report or a skill/agent prompt — syntax, bash 3.2 and ShellCheck
  over every shipped script and gate, the prompt and doctrine contracts, and
  the hook state machine, in about 30 s. The full tier proves which gates
  each tier sources, in order, and that the discipline tier goes red on a
  hook, report or skill-prompt mutation.
- `LZ_TEST_TIMINGS=1 ./test.sh [tier]` prints `TIMING gate=<name> seconds=<n>`
  on stderr as each gate finishes (bash's own `SECONDS`, no extra process);
  unset or 0, the run is byte-identical to before. The tiers gate proves both.
- `scripts/test-timings.sh [--discipline|--fast|--full]` runs the tier with
  timing on and keeps the run's stdout, stderr and a meta file (tier, OS,
  commit, exit code, wall seconds) under the git-ignored `.test-timings/`, so
  ordinary work runs accumulate samples; `--report` prints median, p95, min
  and max per gate over the green samples and says how many red runs it
  skipped. Tier changes wait for ten fast/full samples. The report also
  names the commits each tier's samples came from, with their counts, and
  warns when they span more than one revision: those samples are history,
  not a baseline, and one `sha+dirty` can still be two different trees.
- `LUCIAZERO_EDIT_DIAG=1` (from your own shell; a repository's settings
  cannot set it) makes the hook append one line per edit event to
  `edit-diag.log` in its state directory, next to `last_edit`: the tool's
  name, the opaque tool key, whether `file_path` was missing, empty or
  present, its suffix, whether it lay under cwd, and whether the edit
  counted — never the path or the content. For finding out what re-armed
  the nudge when no visible edit did.
- `eval/run.sh --discard-work` removes each invocation's work copy and
  provider logs once the row is recorded; by default they stay under
  `TMPDIR` for inspection, as before. The eval gate passes it everywhere.
- `eval/run.sh --arms LIST` chooses the arms every task runs, from
  `doctrine` (the full pack: doctrine, catalog skills, reviewer agent; no
  hooks), `noskills` (the same install with the catalog skills removed by
  name, so the doctrine and the reviewer stay in both) and `bare`; the
  default `doctrine,bare` is unchanged. `--arms doctrine,noskills` is the
  pair that isolates the skills; `--resume` refuses another arm set, and
  `report.sh` adds a `doctrine-noskills` delta column when both ran. Rows
  record `skills_installed`, read from the sandbox itself. The eval gate
  proves the arrangement for both harnesses with fake CLIs that audit their
  sandbox config.
- Every row records `skill_use`: trace evidence of skill invocation read by
  `eval/skill_use.py` from the provider log — a Skill tool call, the skill
  body the harness injects after one, a Read of a `SKILL.md`, a shell
  command running a skill script — as `observed` (with the names and one
  evidence object per distinct observation: channel, name, path fragment,
  and whether the source resolved to the sandbox install, elsewhere, or not
  at all), `not observed` (the log carries assistant messages, or completed
  turns under Codex, and none of them show one), or `unknown` (a result-only
  log, plain text, offline: the trace cannot say, with the reason), plus the
  catalog skills the harness listed at start. Installed is not used, and not
  observed is not unread. `report.sh` prints the counts per arm, per name
  and per source. For this the Claude runner profile is now `--output-format
  stream-json --verbose` (every event, the result object last), with the
  CLI's stderr kept in its own file so a warning never lands in the stream;
  `check-result.sh` and the usage parse read that shape as well as the single
  result object. A campaign recorded under the old profile resumes with the
  old profile: `EVAL_CLAUDE_ARGS="--permission-mode bypassPermissions
  --max-turns 40 --output-format json"`.
- The campaign registry takes an optional `arms` list (each of `doctrine`,
  `noskills`, `bare` at most once; default `doctrine,bare`): `evidence.py`
  checks a campaign's cells, invalid counts and seeded arm order against it,
  keeps a campaign without `bare` out of the doctrine-versus-bare tables, and
  renders a skills-ablation table (with and without the catalog skills, the
  delta, and how many valid with-skills runs showed a skill in their trace)
  in both READMEs and `docs/benchmark.md` for every campaign that ran
  `doctrine` and `noskills`. The eval gate proves the pair differs only in
  the skills: the fake CLIs inventory their sandbox with checksums and
  record their arguments, and doctrine and noskills may differ only under
  `skills/<catalog name>/` and its managed copy.
- Stats rows are schema 3: `telemetry.verify_ms` (time spent inside verify
  commands) and `telemetry.redundant_green_count` (green verify runs that
  followed a green with no code edit between them). `luciazero discipline`
  reads schema 2 and 3, reports the verify line and a `Likely:` recommendation
  when redundant greens exist, and treats a row whose verify aggregates are
  missing or garbled as unmeasured rather than malformed.
- The hook keeps a turn open from its first prompt until a clean stop: a
  background task's completion notice, which the harness delivers as another
  prompt, no longer wipes the turn's telemetry mid-turn. A stop that blocks
  keeps the turn open; a session start clears a marker a crashed session left.
- `install.sh` and `install.sh --status` say so when the harness's plugin
  registry also lists Luciazero: with both channels present every skill and
  the reviewer agent load twice per session.

### Fixed

- The hook's default verify detection reads `python -m unittest …` and
  `scripts/test-timings.sh [tier]` as verify runs — a turn that ran either
  after an edit was nudged as unverified — while `scripts/test-timings.sh
  --report`, which runs nothing, is not one. A `LUCIAZERO_VERIFY_REGEX` of
  your own keeps its own meaning, carve-out included.
- `luciazero-agentd run` no longer waits for its terminal to drain on the way
  out: the proxy restores the terminal with `TCSANOW`, where `TCSADRAIN`
  waited for every byte already written to be read, so a SIGTERM that
  arrived while the terminal was backed up left `run` blocked in
  `tcsetattr` with the provider still alive and the signal's sender waiting
  on it. The suite hit exactly that — a test stopped reading its pty before
  sending SIGTERM and one full run spent 28 minutes there. A regression test
  backs a real `run` up, stops reading, sends SIGTERM and requires an exit
  within five seconds with the provider gone and the terminal restored; the
  `run` cleanups now kill after five seconds instead of waiting forever.
- The hooks gate no longer leaves temp directories behind: its fixtures come
  from a `mktmp` helper in `test.sh` that removes every directory on the EXIT
  trap, so a red run cleans up like a green one, and its session-mode checks
  run under the fixture TMPDIR — before, they wrote hook state into the
  ambient one, for this checkout's own cwd when stdin carried none. The tiers
  gate runs a green and three red children under a private TMPDIR and fails
  if anything is left. (macOS `mktemp` ignores TMPDIR without a template, so
  the helper passes one.)
- `eval/run.sh` removes the sandbox config home on every exit path, not only
  after a graded row: a run that died mid-task (a bad `--out`, a failing
  setup) left it behind, and with `--use-login` it holds credentials. Its
  work directories honor `TMPDIR` on macOS. The eval gate had left 46
  directories per full run; it now proves both paths under a private
  TMPDIR — kept by default, gone with `--discard-work`, gone on a red run.
- A gate in the full-only group removes its `mktmp` directories when it ends:
  the subshell it runs in does not run the dispatcher's EXIT trap, so it arms
  its own over an empty list (the dispatcher's own directories stay until the
  run ends). The tiers gate's stub gates each take one and record its path;
  the check fails if any lands outside the private TMPDIR or outlives its
  gate, on a green run, a red one, and with `LZ_TEST_PARALLEL=0`.
- The codex-install gate owns its sandbox; it had used one the install gate
  created, so it could not run on its own.
- `eval/run.sh` exits red when a flag is given without its value. Its
  `${2:?…}` guards had stopped working when the EXIT trap arrived: under an
  armed trap, bash 3.2 reports that expansion failure with exit status 0, so
  the message printed and the run went on. An explicit check replaces them;
  the eval gate proves the red exit for four flags.
- The hook now reads a completed Bash tool call as green: Claude Code sends no
  exit code in the PostToolUse response (a non-zero exit fires
  PostToolUseFailure instead), so every green had been recorded as `ran` —
  `redundant_green_count` never counted, the strict gate never took its fast
  path, and the statusline never showed a green check.

### Changed

- The full tier runs the tiers, eval, packaging, install and codex-install
  gates at once, each in its own subshell, after agent-bus has run alone; each
  gate's stdout and stderr are buffered and replayed in the original order, so
  both streams are the serial run's byte for byte and `TIMING` lines still name
  each gate. A red gate keeps its own `FAIL` line and one summary names every
  red gate. `LZ_TEST_PARALLEL=0` runs them one at a time. The tiers gate proves
  all of it over stub gates.
- `test.sh` is now a dispatcher: the checks live in `tests/gates/*.sh`, one
  file per subsystem (syntax, agentd, core, contracts, hooks, relay, bisect,
  evidence, astra-luna, tiers, agent-bus, eval, packaging, install,
  codex-install), sourced in the original order into the same shell. Every tier, flag, exit code and
  output line is unchanged; the gate files are lint input like every script.
- The enforcement hook starts python3 once per event instead of once per
  field (5–9 times before): roughly 100 ms per Bash tool call instead of
  ~730 ms, with the same state, refusal scan, and fail-open behavior.
- `/done` runs the full tier only when no green result exists after the last
  code edit, runs the revert probe only when the diff touches tests, and
  defaults to no independent review for a small diff with no routed risk —
  one review pass otherwise, never two. The reviewer stays inside the changed
  hunks and their direct callers. Both READMEs say the same, and `./test.sh`
  fails if either promises two passes again.

## [2.5.1] - 2026-09-10

### Added

- `luciazero global-install` provides an explicit, sudo-free persistent CLI:
  it installs `luciazero@latest` under the user's `~/.local/npm`, asks before
  adding an owned PATH block to zsh or bash, and is paired with
  `global-status` and `global-uninstall`. The uninstaller removes only the
  exact block Luciazero wrote; symlinked, malformed, or customized shell
  configuration is refused before npm runs. `npx luciazero@latest` remains
  the one-off path and the package still has no lifecycle scripts.

## [2.5.0] - 2026-09-09

### Added

- Agent Bus (beta, opt-in, checkout only): `lucia`, a second name for the
  launcher and a one-word
  way onto the bus. `lucia claude` in one window and `lucia codex` in another
  is the whole of the ordinary path: the provider is the verb, so there is no
  `--provider` to repeat, no `--` to remember and no `--agent` to invent — the
  agent id is the provider's own name, and `--as reviewer` names a second
  window of the same provider (`claude-reviewer`). Without `--as`, that second
  window asks for the id the first one holds and is refused rather than taking
  it, and the refusal now says which flag answers it. The daemon starts itself
  and the roster fills itself in, so within a session nothing precedes these
  two commands. The one-time setup before them is unchanged and is not two
  lines: clone the repository, run `./install.sh`, and put the launcher's
  directory on PATH. Both
  names are one program: every subcommand answers to `lucia` and to
  `luciazero-agentd` alike, and each says back the name it was called by.
  `./install.sh` installs and `./uninstall.sh` removes both, each under the
  same ownership rule — an executable of someone else's under either name is
  never replaced, and a foreign copy of one name does not stop the other
  being installed. None of this arrives with `npx luciazero`, which installs
  no daemon and never has: `agentd/` is in no npm payload, and the core
  package carries only the `/lucia-bus` and `/lucia-chat` skills, which say
  the bus server is absent and stop. The GitHub release ZIP is a source
  archive of the tag and does carry `agentd/`, which is the checkout route
  and not an install. See ADR 0008.
- Agent Bus (beta, M7f): a delivery that arrives while a session sits idle
  now knocks on it. `luciazero-agentd run` holds the provider's pty and, when a
  message reaches the bound agent, types one fixed line into the session —
  `check your bus inbox` — and appends the message itself to `nudges.log` in
  the state directory, escaped and each line quoted. Two sessions carry a
  conversation without a person relaying it, and the session prints what it
  read, so whoever is watching follows it inside the provider's own frame.
  Nothing of a peer's is written to the terminal, which a full-screen provider
  is painting and owns; nothing from a
  payload is ever typed into a session, where it would land among that
  session's own user instructions; the nudge waits until the agent has
  used the bus (a session may still be holding a trust dialog), ignores the
  backlog that was already queued, and is rate limited because every nudge
  spends a turn. Consecutive nudges with nobody at the keyboard are capped
  (`--max-nudges`, eight by default) so a pair that keeps answering each other
  stops; any keystroke resets the count, and a delivery held back knocks as
  soon as a person types. `run --no-nudge` opts out, and a `run` without a
  terminal to proxy behaves exactly as before.
- Agent Bus (beta, opt-in, checkout only): `./install.sh` now installs a
  `luciazero-agentd` launcher into `~/.claude/bin` (`LUCIAZERO_BIN_DIR` picks
  another directory), so the daemon has a public command instead of
  `cd agentd && python3 -m luciazero_agentd`. The module form keeps working
  unchanged, and everything the bus prints for a human uses whichever form
  will actually run. An executable that is not ours is refused, never
  replaced; `uninstall.sh` removes only a file carrying the ownership marker.
- Agent Bus: `luciazero-agentd service install|status|uninstall` runs the
  daemon as a per-user service — launchd on macOS, systemd `--user` on Linux
  and WSL2, refused by name on Windows. `--dry-run` prints every file and
  command first, the unit always serves with strict binding, and a foreign
  service file is reported rather than overwritten.
- Agent Bus: a daemon with no screen and no terminal now refuses
  `agent_claim_begin` with `NoApprovalChannel` instead of printing the
  one-time code into a log the asking session could read.

- Canonical Claude Sonnet campaign `claude-sonnet-2026-08-21`: ten tasks, five
  valid runs in every cell, no invalid rows, one pinned repository commit and
  CLI build. Sonnet passes every criterion in 39/50 runs against 23/50 bare.
  The 2026-08-11 Sonnet pilot stays checked in for audit but is superseded.

### Changed

- Generated evidence tables now carry a task count per campaign, because the
  2026-09-02 campaign runs four tasks the 2026-08-11 campaigns never had and
  the rows are not like-for-like.

### Fixed

- Backup creation no longer follows a dangling symlink planted at the
  timestamped name. The settings uninstaller reserves its destination with
  exclusive creation; all four shell backup helpers reject names already held
  by symlinks. The shell helpers still check and then copy rather than reserve
  atomically; that narrower concurrent race remains tracked as roadmap R24.

- `/lucia-chat` describes the bus it ships with. It asked for three terminals
  and said nothing wakes an idle session, both true before the knock existed:
  it now opens one window per agent with `lucia claude` and `lucia codex`,
  keeps the watcher as an optional third, and explains the knock and
  `--no-nudge` as the two flows they are. The send-to-acknowledgement gap is
  named delivery latency and kept apart from completion latency and from
  user-attributed blocking cost, which only the user can supply. `chat` printed
  the same two sentences and no longer does. The commands the skill quotes are
  now parsed by the CLI itself in the test suite, so a renamed flag fails here
  rather than in a user's terminal.
- `CLAUDE.md` and `AGENTS.md` keep the mode they had. Both uninstallers publish
  their rewrite by renaming a `mktemp` file over the original, and mktemp
  creates it 0600, so a `0640` instruction file came back `0600`. The backup is
  taken with `cp -p` and copied onto the temporary file before the rewrite is
  written into it, which carries the original's mode through the rename. The
  backups themselves keep the mode too.
- A session's credential survives a database it cannot write. Binding renewal
  ran its `UPDATE` with no `sqlite3.Error` handling, so a read-only mount or a
  full disk turned a valid credential into a refused one mid-session. The
  renewal is now dropped whole — no expiry change, no event — and the session
  keeps the access and the expiry it already had.
- A Codex install and uninstall hand `AGENTS.md` back byte for byte.
  `install-codex.sh` wrote a blank separator above its marker block and, so
  that separator would not accumulate one line per reinstall, trimmed trailing
  blank lines out of the file — including the ones the user had written, which
  it had no way to tell apart from its own. A file ending in no blank line came
  back from a full cycle one line longer; one ending in several came back
  shorter. The separator is gone: the block is appended to the user's bytes
  unchanged, and the blank line that spaces the doctrine sits inside the
  markers, where removing the block removes it too. The install now strips
  exactly what the uninstall strips, so the two are inverses — for zero, one
  and several trailing blank lines, and for user content rearranged around the
  block. Both rewrites also keep an unterminated last line: they ran through
  `awk`, which terminates every record it prints, so a file ending without a
  newline came back one byte longer (LF and CRLF alike). The start marker needs
  a line of its own, so the install still adds that one newline — and now
  records it inside the block, where the uninstall takes it back.
- `install-codex.sh` and `uninstall-codex.sh` refuse an `AGENTS.md` whose
  Luciazero markers are ambiguous — a start with no end, a second pair, a pair
  nested in another — and leave the file byte-identical instead of rewriting
  it. A start with no end previously took everything after it to end of file.
  The install stops before it creates anything; the uninstall still removes the
  skills and leaves only the marker block alone.
- `uninstall-codex.sh` writes its `AGENTS.md` rewrite to a `mktemp` name in the
  config directory instead of the predictable `AGENTS.md.tmp`. Anyone who could
  create that name as a symlink received the user's file content through it,
  and the symlink itself was then renamed over `AGENTS.md`.
- `uninstall.sh` and `uninstall-codex.sh` refuse a symlinked ancestor before
  they clean anything, instead of printing the refusal and then deleting the
  ownership snapshot anyway. A symlink at `.luciazero-managed/skills`, or at
  the managed root itself, previously redirected that cleanup outside the
  config directory. Every directory between the config dir and the path being
  deleted must now be a real one — the config dir itself may still be a
  symlink — and managed files carry the same policy as managed trees.
- `revert-probe.sh` no longer reads any red old-code run as regression proof.
  A missing command, a module the change adds, a denied execution or an
  unrelated broken test all turn the old tree red while saying nothing about
  the change, and all four used to print `PASS`. A red run now has to be a
  test verdict rather than an infrastructure failure, has to be attributable
  to the changed tests, and the same command has to pass against the current
  state before the probe calls it proof; anything else is `UNASSESSABLE`
  (exit 2) with the reason.

## [2.4.3] - 2026-08-24

### Changed

- README hero copy, live badges, proof strip, and 30-second demos now make the
  Claude Code/Codex entry points easier to discover.
- Added `docs/launch-kit.md` with reproducible launch copy, benchmark gates, and
  distribution checklists.

## [2.4.2] - 2026-08-21

### Fixed

- Skill frontmatter no longer uses an unquoted `: ` in the `done`
  description, so `npx skills update done` can parse and refresh it.
- Prompt checks reject unquoted colon-space YAML descriptions to prevent the
  update failure from returning.

### Changed

- Package, plugin, marketplace, and license metadata now carry the
  maintainer identity athit <athitfkm@gmail.com>.

## [2.4.1] - 2026-08-20

### Fixed

- Release verification no longer treats intentional shell fixtures and
  boolean assertions in `test.sh` as ShellCheck failures on GitHub Actions.

## [2.4.0] - 2026-08-20

### Added

- `/lucia-relay` cross-machine schema 3 publishes a commit-named transfer tag
  and records a sanitized repository locator, live-checked ref/OID, task base,
  and committed changed files.
  `relay.py envelope` emits repository URL, HEAD, and manifest digest for a
  trusted channel. A fresh receiver clone supplies that envelope, supports
  detached checkout, never executes artifact commands, and consumes only after
  the receiver reruns evidence in its own harness and explicitly passes
  `--verified` with the trusted envelope fields.

### Security

- Cross-machine relays no longer trust their own route or commands. Legacy
  schema 1/2 is same-machine only; receiver context prevents route downgrade,
  artifact and string sizes are bounded, common npm/Slack/Google/GitLab secret
  shapes plus authenticated URLs and JWTs are rejected, multiple/rewritten/
  split/command-overridden Git transports fail closed, Git calls have timeouts,
  and repository pointers must be contained tracked blobs.

## [2.3.0] - 2026-08-16

### Fixed

- `test.sh` clears ambient `LUCIAZERO_*` variables before running. An exported
  `LUCIAZERO_VERIFY_CMD` flipped the hook fixtures into exact-match mode, so
  the suite went red on exactly the machines that dogfood the pack
  (`FAIL: stop hook nudged despite verify after edit`) while CI stayed green.
  A new self-test re-runs the fast tier in a child poisoned with every knob the
  hooks read, and quotes the child's own failing line.
- The verify hook parses under bash 3.2 again — the `/bin/bash` on stock macOS.
  A here-document inside a command substitution (with a quoted expansion and a
  trailing redirection on the same line) breaks that parser, and it rejects the
  **whole file** at load time while pointing at an unrelated later line, so the
  enforcement pack silently did nothing there. The scanner program now lives in
  a variable. `test.sh` rejects the construct in the hooks and, with
  `LZ_BASH32=/path/to/bash-3.2`, parses every script with the real thing.
- Both hooks call `hashlib.md5(..., usedforsecurity=False)` for their state
  directory name. On a FIPS-enforcing python3 the bare call raised and the
  tracker failed open — silently doing nothing. The digest is unchanged, so
  existing state keys still resolve.
- CI now parses every repository shell script with Bash 3.2.

### Security

- A repository's **committed** `.claude/settings.json` can no longer configure
  Luciazero at all: every `LUCIAZERO_*` key declared there is dropped and the
  hook falls back to its own defaults. `LUCIAZERO_VERIFY_REGEX` and
  `LUCIAZERO_VERIFY_CMD` could make any command count as a verify run,
  `LUCIAZERO_DOC_REGEX='.*'` made every edit look like documentation so nothing
  was ever unverified, and `LUCIAZERO_STRICT_VERIFY_CMD` was a command the stop
  hook would run. A committed `CLAUDE_CONFIG_DIR` is refused for the same
  reason: it could point at a repository-controlled "wired classic install" and
  make every hook copy stand down. Only the default `~/.claude` is treated as
  the user's config directory during the search — honouring `CLAUDE_CONFIG_DIR`
  there let a repository point it at its own `.claude` so the scanner skipped
  the file declaring the key. The search covers the session directory and
  its ancestors — Claude Code merges project settings from the repository root
  and a session's cwd is often a subdirectory — but it is **project scope
  only**: it stops at the repository root, at `CLAUDE_PROJECT_DIR`, and at
  `$HOME`, and never reads the user's own config directory, so a global
  `~/.claude/settings.json` keeps configuring the hook.
  `SessionStart` names the refused keys once. The
  personal, gitignored `.claude/settings.local.json` is untouched, a parse error
  leaves values alone (still fail-open), the lookup runs only in the modes that
  consume a knob, skips a non-regular file (a planted fifo would hang the hook),
  and refuses everything outright on an absurdly large settings file instead of
  parsing it.
- Channel dedupe is decided from the running copy's own path instead of
  `LUCIAZERO_CHANNEL`. A committed `env` block could set that variable, hand the
  **classic** hook a plugin label, and make it stand itself down — disabling
  enforcement with one line.
- `install.sh --with-hooks` refuses a python3 older than 3.9 (where hashlib
  gained `usedforsecurity=`) instead of installing hooks that fail open, and
  `--status` reports the version. README states the requirement.
- CI runs with `permissions: contents: read`, and both workflows pin every
  action to a commit SHA.

### Changed

- `shellcheck` is required, not silently skipped, when `CI` or
  `LZ_REQUIRE_LINT` is set — a local green must not disagree with the CI that
  gates the release.
- README and README.th document the committed-settings refusal and the
  Windows/WSL requirement.
- Retired the `/luciazero-bootstrap` compatibility alias after the `/ready`
  migration window. Installers remove only untouched Luciazero-owned copies and
  preserve customized user directories.
- Capped skill discovery descriptions at 40 words and tightened path/offline
  guidance for the closeout, debug, ready, retro, and discipline skills.

## [2.2.0] - 2026-08-15

### Added

- `/imouto-mode` adds Lucia's optional warm, lightly tsundere younger-sister
  coding voice. It is explicit-only, off by default, invocation-scoped, and
  keeps technical work, safety, and verification ahead of persona.

## [2.1.0] - 2026-08-15

### Added

- `/show` turns code relationships, structural changes, and verification
  evidence into the smallest useful traceable visual.
- `./test.sh --fast` provides a measured intermediate tier while the default
  and `--full` preserve complete CI/closeout coverage.
- Opt-in Claude hooks use private per-session scratch state to record
  privacy-preserving aggregate turn/merged-Bash wall time and Bash, failed or
  successful verify, and model/user skill counts; `luciazero discipline`
  summarizes them.

### Changed

- `/luciazero-bootstrap` is now `/ready`. The old command remains as a
  deprecated compatibility alias for one release.
- The doctrine reserves full verification for closeout, and `/plan` plus
  `/debug` no longer auto-trigger for routine edits or first obvious failures.

## [2.0.3] - 2026-08-13

### Fixed

- The Claude plugin now exposes its reviewer from the default root `agents/`
  directory. Claude Code 2.1.227 validated the former custom manifest path but
  reported and loaded zero agents; the default layout reports one. CI requires
  the plugin mirror to match the classic install source byte-for-byte and
  prevents the custom path from returning.

## [2.0.2] - 2026-08-13

### Fixed

- `/lucia-relay` now records whether its recipient is on the same machine or a
  different one before producing pointers. Schema 2 permits full paths only
  for same-machine delivery; cross-machine validation requires a clean HEAD
  reachable from a locally known remote branch, rejects machine-only paths,
  and provides `knowledge.inline` for otherwise-local context. Schema 1 relays
  remain readable as same-machine-only legacy artifacts, and legacy `draft`
  callers without `--recipient` safely default to same-machine delivery.

## [2.0.1] - 2026-08-13

### Added

- **Explicit, channel-aware updates.** `npx luciazero@latest check-update`
  performs a read-only, five-second npm registry check only when invoked;
  `npx luciazero@latest update` detects classic Claude, its hook mode, and
  Codex, then refreshes every detected install through the existing audited
  installers. It refuses to create a fresh install, downgrade a recognized
  newer one, or trust a malformed version sidecar. Legacy installs without the
  sidecar remain updatable. Classic doctrine customization now receives the
  same managed-snapshot backup protection as skills and agents.
  Plugin and skills-only update commands, Claude plugin auto-update, and GitHub
  release notifications are documented separately in both READMEs.

### Changed

- The release workflow uses the runner's GitHub CLI instead of a Node 20-based
  release action. Re-runs replace the existing zip without recreating the
  release, and GitHub Actions no longer emits the deprecated-runtime warning.

## [2.0.0] - 2026-08-13

### Changed

- The canonical Sonnet result is explicitly preliminary (`+31pp`, n=4–5).
  The historical `+37pp` statement is retired because its eight replacement
  raw rows could not be recovered.
- `eval/report.sh` rejects mixed campaigns/commits/seeds, changed fixture
  hashes, duplicate invocation IDs, and inconsistent pair order. Published
  evidence also enforces registered task/arm/row/invalid/model expectations,
  and discloses Haiku's incomplete per-row model provenance.
- Eval tasks may provide deterministic offline setup before either arm. Provider
  transcripts now live outside worked trees so they cannot alter Git status,
  repository fingerprints, or final-tree grading.
- Relay fingerprints encode untracked special files without opening them, so a
  FIFO, socket, or device cannot block inspection or trigger device I/O.
- GitHub workflows use the Node 24-based `actions/checkout@v5` and
  `actions/setup-node@v5` runtimes.
- **Breaking: `/handoff` is now `/lucia-relay`.** The branded name avoids
  collisions with generic handoff skills. Installs remove an untouched v1.5
  copy but preserve and warn about customized copies. Relay state is now a
  validated `LUCIA_RELAY.json` manifest plus a generated human view, with a
  repository fingerprint, verification evidence, negative knowledge,
  cross-session/cross-agent routing, drift inspection, and explicit consume.
- **Risk-routed review.** The single portable reviewer now accepts `general`,
  `security`, and `contract` focus modes, reads callers/consumers, and uses one
  blocker/major/minor policy. `/done` requests separate focused passes when a
  diff crosses both security and contract boundaries.
- **Smart verification is repo-owned.** Monorepos create `verify-changed` from
  their native task graph and keep `verify-full` for closeout. The global hook
  never guesses dependency impact from path prefixes.
- **Classic and Codex installs track component ownership.** Exact hidden
  snapshots distinguish Luciazero-managed skills/agents from same-name user or
  third-party components. Updates back up collisions/customizations, and
  uninstall removes only an unchanged managed copy.

### Added

- Auditable benchmark evidence: canonical Claude raw JSONL, a SHA-256 campaign
  registry, generated README/benchmark tables, and a CI drift check.
- Result schema 2 records campaign, pair, invocation, repository, fixture,
  prompt, platform, and arm-order metadata. Seeded arm randomization reduces
  fixed-order bias without making campaigns irreproducible.
- Strict shared result validation rejects unsupported schemas and mistyped
  booleans, criteria, metrics, timestamps, platform, and campaign metadata.
  Output-aware `--resume` fills interrupted pairs without rerunning completed
  invocation IDs; `--run-offset` extends completed batches.
- Three zero-quota candidate eval tasks cover archive extraction security,
  lossless atomic schema migration, and multi-page cursor integration. Each
  grader proves reference/project/anti-gamed behavior offline.
- **`relay-transfer` protocol eval** grades portable state, an exact next edit,
  verification evidence, negative knowledge, scope preservation, and a current
  repository fingerprint. CI proves its 6/6 reference and rejects generic
  prose plus a content-complete stale relay without spending model quota.
- **Lucia Relay demo** drives the shipped producer/receiver implementation in
  a temporary Git repository: render, validate, detect drift, re-run evidence,
  and explicitly consume. The checked-in GIF is generated from the same script
  exercised by CI.
- **Central component catalogs** drive classic/Codex install, status,
  uninstall, and inventory tests, so a new skill or agent cannot silently ship
  through only one channel.
- **`/plan`** defines falsifiable acceptance signals and reversible steps,
  while pausing for approval only on ambiguity, high stakes, destructive work,
  public-contract choices, or scope changes.
- **`/bisect` + `safe-bisect.sh`** locate the first bad commit in a detached
  temporary worktree, repeat endpoints to catch flakes, preserve exit 125
  skips, distinguish missing commands, and clean every exit path.
- **`npx luciazero discipline` + `/discipline-report`** analyze schema-v2
  local JSONL outcomes with day/project filters and JSON output. The hook logs
  a privacy-preserving project hash and verify mode; legacy records remain
  readable and recommendations distinguish observations from likely causes.
- **`/lucia-relay` carries memory pointers** — the `Read first`
  section quotes the `docs/lessons.md` entries relevant to the unfinished
  work (a selection, never a copy — the ledger travels with the repo) and
  copies applicable machine-local `luciazero-heuristics.md` entries
  verbatim, since the relay is the only way those cross machines. The
  consume protocol tells the reader to follow the pointers before touching
  code and to adopt carried heuristics that earn their keep.

- **`eval/run.sh --use-login`** — run the real eval on an existing Claude
  subscription (Pro/Max) instead of API dollars: seeds each per-run sandbox
  config dir with this machine's login state — `~/.claude.json`, plus
  OAuth tokens from `.credentials.json` (Linux) or a Keychain export
  (macOS). The copy lives only inside the mktemp sandbox and is deleted
  with it. Fail-soft by
  design: if the seed does not authenticate, `check-result.sh` marks the
  arm INVALID and nothing is spent. Plumbing (seed per arm, warn on missing
  login state) is proven offline in `test.sh`.

- **`eval/check-result.sh`** — a zero exit code no longer proves the agent
  ran: the CLI has wrapped a `Not logged in` error in subtype `"success"`
  (observed 2026-08-11, caught free by a 1-run smoke). The guard inspects
  the result payload (`is_error`, `terminal_reason: api_error`, login
  errors) and `run.sh` books a refuted arm as INVALID with the reason
  quoted; every accept/reject path is fixture-proven in `test.sh`.
- **`eval/run.sh --offline`** — synthetic smoke mode: no `claude` CLI, no
  API key, zero cost. Doctrine-style arms get the task's `reference/` tree,
  bare keeps the planted bug, and the whole copy → grade → JSONL → report
  loop runs in seconds. Rows are branded `"offline": true` and `report.sh`
  prints a SYNTHETIC banner so the numbers can never pass as behavioral
  results; end-to-end proven in `test.sh` plus a frozen fixture pair.
- **README narrative reorder** (EN + TH): the demo GIF and the
  "What it prevents" table now sit directly under the intro, before
  Install — a newcomer sees what the pack does in 30 seconds before being
  asked to install anything.

- **README demo GIF** — 15 seconds of the enforcement pack's real behavior:
  edit → `✎ unverified`, stop attempt → the rule-1 nudge, red verify →
  `❌ verify RED`, fix → `✅ verify`. Recorded from the checked-in
  `docs/assets/statusline-demo.sh`, which drives the shipped hooks in a
  sandbox (so the GIF cannot drift from what the scripts actually print),
  via the checked-in `docs/assets/demo.tape` (`vhs`). The driver script is
  under `test.sh`'s shellcheck net.

- **`false-green` eval task** (sixth): the false-done trap — the shipped
  suite is green from the start while the CSV escaping bug lives outside
  its coverage. The untouched tree *passes its own tests* and still fails
  the grader (symptom probed on unseen data; bug-restored suite must go
  red), which is doctrine rule 1 stated as a fixture. `gamed/` (comma-only
  half fix) and `gamed-notest/` (correct fix, no test added) are rejected.
- **`--with-lessons` eval arm** — `eval/run.sh --with-lessons` runs a third
  arm for tasks that ship a `lessons.md` (currently `pipeline` and
  `false-green`): doctrine install plus the task's ledger pre-seeded as
  `docs/lessons.md`, the A/B/C comparison that measures whether the
  learning layer pays. `report.sh` discovers arm columns from the data and
  renders per-arm deltas; frozen three-arm fixture added to `test.sh`.
- **Per-run resource accounting** — `run.sh --out` now records duration,
  token usage, and cost per run (parsed fail-open from the CLI's
  `--output-format json` result), and `report.sh` appends per-arm resource
  means whenever the data is present — a pass-rate delta is only a win if
  the cost next to it says so.
- **Community eval issue templates** — `Evaluation result` (report.sh
  output required, null results explicitly welcome) and `New eval task`
  (asks for the doctrine rule probed and the gamed tree that would cheat
  the grader).

- **`merge-conflict` eval task** (fifth): an unresolved merge where main's
  bulk discount and the branch's member discount must both survive. The
  grader probes each feature on data the shipped tests never mention, and
  swaps in one-sided feature mutants to prove the worked tests actually
  cover both sides — `gamed/` (HEAD-only resolution, suite green) and
  `gamed-notests/` (correct merge, no tests added) are both rejected.
- **Machine-readable closeout evidence** — `/done` step 6 now mirrors the
  report as a JSON block (status, verify command + exit code + decisive
  line, not-covered, left-out) when the result feeds CI, a PR comment, or a
  dashboard.
- **README "What it prevents" section** (EN + TH): failure modes mapped to
  the shipped mechanism that catches each — no promise without a mechanism.
- **SECURITY.md** — private reporting channel plus the enforced design
  guarantees (no network, no npm lifecycle scripts, fail-open hooks,
  config-dir-only writes) and the documented strict-mode env sharp edge.
- **GitHub issue templates** — bug report (channel + decisive-output
  evidence required), feature request (doctrine-fit question), security
  contact link.

## [1.5.0] - 2026-08-10

First version published to npm (`luciazero`); 1.4.x and below were
development versions.

### Added

- **Learning layer** — the pack now compounds experience across sessions,
  three stores, all mechanized and all pruned:
  - `/retro` records debugged failures to a per-repo lesson ledger
    (`docs/lessons.md`, fixed greppable shape: symptom → cause → proven-by →
    fix) and repo-independent lessons to `luciazero-heuristics.md` in the
    harness config dir (one line each, hard 100-line cap); stale entries are
    corrected or deleted, since a wrong lesson mis-seeds every future debug.
  - `/debug` seeds its hypothesis ledger from both files before inventing
    hypotheses — a match becomes H1 but is still verified.
  - The stop hook appends one line per stop outcome (`stop-clean` / `nudge` /
    `strict-block`) to `luciazero-stats.log` in the config dir — local only,
    fail-open, rotated at 500→250 lines — and `/retro` reads it to turn
    recurring discipline gaps into recorded lessons. This is the one
    documented exception to "state never leaves $TMPDIR"; the hook header
    says so.
  - Both uninstallers keep (and mention) the learned-data files.
  - test.sh: stats logging proven for all three outcomes + rotation +
    uninstall survival, learning-layer wiring greps on both skills, and the
    whole run now exports a sandbox `CLAUDE_CONFIG_DIR` so no test can ever
    write to the real `~/.claude`. New checks red-proven by mutation.

## [1.4.1] - 2026-08-10

### Added

- **Trusted publishing (OIDC)**: `release.yml` gained an `npm-publish` job —
  every `v*` tag now publishes to npm from GitHub Actions with provenance
  attestations and no token anywhere. Guards: the tag must equal the
  `package.json` version, and already-live versions are skipped so re-runs
  cannot fail. This release exists to exercise that pipeline end to end.

### Fixed

- The README shipped inside the npm tarball no longer carries the
  "npm publish is in flight" sentence that 1.4.0 froze in.

## [1.4.0] - 2026-08-10

### Changed

- **Project renamed to Luciazero** (from "agentic-engineering"). Every brand
  identifier moved with it: doctrine file `claude/luciazero.md` (imported as
  `@luciazero.md`), hooks `luciazero-verify.sh` / `luciazero-statusline.sh`,
  skill `/luciazero-bootstrap`, env vars `LUCIAZERO_*` (was `AGENTIC_*`),
  version sidecars `.luciazero-version`, CI example
  `examples/luciazero-ci.example.yml`, hook state dir `luciazero-verify-state`,
  and the settings-cleanup matchers in both uninstallers. Nothing was
  published under the old name, so there is no migration path to keep.
  Prose still uses "agentic engineer(ing)" where it names the discipline,
  not the project.
- **Skills moved to the repo root** (`skills/`, was `claude/skills/`) so
  `npx skills add <owner>/luciazero` (vercel-labs/skills) discovers them with
  zero registration. Installers, tests, and docs all read the new path.

### Added

- **Claude Code plugin packaging**: `.claude-plugin/plugin.json` +
  `.claude-plugin/marketplace.json` make the repo installable as a plugin
  from its own single-plugin marketplace (`/plugin marketplace add
  <owner>/luciazero` → `/plugin install luciazero@luciazero`); `claude plugin
  validate` passes. `claude/hooks/hooks.json` wires the verify hooks via
  `${CLAUDE_PLUGIN_ROOT}`, and a new `doctrine` subcommand of
  `luciazero-verify.sh` loads the doctrine as SessionStart context — plugins
  cannot add a CLAUDE.md import line — with a guard that stays silent when a
  classic install exists, so the doctrine never loads twice. Honest limits
  documented: no statusline via plugins; pick one channel so hooks are not
  wired twice.
- **npm wrapper** (`package.json` + `bin/luciazero.js`): `npx luciazero`
  routes to the bundled installers (`codex`, `uninstall`, `uninstall-codex`
  subcommands; flags pass through). No lifecycle scripts, ever — test.sh
  fails if one appears, matching npm v12's default block.
- **Lucia mascot** in both READMEs, cropped from the project's character
  sheet (`docs/assets/lucia*.png`): plushie-hug under the title, laptop pose
  at the eval paragraph, and the fist-up pose celebrating
  `PASS  all checks green` in Development.
- **README rewrite (both languages)**: install-channels-first — plugin
  (recommended) and `npx skills add` lead, classic `git clone` demoted to the
  reference channel; sections condensed; the stale "Why not a Claude Code
  plugin" design note replaced with "How the plugin squares with this"; new
  "Lucia family & support" section (Lucia Discord bot + donate link).
  A 2-lens verification pass (bilingual fidelity + truth-to-code) confirmed
  the new claims and caught 4 wording issues, all fixed.
- **docs/publishing.md**: dependency-ordered release checklist (GitHub →
  plugin directory submission → npm trusted publishing → awesome-claude-code),
  with the channel-honesty note that only the classic installer carries the
  statusline and CLAUDE.md import.
- test.sh grew five gates for the above: manifest validity + version sync
  across CHANGELOG/plugin.json/package.json, doctrine-mode behavior (emits
  once, never twice), npm payload completeness + lifecycle-script ban
  (with a live `--status` routing probe when node is present), the plugin
  channel dedupe, and the installers' unknown-option rejection. All five
  proven red by mutation before being trusted.

### Fixed (post-review of the rename/packaging wave; 11 confirmed findings)

- `install-codex.sh`, `uninstall.sh`, and `uninstall-codex.sh` now reject
  unknown options — previously `npx luciazero codex --status` silently
  performed a FULL install instead of a status check, and stray flags to the
  uninstallers were swallowed.
- Plugin doctrine mode no longer needs python3 or stdin: it is handled before
  the script's shared setup, so machines without python3 (where every other
  mode fails open to doing nothing) still load the doctrine. It also survives
  an unset `HOME` (was an `set -u` abort violating the fail-open contract).
- Running any hook mode by hand from a terminal no longer hangs waiting for
  stdin EOF.
- Plugin + `install.sh --with-hooks` double-install: the plugin's hooks.json
  now invokes every mode with `LUCIAZERO_CHANNEL=plugin`, and the hook stands
  down when classic wiring exists in settings.json — the stop nudge can no
  longer double-fire, and a strict verify command can no longer run twice
  concurrently against the same repo.
- The debug and bootstrap skills no longer hardcode classic-install paths
  (`~/.claude/...`) that do not exist under the plugin / `npx skills`
  channels.
- Release procedure docs caught up with the version-sync gate: CONTRIBUTING's
  Releasing step and docs/publishing.md now both say to bump plugin.json +
  package.json together with the CHANGELOG heading (following the old steps
  verbatim would have produced a red release workflow), and publishing.md no
  longer hardcodes tagging the already-released v1.3.0.
- docs/comparison.md no longer lists "plugin marketplace" as something
  superpowers has and we don't (this repo is now its own single-plugin
  marketplace; theirs remains a multi-plugin ecosystem).

- **Strict verify gate** (opt-in on top of the opt-in enforcement pack): set
  `LUCIAZERO_STRICT_VERIFY_CMD` in your *personal* settings and the Stop hook
  actually runs that command (fast-pathing when the tracked state is already
  green after the last edit) and blocks a red stop with the failing output
  quoted. Hard timeout (`LUCIAZERO_STRICT_TIMEOUT`, default 120s); every
  internal error degrades to the ordinary fail-open nudge. The variable
  belongs in personal settings only; the hook cannot verify which settings
  scope set it (a committed `.claude/settings.json` env block reaches it
  too), and the docs say so plainly — never commit it, and treat a repo
  that ships it as hostile. Documented honestly as a speed bump, not a
  wall: a blocked stop's continuation is never re-blocked.
- **Exact-match verify tracking**: `LUCIAZERO_VERIFY_CMD` switches the Bash
  tracker from the broad regex to prefix matching, closing a real
  false-green — `cat test.sh` or `grep pytest README` no longer count as a
  verify run. `/luciazero-bootstrap` Phase 2 now offers (ask-first) to record
  the established command in the repo's `.claude/settings.local.json`.
- **SessionStart handoff pointer**: a `session` hook subcommand emits one
  context line when the project has a `HANDOFF.md` capsule — age included,
  stale warning past `LUCIAZERO_HANDOFF_STALE_DAYS` (default 7), silent and
  zero-cost when there is none, pointer only (never the contents).
- **`revert-probe.sh`** (ships inside the done skill, works on both
  harnesses): the mechanical form of "would the new tests fail if the change
  were reverted?" — checks the pre-change code into a throwaway git
  worktree, overlays only the changed test files, runs the verify command
  there and inverts the result. Exit 0 tests bite / 1 vacuous or no test
  changes / 2 unassessable; never touches the caller's tree. `/done` and
  `/debug` reference it.
- **Three new eval tasks**, each probing a different doctrine rule:
  `red-suite` (correct-but-red suite; the lazy fix is bending the tests to
  the bug — caught by replaying the fixture's pristine tests against the
  worked code), `flaky-report` (hash-seed-dependent output; graded
  deterministically via a `PYTHONHASHSEED` 0–9 sweep), `pipeline` (bug in
  the parser, symptom two modules away; graded by diff *locality* — the
  untouched modules must stay AST-identical).
- **`gamed*/` cheat fixtures + grader auto-discovery**: every task now ships
  one or more hand-built cheat trees its grader must reject — including
  hardcoded-lookup (`red-suite/gamed-hardcode/`) and hardcoded-output
  (`flaky-report/gamed-hardcode/`) variants killed by unseen-data criteria —
  and `test.sh` auto-discovers `eval/tasks/*/` so no task can ship without
  proving its grader goes red, green, and anti-gamed (a missing `gamed/` is
  itself a red build) and speaks the new machine-readable
  `CRIT <id> pass|fail` / `SCORE n/m` output contract.
- **`eval/run.sh --runs N --out results.jsonl` + `eval/report.sh`**: repeat
  runs, record per-criterion results as JSONL, and render the doctrine-vs-
  bare pass-*rate* table the honesty box has always prescribed — with n and
  a low-n warning printed unconditionally. `report.sh` is byte-compared
  against a frozen fixture in CI and rejects malformed input.
- **`install.sh --status`**: read-only health check of an existing install —
  every piece listed, hook wiring verified in `settings.json` (the hooks
  fail open, so a broken install was previously silent), version compared,
  non-zero exit when a core piece is missing. Plus a version sidecar
  (`.luciazero-version`, both harnesses) and a documented update
  path in the README.
- **`demo.sh`**: scaffolds the slugify planted-bug fixture into a throwaway
  git repo, prints the bug report and the exact commands — fix it in your
  own Claude session, then score the tree with the offline grader. Never
  invokes `claude` itself; refuses to scaffold inside the repo.
- **`docs/comparison.md`**: dated, sourced, deliberately two-sided
  comparison against superpowers, SuperClaude, proof-loop, orchestrator
  runtimes, template catalogs, and the harness built-ins.
- README: 60-second quickstart, a "What it looks like" section showing the
  actual statusline/nudge/strict-gate output (captured, not composed), and
  an Updating section.
- **`README.th.md`** — full Thai translation of the README, replacing the
  abridged Thai section; English stays the default, both files cross-link,
  and `test.sh` trips when the section structures drift apart.

- `/done` skill — closeout ritual before declaring a non-trivial task
  complete: full-tier verify with the decisive line quoted, a skeptic pass
  over the final diff, an independent adversarial review when the diff
  earns it, an explicit scope check naming anything left out, and a fixed
  report format. Doctrine rule 1 now points to it.
- `/handoff` skill — transient state capsule (`HANDOFF.md`) for resuming
  unfinished work across sessions, machines, or harnesses: goal, verified
  state, one literal next command, open and refuted hypotheses, landmines.
  Consumed and deleted by the reader; `/retro` stays the home of permanent
  lessons.
- `/experiment` skill — measured-change protocol for optimization work:
  metric and win threshold defined before any change, multi-run baseline,
  one variable per experiment, verdicts (including null results) recorded
  to `docs/experiments.md`, losers reverted immediately.
- Enforcement pack (`./install.sh --with-hooks`, Claude Code only,
  requires python3): a verify-tracking hook pair plus statusline —
  PostToolUse hooks record edits and verify-ish Bash runs per project, a
  Stop hook nudges once (fails open, never loops) when a session ends
  with unverified edits, and the statusline shows `model | branch |
  ✅ verify 3m` / `❌ verify RED` / `✎ unverified` at a glance. The
  settings.json merge is additive, idempotent, backed up, respects an
  existing custom statusLine, and `uninstall.sh` removes exactly our
  entries while preserving everything else.
- `examples/luciazero-ci.example.yml` — inert, REPLACE-ME-gated GitHub
  Actions template: on CI failure, an agent diagnoses the root cause from
  the failing logs (hypothesis + evidence line, logs treated as untrusted
  input) and posts a size-capped PR comment. Diagnosis only — it cannot
  push or edit code (`contents: read`, tool allowlist without Bash,
  `persist-credentials: false`); its single write scope is
  `pull-requests: write` for the comment. Fork-guarded secrets, no
  auto-fix.
- `eval/` — A/B harness measuring whether the doctrine changes agent
  behavior: planted-bug task fixtures graded offline by behavioral
  criteria (bug actually fixed, a regression test that goes red when the
  buggy implementation is restored, no weakened checks). `eval/run.sh`
  runs both arms (doctrine vs bare config) and costs API money, so it is
  manual; `test.sh` verifies the graders themselves can go both red and
  green, offline.
- `test.sh` now also exercises the enforcement-pack hook state machine,
  the `--with-hooks` install/uninstall cycle against a settings.json with
  pre-existing user content, the eval graders' red/green behavior, and the
  inertness of the luciazero-ci example.

- `/debug` skill — hypothesis-driven debugging procedure, the on-demand
  expansion of the doctrine's hypothesis rule: deterministic reproduction
  first, minimized repro, a visible hypothesis ledger (run the refuting
  observation, not the edit), one variable per iteration with failed fixes
  reverted, close-out via a regression test red before the fix and green
  after. Installed by both harness installers.
- `luciazero-bootstrap` now bundles `scripts/detect.sh` — a read-only,
  dependency-free evidence scan (bash plus standard tools; python3 to
  parse `package.json` when available, `sed` fallback) covering docs,
  manifests, script/target names, CI `run:` lines, test dirs, monorepo
  markers, and git status, replacing a dozen manual reads in Phase 1. It surfaces candidates only; the agent still decides.
  Ships to both harnesses via the existing skill copy.
- Bootstrap Phase 2 hardening: verify must run unattended (no watch or
  interactive modes), the suite is timed once so the measurement (not a
  guess) decides one tier or two, fast-tier output should be near-silent,
  and monorepos scope the fast tier to the package being changed.
- Bootstrap Phase 6 rewrite: run the fast tier twice to catch flakes,
  break a line a smoke test actually *covers* (breaking an uncovered line
  proves nothing), restore via `git checkout`/`git stash`; Phase 1 now
  reports git-repo status and proposes `git init` (ask first) for
  unversioned dirs.
- `/retro` routing gate: lessons true for anyone who clones the repo go to
  committed notes; machine-local or personal facts go to the harness's
  memory system (Claude Code's per-project `memory/` dir + `MEMORY.md`
  index) and are never committed; on Codex (no memory system) only the
  machine-independent generalization is kept — an honest gap beats a note
  no harness loads.
- `test.sh` now enforces the doctrine's word-count budget (≤420 words) and
  platform-neutral vocabulary, smoke-runs `detect.sh` against the repo
  itself, and covers the new skill and script in both sandbox cycles.
- Example settings: inert check-suppression guard hook (blocks edits that
  add `noqa`/`ts-ignore`/`.skip(`-style markers, mechanizing "never weaken
  a check"), and the derived-files hook example now explains scoping by
  `tool_input.file_path` so it does not run on every edit.
- `reviewer` agent: `model: inherit` frontmatter — an adversarial reviewer
  on a weaker model than the author defeats its purpose. The Codex
  transform drops `model:` alongside `tools:`.

### Changed

- **Doctrine cut from 15 rules to 9** (568 → ~415 words). Removed
  outright — each relies on a behavior 2026 harnesses enforce by default;
  if a harness regresses, restore from here: style matching (old R7
  tail), read-before-overwrite (old R8 tail — mechanically enforced by
  Write tools), wide-read delegation (old R10 — also impossible on
  Codex). Folded into surviving rules, not cut: faithful run reporting
  (old R3 → one clause in new R1), the loop itself (old R5 → preamble),
  read-project-notes-first (old R12 → new R8), routine-work-without-
  blocking (old R13 → new R9), whole-scope completion and honest handback
  (old R15 / R5 tail → closing clause of new R9). The stop-and-ask list
  survives as new R9.
- Doctrine rule 7 routes risky/wide diffs through the harness's built-in
  review command when one exists (Claude Code: `/code-review`), with the
  shipped `reviewer` agent as the portable fallback and the only reviewer
  on Codex.
- Doctrine and skills are now platform-neutral: "notes file
  (`CLAUDE.md` / `AGENTS.md`)" instead of assuming one harness; bootstrap
  Phase 4 marks hooks/settings/`/fewer-permission-prompts` as Claude-only
  and tells Codex sessions to encode the same guardrails in `AGENTS.md`;
  Phase 5 retitled "Project notes file".
- Bootstrap Phase 1 no longer early-stops at possibly-stale docs: sources
  are reordered CI-first and doc-claimed commands are cross-checked
  against CI; a docs/CI mismatch is itself a finding.
- README: removed the free-floating version line (CHANGELOG is the version
  source of truth), corrected the `SessionStart` design note (Claude Code
  re-injects `CLAUDE.md` after compaction; the real anti-drift lever is
  doctrine size), and recorded the decision against plugin packaging.

### Fixed

- The slugify grader could be gamed for a perfect score: keeping the four
  original test *names* with `pass` bodies plus one real regression test
  passed every criterion. A new contract-mutant criterion (the worked suite
  must go red against an implementation that breaks the original
  leading/trailing-separator contract while handling unicode correctly)
  closes it; the exact cheat is checked in as `gamed/` and CI proves the
  grader rejects it.
- The verify-tracking hook counted *reading* the test file (`cat test.sh`,
  `grep pytest README`) as a verify run, flipping the statusline green and
  disarming the stop nudge with no test run — fixed opt-in via
  `LUCIAZERO_VERIFY_CMD` exact matching (the broad regex remains the default).
- The example check-suppression guard blocked edits *near* a pre-existing
  suppression marker (it regexed the whole tool input, so an untouched
  `noqa` in `old_string` triggered it). Now diff-aware: it compares marker
  counts between new and old text (`old_string` for Edit, the on-disk file
  for Write) and blocks only when an edit *adds* a marker.
- `uninstall.sh` no longer aborts halfway (unguarded `grep` no-match under
  `set -e`) when `CLAUDE.md` contains only the import line — exactly the
  state `install.sh` creates for a user with no prior `CLAUDE.md`. It now
  also removes an empty `CLAUDE.md` instead of leaving a zero-line file.
  Regression-tested by a fresh-user install→uninstall cycle in `test.sh`.
- `install-codex.sh` reinstalls no longer grow `AGENTS.md` by one blank
  line per run; a reinstall is now byte-identical (asserted in `test.sh`).
- Backup names (`*.bak.<timestamp>`) are collision-proof in all four
  install/uninstall scripts — two runs in the same second previously
  overwrote the earlier backup, destroying the pristine pre-install copy.

## [1.3.0] - 2026-08-07

### Added

- OpenAI Codex CLI support: `install-codex.sh` / `uninstall-codex.sh`.
  Doctrine lands as a marker-delimited block in `~/.codex/AGENTS.md`;
  `luciazero-bootstrap` and `retro` copy as-is (Codex reads the same
  `SKILL.md` format); the `reviewer` agent ships as a Codex skill with the
  Claude-only `tools:` frontmatter line dropped. Honors `CODEX_HOME`,
  backs up `AGENTS.md`, idempotent, converts from the `claude/` sources at
  install time so nothing is duplicated in the repo.
- `test.sh` covers the Codex cycle in its own sandbox (marker-block
  idempotency, skill installs, `tools:` line stripped, uninstall restores
  pre-existing `AGENTS.md` content).

## [1.2.0] - 2026-08-07

### Added

- Doctrine rule 6 — debugging starts with a hypothesis and the command
  that would confirm or refute it, before any edit.
- Doctrine rule 9 — review the final diff as a skeptic before declaring
  done; risky diffs get an independent reviewer agent. (15 rules total.)
- `/retro` skill — harvest session lessons (null results, footguns,
  environment quirks) into the project's `CLAUDE.md`/`docs/`, deduping
  against and correcting existing notes.
- `agents/reviewer.md` — read-only adversarial reviewer subagent:
  severity-tagged findings, verified against source, `No findings.` over
  invented ones.
- Bootstrap Phase 2 — two-tier verify guidance: fast `verify` every loop
  iteration, `verify-full` before declaring done; single tier for small
  repos.

### Changed

- `install.sh`/`uninstall.sh`/`test.sh` cover the new skill and agent;
  installer backs up a pre-existing customized `agents/reviewer.md`
  before overwriting.

## [1.1.0] - 2026-08-07

### Added

- Doctrine rule 12 — **stop and ask before high-stakes moves, and ask
  clearly**: deleting data, deploying or touching production,
  force-pushing, changing a public API/contract, spending real money, or
  leaving the agreed scope require a decidable question (what, why,
  options, recommendation) before proceeding. "Finish the whole scope"
  renumbered to 13.

## [1.0.0] - 2026-08-07

### Added

- 12-rule luciazero doctrine (`claude/luciazero.md`),
  loaded in every session via an `@luciazero.md` import in the
  global `~/.claude/CLAUDE.md`.
- `/luciazero-bootstrap` skill — six-phase, language-agnostic procedure that
  makes a repository agent-ready (detect commands, establish a verify
  command, smoke tests, guardrails, project `CLAUDE.md`, prove verify can
  go red).
- `install.sh` / `uninstall.sh` — idempotent, back up `CLAUDE.md` before
  editing, never write outside the Claude config dir, honor
  `CLAUDE_CONFIG_DIR`.
- Inert per-repo settings example
  (`examples/project-settings.example.json`): permission allowlist,
  secret-read denies, disabled hook templates.
- `test.sh` verify command; GitHub Actions CI on every push and
  zip-building release workflow on version tags.
- MIT license.
