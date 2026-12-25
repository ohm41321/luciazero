#!/usr/bin/env python3
"""Installer parity: the Bash installers and their Node port, side by side.

Windows runs bin/lib/installer.js; macOS and Linux run install.sh and its
three siblings. Both must do the same thing, so each scenario below is played
twice from identical fixtures -- once through the shell scripts, once through
the Node module -- and after every step the two runs must agree on the exit
status, on stdout and stderr line for line, and on the resulting tree entry
for entry: kind, bytes, symlink target and permission bits. The only thing
normalized is what cannot match: the sandbox path and the backup timestamp.

POSIX only, since one side is Bash. Usage: installer_parity.py <repo root>
"""
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(sys.argv[1])
NODE = shutil.which("node")
# A backup name carries the second it was taken and, when that second already
# had one, a counter -- which the two runs need not share. Messages lose both;
# the tree keeps their order, so a run that made two backups where the other
# made one still differs.
STAMP = re.compile(r"\.bak\.\d{14}(?:\.\d+)?")
BACKUP = re.compile(r"^(.*\.bak\.)(\d{14})(?:\.(\d+))?$")

SHELL = {
    "claude": ["bash", os.path.join(ROOT, "install.sh")],
    "claude-uninstall": ["bash", os.path.join(ROOT, "uninstall.sh")],
    "codex": ["bash", os.path.join(ROOT, "install-codex.sh")],
    "codex-uninstall": ["bash", os.path.join(ROOT, "uninstall-codex.sh")],
}


def node_cmd(name):
    return [NODE, os.path.join(ROOT, "bin", "lib", "installer.js"), name]


def write(path, data, mode=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data if isinstance(data, bytes) else data.encode())
    if mode is not None:
        os.chmod(path, mode)


def env_for(box):
    shim = os.path.join(box, "shim")
    os.makedirs(shim, exist_ok=True)
    write(os.path.join(shim, "claude"), "#!/bin/sh\necho '2.1.140 (Claude Code)'\n", 0o755)
    return {
        "PATH": os.pathsep.join([shim, os.path.dirname(NODE), "/usr/bin", "/bin", "/usr/sbin", "/sbin"]),
        "HOME": os.path.join(box, "home"),
        "TMPDIR": os.path.join(box, "tmp"),
        "LANG": "C",
        "LC_ALL": "C",
        "CLAUDE_CONFIG_DIR": os.path.join(box, "home", ".claude"),
        "CODEX_HOME": os.path.join(box, "home", ".codex"),
        # never the real service files: uninstall stops what it finds here
        "LUCIAZERO_SERVICE_ROOT": os.path.join(box, "no-service"),
    }


# The status line names its script as base64 (settings-wiring.js), so the
# sandbox path inside it is only found once decoded.
B64 = re.compile(rb"Buffer\.from\('([A-Za-z0-9+/=]*)','base64'\)")


def unbox(data, box):
    import base64
    data = B64.sub(lambda m: b"Buffer.from(<" + base64.b64decode(m.group(1)) + b">)", data)
    return data.replace(box.encode(), b"<box>")


def ordinals(base):
    """Each backup name -> '<base>.bak.#k', k its place among its siblings."""
    taken = {}
    for dirpath, dirs, files in os.walk(base):
        for name in dirs + files:
            m = BACKUP.match(name)
            if m:
                taken.setdefault((dirpath, m.group(1)), []).append((m.group(2), int(m.group(3) or 0), name))
    out = {}
    for (dirpath, prefix), names in taken.items():
        for k, (_, _, name) in enumerate(sorted(names), 1):
            out[os.path.join(dirpath, name)] = prefix + "#%d" % k
    return out


def snapshot(base, box):
    out = {}
    if not os.path.lexists(base):
        return out
    renamed = ordinals(base)
    for dirpath, dirs, files in os.walk(base):
        dirs.sort()
        for name in sorted(dirs) + sorted(files):
            p = os.path.join(dirpath, name)
            parts, q = [], p
            while q != base:
                parts.append(os.path.basename(renamed.get(q, q)))
                q = os.path.dirname(q)
            rel = "/".join(reversed(parts))
            st = os.lstat(p)
            if stat.S_ISLNK(st.st_mode):
                entry = ("link", os.readlink(p).replace(box, "<box>"))
            elif stat.S_ISDIR(st.st_mode):
                entry = ("dir", oct(st.st_mode & 0o777))
            else:
                with open(p, "rb") as f:
                    data = f.read()
                entry = ("file", oct(st.st_mode & 0o777), unbox(data, box))
            out[rel] = entry
    return out


