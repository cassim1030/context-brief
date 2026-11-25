# Context Brief — Codegeist 2026

A Jira decision-brief app (Atlassian Forge, Custom UI) with four read-only MCP tools.
Built for Codegeist 2026, category Business Teams, aiming at the Best MCP App bonus.

- Open any Jira issue and get a one-page decision brief: status overview, blockers,
  related work (epic/parent chain + assignee load), overdue/stalled reminders,
  and related Confluence docs — all live data.
- Confluence macro renders the same brief from a configured issue key.
- MCP tools (read-only, `api.asUser()`): `get-decision-brief`, `find-blockers`,
  `search-related-docs`, `get-issue-context`. See `skill.md` for how agents use them.
- **Enable the MCP tools (required, site admin).** After installing, a site admin
  must turn on "Expose tools to MCP-compatible apps" for Context Brief in
  Atlassian Administration → Connected apps, for both Jira and Confluence.
  The switch is OFF by default on a fresh install; until it is on, no MCP
  tool is visible to any client (the issue panel and macro work without it).
- Privacy policy: `PRIVACY.md`
