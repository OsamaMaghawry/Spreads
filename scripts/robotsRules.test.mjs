import { test } from "node:test";
import assert from "node:assert/strict";
import { blanketDisallows } from "./robotsRules.mjs";

const ours = `User-agent: *
Allow: /
Disallow: /mcp
Disallow: /oauth/
Sitemap: https://deltamint.app/sitemap.xml
`;

test("our own robots.txt blocks nobody", () => {
  assert.deepEqual(blanketDisallows(ours), { searchBlocked: [], otherBlocked: [] });
});

test("a blanket Disallow for named AI bots is not a block on search (the 28 Oct false alarm)", () => {
  const managed = `User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
User-agent: CCBot
Disallow: /

` + ours;
  assert.deepEqual(blanketDisallows(managed), {
    searchBlocked: [],
    otherBlocked: ["gptbot", "claudebot", "ccbot"],
  });
});

test("a blanket Disallow for every crawler is still caught", () => {
  assert.deepEqual(blanketDisallows("User-agent: *\nDisallow: /\n").searchBlocked, ["*"]);
});

test("a blanket Disallow for Googlebot is caught", () => {
  const t = "User-agent: Googlebot\nDisallow: /\n\n" + ours;
  assert.deepEqual(blanketDisallows(t).searchBlocked, ["googlebot"]);
});

test("Disallow: /mcp is not a blanket disallow", () => {
  assert.deepEqual(blanketDisallows("User-agent: *\nDisallow: /mcp\n").searchBlocked, []);
});
