# Privacy Policy — Context Brief (Codegeist 2026)

**Last updated:** 2026-11-25
**App:** Context Brief — a Jira decision-brief app (Forge, Custom UI) and its Rovo MCP tools.
**Developer:** Cassim Hsiao (individual entrant, Codegeist 2026)
**Contact:** alldead01@gmail.com

## What this app does

Context Brief reads a Jira issue and the work linked to it, and generates a short
decision brief: status overview, blockers, related work, overdue / stalled
reminders, and related Confluence pages. It also exposes four read-only Rovo MCP
tools (`get-decision-brief`, `find-blockers`, `search-related-docs`,
`get-issue-context`) that return the same information.

## What data the app accesses

The app only reads data from the Atlassian site where it is installed, using the
viewing user's own permissions (`api.asUser()`). It requests only read-only
scopes: `read:jira-work`, `read:confluence-content.all`, `search:confluence`,
`storage:app`. It requests no write scopes and makes no changes to your Jira or
Confluence data.

Fields read from Jira issues: summary, status, priority, assignee, due date,
updated / created dates, issue links, subtasks, parent, project, labels and
components. From Confluence it reads page titles, links and last-updated dates
returned by search. No other Atlassian data is accessed.

## What data the app stores

Generated briefs are cached in Atlassian Forge storage (KVS) under the key
`brief:<issueKey>` for 15 minutes, so reopening the same issue is fast. Only the
summarised brief is stored — never full issue bodies — and each cached brief is
capped at 200,000 characters. The cache expires automatically after 15 minutes;
pressing Refresh in the panel generates a fresh brief. A timed-out run is not
cached.

Because a brief summarises the issue, the cache can contain the names of people
named in that issue (for example the assignee's display name) for those 15
minutes. No passwords, tokens or credentials are stored.

## What data leaves Atlassian

None. The app sends no data to any third-party server, analytics service or
external API. All reads go to the Atlassian Jira / Confluence APIs of the site
where the app is installed, and all storage is Atlassian Forge storage on that
site.

## Data retention and deletion

Cached briefs expire after 15 minutes. Uninstalling the app removes its Forge
storage. To ask for any cached data to be removed sooner, contact
alldead01@gmail.com.

## Changes

If this policy changes, the updated version will be published at this same URL
with a new "Last updated" date.
