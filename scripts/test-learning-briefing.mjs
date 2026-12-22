import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseFeed, suggestConcepts } from "../bin/learning-briefing.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const items = JSON.parse(await readFile(new URL("../docs/learning-catalog.json", import.meta.url), "utf8"));
assert.equal(new Set(items.map(x => x.id)).size, items.length);
for (const item of items) {
  for (const key of ["id", "title", "explanation", "change", "tradeoff", "question"]) assert.ok(item[key]);
  assert.equal(new URL(item.source).protocol, "https:");
  assert.ok(item.keywords.length);
}
assert.equal(suggestConcepts(items, "slow query indexing")[0].id, "indexing");
assert.equal(suggestConcepts(items, "Redis cache TTL")[0].id, "cache");
assert.equal(suggestConcepts(items, "a picnic").length, 0);
const rss = '<rss><item><title>A &amp; B</title><link>https://example.com/a</link><pubDate>Mon, 21 Dec 2026 09:00:00 GMT</pubDate></item></rss>';
assert.equal(parseFeed(rss, "test")[0].title, "A & B");
const atom = '<feed><entry><title><![CDATA[New work]]></title><link rel="self" href="https://example.com/feed"/><link href="https://example.com/post"/><updated>2026-12-21T09:00:00Z</updated></entry></feed>';
assert.equal(parseFeed(atom, "test")[0].link, "https://example.com/post");
assert.equal(parseFeed(rss.replace("https://example.com/a", "javascript:alert(1)"), "test").length, 0);
const cli = (...args) => spawnSync(process.execPath, ["bin/cherkani-stack.mjs", ...args], {cwd:root, encoding:"utf8"});
assert.equal(cli("learning", "show", "cache").status, 0);
assert.equal(cli("learning", "show", "missing").status, 1);
assert.match(cli("briefing").stdout, /Would you like/);
assert.match(cli("briefing", "local").stdout, /Local briefing/);
console.log("learning and briefing checks passed");