def normalize(text, box):
    return STAMP.sub(".bak.<stamp>", unbox(text.encode(), box).decode("utf-8", "replace"))


class Pair:
    def __init__(self, top, name):
        self.boxes = {}
        for side in ("sh", "node"):
            box = os.path.join(top, name, side)
            os.makedirs(os.path.join(box, "home"))
            os.makedirs(os.path.join(box, "tmp"))
            self.boxes[side] = box
        self.name = name
        self.step = 0

    def both(self, fn):
        for side, box in self.boxes.items():
            fn(box)

    def run(self, command, *args, env=None):
        self.step += 1
        got = {}
        for side, box in self.boxes.items():
            cmd = (SHELL[command] if side == "sh" else node_cmd(command)) + list(args)
            p = subprocess.run(cmd, env=dict(env_for(box), **(env(box) if env else {})), cwd=os.path.join(box, "home"),
                               capture_output=True, timeout=300)
            got[side] = (
                p.returncode,
                normalize(p.stdout.decode("utf-8", "replace"), box),
                normalize(p.stderr.decode("utf-8", "replace"), box),
                snapshot(os.path.join(box, "home"), box),
            )
        a, b = got["sh"], got["node"]
        where = "%s step %d (%s %s)" % (self.name, self.step, command, " ".join(args))
        problems = []
        if a[0] != b[0]:
            problems.append("exit status: sh %d, node %d" % (a[0], b[0]))
        for i, stream in ((1, "stdout"), (2, "stderr")):
            if a[i] != b[i]:
                la, lb = a[i].splitlines(), b[i].splitlines()
                for n in range(max(len(la), len(lb))):
                    x = la[n] if n < len(la) else "<none>"
                    y = lb[n] if n < len(lb) else "<none>"
                    if x != y:
                        problems.append("%s line %d:\n      sh:   %s\n      node: %s" % (stream, n + 1, x, y))
                        break
        if a[3] != b[3]:
            for rel in sorted(set(a[3]) | set(b[3])):
                x, y = a[3].get(rel), b[3].get(rel)
                if x != y:
                    at = 0
                    if x and y and x[0] == y[0] == "file":
                        while at < min(len(x[2]), len(y[2])) and x[2][at] == y[2][at]:
                            at += 1
                    short = lambda e: e if e is None or e[0] != "file" else (e[0], e[1], e[2][max(0, at - 40):at + 60])
                    problems.append("tree %s:\n      sh:   %r\n      node: %r" % (rel, short(x), short(y)))
                    if len(problems) > 6:
                        break
        if problems:
            print("FAIL: installer parity, " + where)
            for p in problems:
                print("   " + p)
            raise SystemExit(1)
        return a


def cfg(box, *parts):
    return os.path.join(box, "home", ".claude", *parts)


def codex(box, *parts):
    return os.path.join(box, "home", ".codex", *parts)


