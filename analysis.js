// Pure, deterministic analysis shared by the UI now and MCP tools later.
// No network calls, no hardcoded data: input is the Jira search result.

const DAY = 24 * 60 * 60 * 1000;
const HIGH_PRIORITIES = ['Highest', 'High'];

const isDone = (status) => status?.statusCategory?.key === 'done';
const toTime = (value) => (value ? new Date(value).getTime() : NaN);

function localDateString(now) {
  const d = new Date(now);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function blockersOf(issue) {
  return (issue.fields.issuelinks || [])
    .filter((link) => link.inwardIssue && /blocked by/i.test(link.type?.inward || ''))
    .filter((link) => !isDone(link.inwardIssue.fields?.status))
    .map((link) => link.inwardIssue.key);
}

// Open issues that cannot finish until `key` moves, following "blocks" links transitively.
function blockedDownstream(issues) {
  const done = new Set(issues.filter((issue) => isDone(issue.fields.status)).map((issue) => issue.key));
  const edges = new Map();
  const add = (from, to) => {
    if (!from || !to || from === to) return;
    if (!edges.has(from)) edges.set(from, new Set());
    edges.get(from).add(to);
  };
  for (const issue of issues) {
    for (const link of issue.fields.issuelinks || []) {
      if (link.outwardIssue && /^blocks$/i.test(link.type?.outward || '')) add(issue.key, link.outwardIssue.key);
      if (link.inwardIssue && /blocked by/i.test(link.type?.inward || '')) add(link.inwardIssue.key, issue.key);
      if (link.outwardIssue && isDone(link.outwardIssue.fields?.status)) done.add(link.outwardIssue.key);
    }
  }
  const cache = new Map();
  return (key) => {
    if (cache.has(key)) return cache.get(key);
    const seen = new Set();
    const queue = [...(edges.get(key) || [])];
    while (queue.length) {
      const next = queue.shift();
      if (next === key || seen.has(next) || done.has(next)) continue;
      seen.add(next);
      queue.push(...(edges.get(next) || []));
    }
    const result = { direct: [...(edges.get(key) || [])].filter((k) => !done.has(k)).length, total: seen.size };
    cache.set(key, result);
    return result;
  };
}

function isFlagged(issue, flaggedFieldId) {
  if (!flaggedFieldId) return false;
  const value = issue.fields[flaggedFieldId];
  return Array.isArray(value) ? value.length > 0 : Boolean(value);
}

// Directed edges: "A -> B" means A must move before B (A blocks / links out to B).
function buildGraph(issues) {
  const graph = new Map();
  const addEdge = (from, to) => {
    if (!from || !to || from === to) return;
    if (!graph.has(from)) graph.set(from, new Set());
    graph.get(from).add(to);
  };
  for (const issue of issues) {
    for (const link of issue.fields.issuelinks || []) {
      if (link.outwardIssue) addEdge(issue.key, link.outwardIssue.key);
      if (link.inwardIssue) addEdge(link.inwardIssue.key, issue.key);
    }
  }
  return graph;
}

function longestPathFrom(graph, start, memo, visiting = new Set()) {
  if (memo.has(start)) return memo.get(start);
  visiting.add(start);
  let best = [start];
  for (const next of graph.get(start) || []) {
    if (visiting.has(next)) continue; // ignore cycles
    const path = [start, ...longestPathFrom(graph, next, memo, visiting)];
    if (path.length > best.length) best = path;
  }
  visiting.delete(start);
  memo.set(start, best);
  return best;
}

export function longestDependencyChain(issues) {
  const graph = buildGraph(issues);
  const memo = new Map();
  let best = [];
  for (const key of [...graph.keys()].sort()) {
    const path = longestPathFrom(graph, key, memo);
    if (path.length > best.length) best = path;
  }
  return best.length > 1 ? best : [];
}

export function dependencyChain(issues, startKey) {
  const path = longestPathFrom(buildGraph(issues), startKey, new Map());
  return path.length > 1 ? path : [];
}

export function analyseIssues(issues, { staleDays = 14, flaggedFieldId = null, now = Date.now() } = {}) {
  const today = localDateString(now);
  const weekAgo = now - 7 * DAY;
  const downstreamOf = blockedDownstream(issues);

  const open = issues
    .filter((issue) => !isDone(issue.fields.status))
    .map((issue) => {
      const blockers = blockersOf(issue);
      const flagged = isFlagged(issue, flaggedFieldId);
      const blocked = blockers.length > 0 || flagged;
      const overdue = Boolean(issue.fields.duedate) && issue.fields.duedate < today;
      const stale = now - toTime(issue.fields.updated) > staleDays * DAY;
      const { direct, total: downstream } = downstreamOf(issue.key);
      const highPriority = HIGH_PRIORITIES.includes(issue.fields.priority?.name);

      const reasons = [];
      if (blockers.length) reasons.push(`blocked by ${blockers.join(', ')}`);
      if (flagged) reasons.push('flagged');
      if (overdue) reasons.push(`overdue since ${issue.fields.duedate}`);
      if (stale) reasons.push(`no update for ${staleDays}+ days`);
      if (highPriority) reasons.push(`${issue.fields.priority.name} priority`);
      if (downstream) {
        const via = downstream > direct ? `, ${direct} directly` : '';
        reasons.push(`holds up ${downstream} open issue${downstream > 1 ? 's' : ''}${via}`);
      }

      const score = (blocked ? 3 : 0) + (overdue ? 2 : 0) + (stale ? 1 : 0) + (highPriority ? 1 : 0) + downstream;
      return {
        key: issue.key,
        summary: issue.fields.summary || '',
        owner: issue.fields.assignee?.displayName || 'Unassigned',
        blocked,
        overdue,
        stale,
        score,
        downstream,
        reasons,
      };
    });

  const risks = open
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || b.downstream - a.downstream || a.key.localeCompare(b.key))
    .slice(0, 3);

  const resolvedThisWeek = issues
    .filter((issue) => toTime(issue.fields.resolutiondate) >= weekAgo)
    .sort((a, b) => toTime(b.fields.resolutiondate) - toTime(a.fields.resolutiondate));

  const people = new Map();
  for (const row of open) {
    const person = people.get(row.owner) || { name: row.owner, open: 0, stale: 0, blocked: 0, overdue: 0 };
    person.open += 1;
    if (row.stale) person.stale += 1;
    if (row.blocked) person.blocked += 1;
    if (row.overdue) person.overdue += 1;
    people.set(row.owner, person);
  }

  return {
    open,
    blocked: open.filter((row) => row.blocked),
    overdue: open.filter((row) => row.overdue),
    stale: open.filter((row) => row.stale),
    risks,
    chain: longestDependencyChain(issues),
    week: {
      created: issues.filter((issue) => toTime(issue.fields.created) >= weekAgo).length,
      completed: resolvedThisWeek.length,
    },
    recentDecisions: resolvedThisWeek.slice(0, 5).map((issue) => ({
      key: issue.key,
      summary: issue.fields.summary || '',
      resolved: issue.fields.resolutiondate.slice(0, 10),
    })),
    people: [...people.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name)),
  };
}
