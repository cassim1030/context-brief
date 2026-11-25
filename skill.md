# Context Brief — MCP Skill

> How any MCP-capable agent (Claude Code, Rovo Studio, or any MCP client)
> can use the **Context Brief** Forge app to read Jira decision context.
> No account, token, or credential is needed to read this file — the
> app authenticates you with OAuth when you connect (step 3 below).

## What Context Brief is

Context Brief is a Forge app for Jira (Codegeist 2026, Business Teams,
Best MCP App) that turns one Jira issue into a one-page **decision
brief**: status overview, blockers, related work, overdue / stalled
reminders, and related Confluence pages. The same pipeline powers the
Jira issue panel and these MCP tools, so the panel and the tools always
agree.

The brief is built from deterministic, explainable rules — no paid
model calls, no invented data:

- **Blockers**: issues linked with a "block"-type link (`blocks` /
  `is blocked by`), plus Highest/High-priority open issues that are
  already overdue.
- **Reminders**: open issues that are overdue, or not updated for over
  14 days ("stalled"). An issue that is both is reported once, as
  overdue.
- **Related work**: same-project issues, cross-project issues sharing a
  label or component, linked issues, subtasks / parent, and the epic /
  parent ancestor chain (up to 3 hops).
- **Related docs**: Confluence pages matching the issue key or your
  search text (title + link + last-updated only; page bodies are never
  fetched).
- **Sample content**: if — and only if — every live source genuinely
  returns nothing, the brief carries one clearly labelled
  `[Sample]` item. A timed-out or partial brief is never labelled a
  sample.

## MCP endpoint

```
https://mcp.atlassian.com/forge/ce8152b1-7bf1-4c26-9d59-55267fbb9e08
```

App ID: `ce8152b1-7bf1-4c26-9d59-55267fbb9e08`

## Setup (3 steps)

### 1. Install the app

Use the app's **installation link** (from the developer's Devpost
submission) and install it on your Jira site **and** your Confluence
site. Both products are needed for the full brief; if Confluence is
not installed, the docs section degrades gracefully instead of
failing the brief.

### 2. Enable the tools (site admin, once per installation)

External MCP exposure is **off by default**. A site/org admin must
enable the tools:

Atlassian Administration → **Apps** → **Sites** → select the site →
**Connected apps** → select **Context Brief** → turn on the tools
you want to expose.

Until this is done the endpoint will not list any tools — that is
expected, not an error in your client.

### 3. Connect your MCP client

Add the endpoint URL above to any MCP client (Claude Code, Rovo
Studio, or any client that speaks MCP over HTTP). On first connect
you will see an **OAuth consent screen**: pick the site, confirm the
scopes, and the client is connected.

- **Rovo Studio** needs a site with Rovo (Standard / Premium /
  Enterprise, or a trial). A free Cloud Developer Bundle site has no
  Rovo — use an MCP client instead on such sites.
- Every call runs with **your own permissions** (`api.asUser()`):
  you only ever see issues and pages you could already open in Jira /
  Confluence yourself. There is no service account and no way to read
  past your own access.

## Tools (4, all read-only GET)

All four tools return plain JSON plus a short readable `text` summary
you can quote directly. On any failure a tool returns an error object
instead of data:

```json
{ "error": "ISSUE_NOT_FOUND", "message": "Could not read issue MC-10: ..." }
```

Error codes: `INVALID_INPUT` (missing/blank required input),
`ISSUE_NOT_FOUND`, `NO_PERMISSION`, `ISSUE_READ_FAILED`,
`PROJECT_NOT_FOUND`, `SEARCH_FAILED`, `DOCS_SEARCH_FAILED`,
`BRIEF_FAILED`, `TIMEOUT`. Error messages never contain response
bodies.

### 1. `get-decision-brief` — full brief for one issue

| Input | Type | Required | Notes |
|---|---|---|---|
| `issueKey` | string | yes | e.g. `MC-10` |

Returns the complete brief (same object the issue panel renders):
`issueKey`, `isSample`, `cached`, `generatedAt`, `elapsedMs`,
`partial` (when present), `warnings`, `chain`, and `sections`
(`overview`, `blockers`, `related`, `reminders`, `docs`) — plus
`text`, a plain-text rendering of the whole brief. When the brief
itself could not be built, returns `{ error, message }`.

Example call:

```json
{ "tool": "get-decision-brief", "arguments": { "issueKey": "MC-10" } }
```

Example response (abridged):

