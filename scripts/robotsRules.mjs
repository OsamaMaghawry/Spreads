// Which crawlers a robots.txt shuts out of the whole site.
//
// site-health once failed on any line reading "Disallow: /", wherever it sat.
// From 28 Oct 2026 it failed every day while Google went on crawling and
// indexing the site (74 -> 77 of 99 pages, sitemap read 4 Dec). A blanket
// Disallow inside a group for a named bot (Cloudflare's managed robots.txt
// adds such groups for AI crawlers) shuts out that bot only. A six-week red
// that means nothing teaches everyone to ignore the job, so the check now
// reads robots.txt the way a crawler does: group by group.

// Returns [{ agents: ["gptbot"], blanket: true }, ...] — one entry per group.
export function robotsGroups(text) {
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const field = m[1].toLowerCase();
    const value = m[2].trim();
    if (field === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], blanket: false };
        groups.push(cur);
      }
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (field === "disallow" && cur && value === "/") cur.blanket = true;
  }
  return groups;
}

// The crawlers that decide whether the site can be found in search.
export const SEARCH_AGENTS = ["*", "googlebot", "bingbot"];

// { searchBlocked: ["googlebot"], otherBlocked: ["gptbot", ...] }
export function blanketDisallows(text) {
  const blocked = robotsGroups(text).filter((g) => g.blanket).flatMap((g) => g.agents);
  const uniq = [...new Set(blocked)];
  return {
    searchBlocked: uniq.filter((a) => SEARCH_AGENTS.includes(a)),
    otherBlocked: uniq.filter((a) => !SEARCH_AGENTS.includes(a)),
  };
}