def scenarios(top):
    legacy_status = open(os.path.join(ROOT, "tests", "fixtures", "legacy-luciazero-statusline.sh"), "rb").read()

    s = Pair(top, "claude-fresh")
    s.run("claude", "--status")
    s.run("claude")
    s.run("claude", "--status")
    s.run("claude")
    s.run("claude", "--with-hooks")
    s.run("claude", "--status")
    s.run("claude", "--with-hooks")
    s.run("claude-uninstall")
    s.run("claude-uninstall")
    s.run("claude", "--bogus")

    s = Pair(top, "claude-existing")

    def existing(box):
        write(cfg(box, "CLAUDE.md"), "# mine\n\nkeep this")
        write(cfg(box, "skills", "experiment", "SKILL.md"), "---\nname: experiment\n---\n# someone else's experiment\n")
        os.makedirs(os.path.join(box, "outside", "debug"))
        write(os.path.join(box, "outside", "debug", "SKILL.md"), "my debug skill\n")
        os.symlink(os.path.join(box, "outside", "debug"), cfg(box, "skills", "debug"))
        write(cfg(box, "luciazero.md"), "my own doctrine notes\n", 0o640)
        write(cfg(box, "agents", "reviewer.md"), "someone's reviewer\n")
        write(cfg(box, "agents", "lucia-reviewer.md"), "someone's lucia-reviewer\n")
        write(cfg(box, "settings.json"),
              '{\n  "statusLine": {"type": "command", "command": "my-status"},\n'
              '  "hooks": {"Stop": [{"hooks": [{"type": "command", "command": "my-stop"}]}]}\n}\n', 0o600)
        write(cfg(box, "hooks", "luciazero-statusline.sh"), legacy_status, 0o755)
        write(cfg(box, "hooks", "luciazero-verify.sh"), "#!/bin/sh\n# edited by hand\n", 0o755)
        write(cfg(box, "bin", "lucia"), "#!/bin/sh\necho not ours\n", 0o755)
    s.both(existing)
    s.run("claude", "--with-hooks")
    s.run("claude", "--status")
    s.run("claude", "--with-hooks")
    s.run("claude-uninstall")

    s = Pair(top, "claude-separator")
    s.both(lambda box: write(cfg(box, "CLAUDE.md"), "# mine\n\nkeep this\n", 0o640))
    s.run("claude")
    s.run("claude")
    s.run("claude-uninstall")
    for side, box in s.boxes.items():
        with open(cfg(box, "CLAUDE.md"), "rb") as f:
            if f.read() != b"# mine\n\nkeep this\n":
                print("FAIL: installer parity, claude-separator: %s CLAUDE.md did not come back byte for byte" % side)
                raise SystemExit(1)

    # A CLAUDE.md saved on Windows: CRLF before the install, and CRLF again
    # after an editor re-saved the whole file, import line included. Either
    # way the uninstall must take the import line out, or it is left pointing
    # at a luciazero.md the same uninstall deletes.
    crlf = b"# mine\r\n\r\nkeep this\r\n"
    s = Pair(top, "claude-crlf")
    s.both(lambda box: write(cfg(box, "CLAUDE.md"), crlf, 0o640))
    s.run("claude")
    s.run("claude")
    s.run("claude-uninstall")
    for side, box in s.boxes.items():
        with open(cfg(box, "CLAUDE.md"), "rb") as f:
            if f.read() != crlf:
                print("FAIL: installer parity, claude-crlf: %s CLAUDE.md did not come back byte for byte" % side)
                raise SystemExit(1)

    def resaved_crlf(box):
        with open(cfg(box, "CLAUDE.md"), "rb") as f:
            text = f.read().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        write(cfg(box, "CLAUDE.md"), text)
    s = Pair(top, "claude-crlf-resaved")
    s.both(lambda box: write(cfg(box, "CLAUDE.md"), "# mine\n\nkeep this\n", 0o640))
    s.run("claude")
    s.both(resaved_crlf)
    shown = s.run("claude", "--status")
    if "CLAUDE.md imports the doctrine" not in shown[1]:
        print("FAIL: installer parity, claude-crlf-resaved: --status missed the CRLF import line:\n%s" % shown[1])
        raise SystemExit(1)
    s.run("claude")
    s.run("claude-uninstall")
    for side, box in s.boxes.items():
        with open(cfg(box, "CLAUDE.md"), "rb") as f:
            if b"@luciazero.md" in f.read():
                print("FAIL: installer parity, claude-crlf-resaved: %s left the import line in CLAUDE.md" % side)
                raise SystemExit(1)

    s = Pair(top, "claude-separator-edited")
    s.both(lambda box: write(cfg(box, "CLAUDE.md"), "# mine\n"))
    s.run("claude")
    s.both(lambda box: open(cfg(box, "CLAUDE.md"), "ab").write(b"\nadded later\n"))
    s.run("claude-uninstall")

    s = Pair(top, "claude-import-own")
    s.both(lambda box: write(cfg(box, "CLAUDE.md"), "# notes\n\n@luciazero.md\n"))
    s.run("claude")
    s.run("claude-uninstall")

    s = Pair(top, "claude-import-only")
    s.run("claude")
    s.both(lambda box: write(cfg(box, "extra.txt"), "x\n"))
    s.run("claude-uninstall")

    s = Pair(top, "claude-bad-settings")
    s.both(lambda box: write(cfg(box, "settings.json"), "{not json\n"))
    s.run("claude", "--with-hooks")
    s.run("claude", "--status")
    s.run("claude-uninstall")

    s = Pair(top, "claude-retired")

    def retired(box):
        write(cfg(box, "skills", "handoff", "SKILL.md"),
              open(os.path.join(ROOT, "migrations", "handoff-v1.5.0.SKILL.md"), "rb").read())
        src = os.path.join(ROOT, "migrations", "luciazero-bootstrap-v2.2.0", "SKILL.md")
        write(cfg(box, "skills", "luciazero-bootstrap", "SKILL.md"), open(src, "rb").read())
        write(cfg(box, ".luciazero-managed", "skills", "luciazero-bootstrap", "SKILL.md"), open(src, "rb").read())
    s.both(retired)
    s.run("claude")
    s.run("claude-uninstall")

    # A retired skill already gone by hand leaves only its snapshot, which
    # goes quietly; one the user changed stays, with a warning.
    s = Pair(top, "claude-retired-leftovers")

    def leftovers(box):
        src = os.path.join(ROOT, "migrations", "luciazero-bootstrap-v2.2.0", "SKILL.md")
        write(cfg(box, ".luciazero-managed", "skills", "luciazero-bootstrap", "SKILL.md"), open(src, "rb").read())
    s.both(leftovers)
    s.run("claude")
    s.both(leftovers)
    s.both(lambda box: write(cfg(box, "skills", "luciazero-bootstrap", "SKILL.md"), b"changed by the user\n"))
    s.run("claude")
    s.run("claude-uninstall")

    # The agent shipped as `reviewer` through v2.7.0. An untouched copy goes,
    # proved by its snapshot or, with none, by the shipped copy; a customized
    # one stays through install and uninstall, with a warning each time. An
    # older release's copy goes by its snapshot alone, and a snapshot that
    # exists but differs is not overruled by the shipped copy.
    old_reviewer = open(os.path.join(ROOT, "migrations", "reviewer-v2.7.0.md"), "rb").read()
    old_skill = b"".join(l for l in old_reviewer.splitlines(True) if not l.startswith((b"tools: ", b"model: ")))

    def renamed(box):
        write(cfg(box, "agents", "reviewer.md"), old_reviewer)
        write(cfg(box, ".luciazero-managed", "agents", "reviewer.md"), old_reviewer)
        write(codex(box, "skills", "reviewer", "SKILL.md"), old_skill)
        write(codex(box, ".luciazero-managed", "skills", "reviewer", "SKILL.md"), old_skill)

    def renamed_bare(box):
        write(cfg(box, "agents", "reviewer.md"), old_reviewer)
        write(codex(box, "skills", "reviewer", "SKILL.md"), old_skill)

    older = old_reviewer + b"# an older release\n"
    older_skill = old_skill + b"# an older release\n"

    def renamed_older(box):
        write(cfg(box, "agents", "reviewer.md"), older)
        write(cfg(box, ".luciazero-managed", "agents", "reviewer.md"), older)
        write(codex(box, "skills", "reviewer", "SKILL.md"), older_skill)
        write(codex(box, ".luciazero-managed", "skills", "reviewer", "SKILL.md"), older_skill)

    def renamed_stale(box):
        write(cfg(box, "agents", "reviewer.md"), old_reviewer)
        write(cfg(box, ".luciazero-managed", "agents", "reviewer.md"), older)
        write(codex(box, "skills", "reviewer", "SKILL.md"), old_skill)
        write(codex(box, ".luciazero-managed", "skills", "reviewer", "SKILL.md"), older_skill)

    def renamed_edited(box):
        write(cfg(box, "agents", "reviewer.md"), old_reviewer + b"# mine\n")
        write(codex(box, "skills", "reviewer", "SKILL.md"), old_skill + b"# mine\n")

    for run, undo in (("claude", "claude-uninstall"), ("codex", "codex-uninstall")):
        s = Pair(top, run + "-renamed")
        s.both(renamed)
        s.run(run)
        s.both(renamed_bare)
        s.run(run)
        s.both(renamed_older)
        s.run(run)
        s.both(renamed_stale)
        s.run(run)
        s.both(renamed_edited)
        s.run(run)
        s.run(undo)
        s = Pair(top, run + "-renamed-uninstall")
        s.both(renamed)
        s.run(undo)
        s.both(renamed_bare)
        s.run(undo)
        s.both(renamed_older)
        s.run(undo)
        s.both(renamed_stale)
        s.run(undo)

    s = Pair(top, "codex-fresh")
    s.run("codex")
    s.run("codex")
    s.run("codex-uninstall")
    s.run("codex-uninstall")
    s.run("codex", "--bogus")

    # CRLF cases: an AGENTS.md saved on Windows keeps its line endings, and a
    # reinstall finds the block it wrote instead of adding a second one
    for name, text in (("codex-terminated", "# rules\n\nbe careful\n"),
                       ("codex-unterminated", "# rules\n\nno final newline"),
                       ("codex-blank-tail", "# rules\n\n\n"),
                       ("codex-crlf", "# rules\r\n\r\nbe careful\r\n"),
                       ("codex-crlf-unterminated", "# rules\r\n\r\nno final newline")):
        s = Pair(top, name)
        s.both(lambda box, t=text: write(codex(box, "AGENTS.md"), t, 0o640))
        s.run("codex")
        s.run("codex")
        for side, box in s.boxes.items():
            with open(codex(box, "AGENTS.md"), "rb") as f:
                starts = f.read().count(b"<!-- luciazero:start -->")
            if starts != 1:
                print("FAIL: installer parity, %s: %s AGENTS.md has %d doctrine blocks after a reinstall"
                      % (name, side, starts))
                raise SystemExit(1)
        s.run("codex-uninstall")
        for side, box in s.boxes.items():
            with open(codex(box, "AGENTS.md"), "rb") as f:
                if f.read() != text.encode():
                    print("FAIL: installer parity, %s: %s AGENTS.md did not come back byte for byte" % (name, side))
                    raise SystemExit(1)

    # The block itself re-saved as CRLF by an editor, after the install
    s = Pair(top, "codex-crlf-resaved")
    s.both(lambda box: write(codex(box, "AGENTS.md"), "# rules\n\nbe careful\n", 0o640))
    s.run("codex")

    def resaved_agents(box):
        with open(codex(box, "AGENTS.md"), "rb") as f:
            text = f.read().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
        write(codex(box, "AGENTS.md"), text)
    s.both(resaved_agents)
    s.run("codex")
    for side, box in s.boxes.items():
        with open(codex(box, "AGENTS.md"), "rb") as f:
            starts = f.read().count(b"<!-- luciazero:start -->")
        if starts != 1:
            print("FAIL: installer parity, codex-crlf-resaved: %s AGENTS.md has %d doctrine blocks" % (side, starts))
            raise SystemExit(1)
    s.run("codex-uninstall")
    for side, box in s.boxes.items():
        with open(codex(box, "AGENTS.md"), "rb") as f:
            if b"luciazero" in f.read():
                print("FAIL: installer parity, codex-crlf-resaved: %s left the doctrine block in AGENTS.md" % side)
                raise SystemExit(1)

    # CLAUDE.md and AGENTS.md as links into a dotfiles checkout: the install
    # appends through the link, and the uninstall must write through it too,
    # never replace the link with a file of its own
    for name, link, run, undo in (("claude-linked", cfg, "claude", "claude-uninstall"),
                                  ("codex-linked", codex, "codex", "codex-uninstall")):
        md = "CLAUDE.md" if run == "claude" else "AGENTS.md"
        s = Pair(top, name)

        def linked(box, link=link, md=md):
            write(os.path.join(box, "home", "dotfiles", md), "# mine\n\nkeep this\n", 0o640)
            os.makedirs(link(box), exist_ok=True)
            os.symlink(os.path.join("..", "dotfiles", md), link(box, md))
        s.both(linked)
        s.run(run)
        s.run(undo)
        for side, box in s.boxes.items():
            if not os.path.islink(link(box, md)):
                print("FAIL: installer parity, %s: %s %s is no longer a link" % (name, side, md))
                raise SystemExit(1)
            with open(os.path.join(box, "home", "dotfiles", md), "rb") as f:
                if f.read() != b"# mine\n\nkeep this\n":
                    print("FAIL: installer parity, %s: %s the file %s links to did not come back byte for byte" % (name, side, md))
                    raise SystemExit(1)

    # Launchers put elsewhere with LUCIAZERO_BIN_DIR are found again by a
    # status check, a reinstall and an uninstall that are not given it
    s = Pair(top, "claude-bin-dir")
    s.run("claude", env=lambda box: {"LUCIAZERO_BIN_DIR": os.path.join(box, "home", "localbin")})
    s.run("claude", "--status")
    s.run("claude")
    s.run("claude-uninstall")
    for side, box in s.boxes.items():
        for left in (os.path.join(box, "home", "localbin"), cfg(box, "bin")):
            if os.path.lexists(left):
                print("FAIL: installer parity, claude-bin-dir: %s left %s behind: %s"
                      % (side, left.replace(box, "<box>"), sorted(os.listdir(left))))
                raise SystemExit(1)

    # With no launcher left, the service is stopped through the package, run
    # from the package so that `-m` cannot pick up a luciazero_agentd in the
    # directory the uninstall was started from
    s = Pair(top, "claude-service-fallback")

    def service(box):
        write(os.path.join(box, "no-service", "Library", "LaunchAgents", "com.luciazero.agentd.plist"),
              "<!-- luciazero-managed: agentd-service -->\n")
        write(os.path.join(box, "shim", "python3"), '#!/bin/sh\npwd -P > "$HOME/python3-ran-in"\n', 0o755)
    s.both(service)
    s.run("claude-uninstall")
    for side, box in s.boxes.items():
        with open(os.path.join(box, "home", "python3-ran-in")) as f:
            ran_in = f.read().strip()
        if ran_in != os.path.realpath(os.path.join(ROOT, "agentd")):
            print("FAIL: installer parity, claude-service-fallback: %s ran python3 -m in %s"
                  % (side, ran_in.replace(box, "<box>")))
            raise SystemExit(1)

    # A settings.json that cannot be read: what is wired in it is unknown,
    # and re-running the install (which refuses the file) is no remedy
    s = Pair(top, "claude-status-unreadable")
    s.run("claude", "--with-hooks")
    s.both(lambda box: write(cfg(box, "settings.json"), "{ not json\n"))
    shown = s.run("claude", "--status")
    if shown[0] == 0 or "settings.json could not be read" not in shown[1]:
        print("FAIL: installer parity, claude-status-unreadable: --status exited %d:\n%s" % (shown[0], shown[1]))
        raise SystemExit(1)

    s = Pair(top, "codex-ambiguous")
    s.both(lambda box: write(codex(box, "AGENTS.md"), "<!-- luciazero:start -->\nx\n"))
    s.run("codex")
    s.run("codex-uninstall")

    # Mirrors the native Windows fixtures, including upgrade and direct removal.
    for provider, location in (("claude", cfg), ("codex", codex)):
        def old_skills(box):
            for name in ("plan", "show", "imouto-mode", "lucia-chat", "lucia-bus", "discipline-report"):
                write(location(box, "skills", name, "SKILL.md"), "old " + name)
                if name != "imouto-mode":  # a manual install has no snapshot
                    write(location(box, ".luciazero-managed", "skills", name, "SKILL.md"), "old " + name)
            write(location(box, "skills", "plan", "notes.md"), "my plan")

        for action in (provider, provider + "-uninstall"):
            s = Pair(top, action + "-retired-skills")
            s.both(old_skills)
            s.run(action)
            s.run(provider + "-uninstall")

    s = Pair(top, "codex-collision")
    s.both(lambda box: write(codex(box, "skills", "experiment", "SKILL.md"), "theirs\n"))
    s.run("codex")
    s.run("codex-uninstall")


def main():
    if NODE is None:
        print("FAIL: installer parity needs node")
        return 1
    top = tempfile.mkdtemp(prefix="luciazero-parity.")
    try:
        scenarios(top)
    finally:
        shutil.rmtree(top, ignore_errors=True)
    print("ok  installer parity: the Node installers match the Bash ones step for step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