```json
{
  "issueKey": "MC-10",
  "isSample": false,
  "cached": false,
  "generatedAt": "2026-11-24T10:00:00.000Z",
  "elapsedMs": 823,
  "sections": {
    "overview": { "total": 12, "open": 7, "done": 5, "completionRate": 42 },
    "blockers": { "items": [{ "key": "MC-4", "summary": "API spec not signed off", "status": "In Progress", "priority": "High", "assignee": "Ana", "dueDate": "2026-11-20", "reason": "High priority and overdue by 4 day(s)" }] },
    "reminders": { "items": [] },
    "docs": { "items": [{ "title": "Launch plan", "url": "https://example.atlassian.net/wiki/spaces/...", "updated": "2026-11-22T09:00:00.000Z" }] }
  },
  "text": "Decision brief for MC-10\nOverview: 12 issues in scope, 7 open, 5 done, 42% complete.\nBlockers (1):\n- MC-4: API spec not signed off [In Progress] — High priority and overdue by 4 day(s)\n..."
}
```

### 2. `find-blockers` — blockers in a project

| Input | Type | Required | Notes |
|---|---|---|---|
| `projectKey` | string | yes | a **project** key, e.g. `MC` — not an issue key. Trimmed and upper-cased automatically. |

Returns `{ projectKey, count, text, blockers }`, where each blocker is
`{ key, summary, status, priority, assignee, dueDate, daysOverdue, reason }`.
The search covers the project's open issues only (`statusCategory !=
Done`, ordered by due date, max 50 issues). A bad or inaccessible
project key returns `{ error: "PROJECT_NOT_FOUND", ... }`.

Example call:

```json
{ "tool": "find-blockers", "arguments": { "projectKey": "MC" } }
```

Example response (abridged):

```json
{
  "projectKey": "MC",
  "count": 2,
  "text": "2 blockers in MC: MC-4 — API spec not signed off (High priority and overdue by 4 day(s)); MC-7 — Legal review pending (Blocks the current issue (is blocked by))",
  "blockers": [
    { "key": "MC-4", "summary": "API spec not signed off", "status": "In Progress", "priority": "High", "assignee": "Ana", "dueDate": "2026-11-20", "daysOverdue": 4, "reason": "High priority and overdue by 4 day(s)" }
  ]
}
```

### 3. `search-related-docs` — Confluence pages for a query

| Input | Type | Required | Notes |
|---|---|---|---|
| `query` | string | yes | free text, e.g. `launch plan` or an issue key |
| `issueKey` | string | no | if given and the query finds nothing, the search retries once with the issue key as the term |

Returns `{ query, count, text, docs }`, where each doc is
`{ title, url, updated }` (at most 10, newest first). **"No results"
and "could not search" are different**: zero matches returns
`docs: []` with `count: 0`; if Confluence itself is unavailable (not
installed, no permission, or an error), the tool returns
`{ error: "DOCS_SEARCH_FAILED", ... }` instead of an empty list —
do not treat that as "no docs exist".

Example call:

```json
{ "tool": "search-related-docs", "arguments": { "query": "launch plan", "issueKey": "MC-10" } }
```

Example response (abridged):

```json
{
  "query": "launch plan",
  "count": 1,
  "text": "Found 1 related doc for \"launch plan\": Launch plan.",
  "docs": [{ "title": "Launch plan", "url": "https://example.atlassian.net/wiki/spaces/TEAM/pages/123/Launch+plan", "updated": "2026-11-22T09:00:00.000Z" }]
}
```

### 4. `get-issue-context` — one issue and its relationships

| Input | Type | Required | Notes |
|---|---|---|---|
| `issueKey` | string | yes | e.g. `MC-10` |

Returns `{ issue, links, family, chain, text }`:

- `issue`: the normalised issue — `key`, `summary`, `status`,
  `priority`, `assignee`, `dueDate`, `updated`.
- `links`: `issuelinks`, each `{ issue, linkType, direction, relation }`
  (`direction` is `outward` / `inward`; `relation` is the human
  wording such as `blocks` / `is blocked by`).
- `family`: parent + subtasks, each `{ issue, relation }`
  (`parent` / `subtask`).
- `chain`: epic / parent ancestors, nearest first, each
  `{ key, summary, status, priority, assignee, dueDate, updated, level, relation }`
  (`relation` is `epic`, `parent`, or `ancestor`; at most 3 hops).
- `text`: one-paragraph summary, including the hierarchy trail when
  there is one.

An unreadable issue returns `{ error: "ISSUE_NOT_FOUND" }` (404) or
`{ error: "NO_PERMISSION" }` (403) — a distinct code, not a generic
failure.

Example call:

```json
{ "tool": "get-issue-context", "arguments": { "issueKey": "MC-10" } }
```

Example response (abridged):

```json
{
  "issue": { "key": "MC-10", "summary": "Ship launch checklist", "status": "In Progress", "priority": "High", "assignee": "Ana", "dueDate": "2026-11-28", "updated": "2026-11-24T09:00:00.000Z" },
  "links": [{ "issue": { "key": "MC-4", "summary": "API spec not signed off", "status": "In Progress" }, "linkType": "Blocks", "direction": "inward", "relation": "is blocked by" }],
  "family": [],
  "chain": [{ "key": "MC-1", "summary": "Launch epic", "status": "In Progress", "level": 1, "relation": "epic" }],
  "text": "MC-10: Ship launch checklist [In Progress] — 1 linked issue, 0 family items (parent / subtasks), 1 ancestor in the hierarchy chain. Hierarchy: MC-1 (epic) > MC-10 (current)."
}
```

## Suggested agent workflows

- **"What is blocking MC-10?"** → `get-decision-brief` (`MC-10`),
  read `sections.blockers`; or `get-issue-context` (`MC-10`) for the
  raw blocking links.
- **"What is blocking the MC project?"** → `find-blockers` (`MC`).
- **"What docs mention the launch plan?"** →
  `search-related-docs` (`launch plan`, `issueKey: MC-10`).
- **"Give me the full picture before the stand-up"** →
  `get-decision-brief` and quote its `text` field, then follow up
  with `search-related-docs` for anything the brief's docs section
  missed.

## Read-only guarantees

- **No writes, ever.** The app requests only three scopes —
  `read:jira-work`, `read:confluence-content.all`, `storage:app`
  (the last is only the app's own 15-minute brief cache; it never
  stores issue bodies). No write scope exists, so no tool can create,
  update, delete, comment on, or transition anything.
- **Your permissions, not the app's.** Every read runs as the
  invoking user. If you cannot open an issue or a page in the
  browser, the tools cannot read it either — you will get
  `NO_PERMISSION` / an empty result, not someone else's data.
- **Bounded reads.** Every JQL search is capped at 50 issues with a
  fields whitelist (key, summary, status, priority, assignee, due
  date, updated); every CQL search is capped at 10 pages; the
  ancestor chain stops after 3 hops. Issue descriptions, comments,
  and page bodies are never fetched. Action responses are subject to
  the Forge 5 MB action data limit.
- **No hardcoded demo data.** Responses come from live queries
  against your site. The only invented content is the single
  labelled `[Sample]` item, shown only when live queries genuinely
  return nothing.

## Performance budget and caching

- **25-second budget.** `get-decision-brief` races its pipeline
  against a 20-second timer inside the 25-second Forge resolver
  budget. On timeout you get a **partial brief** (`partial: true`)
  built from whatever had loaded, plus a warning telling you to
  retry — never a silent failure and never invented filler.
- **15-minute cache.** Briefs are cached per issue key for 15
  minutes (`cached: true`, with `generatedAt` so you can see the
  age). Re-calling `get-decision-brief` for the same issue inside
  that window returns the cached brief in milliseconds. There is no
  refresh parameter on the MCP tool — the Jira panel's Refresh button
  is the manual-refresh path; the cache expires on its own after
  15 minutes.
- **One source failing never fails the brief.** If the docs search
  fails, the brief still returns with the docs section marked
  unavailable and a warning; only a failure to read the issue itself
  fails `get-decision-brief` outright.
- Typical observed latency on a small project is well under the
  budget (under ~2 s for a fresh brief on the demo site); large
  projects with 200+ issues are expected to stay inside it because
  every query is bounded and the three searches run in parallel.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| No tools listed at the endpoint | Step 2 not done — the site admin has not enabled the tools under Connected apps. |
| OAuth consent fails / no site to pick | The app is not installed on any site your account can access — redo step 1. |
| `NO_PERMISSION` on an issue you expect to see | Your account lacks permission for that issue/project; ask a project admin. |
| `DOCS_SEARCH_FAILED` | Confluence is not installed on the site, or your account cannot read it. The Jira tools still work. |
| `TIMEOUT` / `partial: true` brief | The site is slow or the project is very large; retry — the next call may hit the completed cache. |
| `cached: true` with stale-looking data | The brief is up to 15 minutes old; wait for expiry or use the panel's Refresh button. |

## Source

Context Brief — Codegeist 2026 entry by cassim1030. Forge app ID
`ce8152b1-7bf1-4c26-9d59-55267fbb9e08`. This skill describes the
app's public MCP interface; it contains no credentials and grants no
access by itself — access comes only from installing the app and
connecting with your own Atlassian account.
