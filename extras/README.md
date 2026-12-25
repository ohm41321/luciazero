# Upgrading to the eight core skills

The default set is `ready`, `debug`, `bisect`, `done`, `ship`, `lucia-relay`,
`experiment` and `retro`. Update shortcuts or prompts that use the six former
entry points before upgrading. This change also applies to namespaced plugin
commands such as `/luciazero:plan`.

| Former command | Where to go now |
| --- | --- |
| `/plan` | Ask for a plan with scope, acceptance checks and rollback. [Planning checklist](../skills/ready/references/plan.md) |
| `/show` | Ask for a diagram or a change-to-proof map. [Examples and notation](../skills/done/references/show.md) |
| `/discipline-report` | Ask `/retro` for a report only, or run `luciazero discipline --days 30 --json`. [Reading the report](../skills/retro/references/discipline-report.md) |
| `/lucia-chat` | Run `lucia next` and follow the [two-session guide](../docs/agent-chat.md). |
| `/lucia-bus` | Install [the Bus skill](lucia-bus/SKILL.md) below for each participating agent. The [daemon and MCP setup](../docs/agent-bus.md#start-here) is separate. |
| `/imouto-mode` | Install [the optional voice](imouto-mode/SKILL.md) below. It applies to one reply when explicitly requested. |

## Upgrade the core first

* **Plugin** — update through the plugin manager. Both plugins discover only
  the core `skills/` directory. Restart long-running sessions after updating.
* **Classic install** — run the updated installer for your agent. It removes
  a former default only when its directory matches its saved installation
  snapshot. It keeps local edits and independent copies. Direct uninstall
  uses the same ownership rule.
* **Skills-only or manual install** — check the six names in your agent's
  skills directory. Move old copies you own outside discovery before adding
  the new set. Keep any local edits. A name alone cannot identify the owner.

## Choose optional skills

From a checkout or extracted source ZIP, copy just the folder you want,
including its metadata, into the agent's personal skills directory. For
example, copy `extras/lucia-bus/` to `~/.claude/skills/lucia-bus/` or
`~/.codex/skills/lucia-bus/`. Use your configured directory if different.
Inspect an existing destination before copying. Keep a single copy per agent.

With the skills CLI, select the destination agent and scope when prompted.
Run only the command for the extra you want, from the repository root.

```sh
npx skills add ./extras/lucia-bus
npx skills add ./extras/imouto-mode
```

Restart the agent. These independent installs use `/lucia-bus` and
`/imouto-mode focus` in Claude Code, or `$lucia-bus` and
`$imouto-mode focus` in Codex. Update or remove them through the same
channel that installed them. Updating the core leaves them in place.
