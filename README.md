# Context Brief — Codegeist 2026

A Jira decision-brief app (Atlassian Forge, Custom UI) with four read-only MCP tools.
Built for Codegeist 2026, category Business Teams, aiming at the Best MCP App bonus.

- Open any Jira issue and get a one-page decision brief: status overview, blockers,
  related work (epic/parent chain + assignee load), overdue/stalled reminders,
  and related Confluence docs — all live data.
- Confluence macro renders the same brief from a configured issue key.
- MCP tools (read-only, `api.asUser()`): `get-decision-brief`, `find-blockers`,
  `search-related-docs`, `get-issue-context`. See `skill.md` for how agents use them.
- Privacy policy: `PRIVACY.md`
