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

## MCP declaration (manifest excerpt)

The deployed app (production version 2.5.0) declares its MCP tools in the
Forge manifest under `rovo:mcp`:

```yaml
  rovo:mcp:
    - key: decision-brief-mcp
      name: Decision Brief MCP
      tools:
        - get-decision-brief
        - find-blockers
        - search-related-docs
        - get-issue-context
```

The four tools are read-only `action` modules (actionVerb GET):

- `get-decision-brief` — issueKey (required) → full decision brief JSON + text.
- `find-blockers` — projectKey (required) → Highest/High overdue open issues.
- `search-related-docs` — query (required), issueKey (optional) → up to 10 Confluence pages.
- `get-issue-context` — issueKey (required) → issue + links + parent/subtasks + epic chain.

Read-only scopes only (no write scopes requested):

- `read:jira-work`
- `read:confluence-content.all`
- `search:confluence`
- `storage:app`

All Jira and Confluence reads run as the calling user (`api.asUser()`), so an
agent only ever sees what its operator is allowed to see.

This repository publishes the agent skill (`skill.md`), privacy policy, and
this declaration excerpt. The full application source is deployed as
production version 2.5.0 and is available for judge review on request.
