# Agent instructions

Before making changes in this repository, read and follow [CLAUDE.md](.claude/CLAUDE.md). It is the canonical source for repository conventions, development commands, testing requirements, branch naming, and pull-request workflow. Before changing `api/`, `web/` or `launcher/`, also read that directory's `CLAUDE.md`. Task-specific details live in `.claude/references/` and each CLAUDE.md points to the file it needs.

## Skills

Reusable task instructions live in `.claude/skills/<name>/SKILL.md`. Read the matching file before starting a task its description covers:

| Skill | Task |
|---|---|
| `account-migration` | Move a player's data from one Steam ID to another |
| `cheat-handling` | Handle accounts that abused settlement or tampered with reported points |
| `debug-evidence` | Investigate production faults, local failures, login problems, slow endpoints |
| `dependency-upgrade` | Triage Dependabot PRs and security alerts |
| `deploy-monitor` | Watch the API after a deploy for new problems |
| `design-docs` | Decide where `docs/` content goes, slim finished design docs |
| `doc-update` | Record corrections and new conventions in CLAUDE.md or SKILL.md |
| `feedback-review` | Summarize and analyze player feedback |
| `game-sync` | Sync awakening, item, wiki and hero data from the game repo into the website |
| `impeccable` | Design critique, audit, polish or redesign of website or launcher UI |
| `issue-spec`, `issue-impl`, `issue-autorun` | Hand issues to agents: write the spec, implement one, run a batch |
| `launcher-release` | Release a launcher version, update the `/launch` changelog |
| `web-browser-verify` | Verify website page behavior with Playwright, widths, languages, PR screenshots |

- Claude Code reads `.claude/skills` directly.
- Codex and other tools that read `.agents/skills` discover project skills there. Run `npm run skills:link` once per checkout to create that link; it stays out of git.
- Run `npm run skills:check` after adding or editing a skill.
