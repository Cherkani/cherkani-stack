import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const catalog = new URL("../docs/learning-catalog.json", import.meta.url);
const feeds = [
  ["OpenAI", "https://openai.com/news/rss.xml"],
  ["CNCF", "https://www.cncf.io/feed/"],
  ["Google Testing", "https://testing.googleblog.com/feeds/posts/default?alt=rss"],
  ["Google Developers", "https://blog.google/technology/developers/rss.xml"],
];

function decode(value = "") {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);|&#x([\da-f]+);|&(amp|lt|gt|quot|apos|nbsp);/gi, (all, dec, hex, named) => {
      if (dec || hex) {
        const n = parseInt(dec || hex, dec ? 10 : 16);
        return n <= 0x10ffff ? String.fromCodePoint(n) : "";
      }
      return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "})[named.toLowerCase()] || all;
    }).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

export function parseFeed(xml, source) {
  const blocks = xml.match(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1>/gi) || [];
  const tag = (block, name) => decode(block.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + name + ">", "i"))?.[1] || "");
  return blocks.flatMap(block => {
    const title = tag(block, "title");
    const date = Date.parse(tag(block, "pubDate") || tag(block, "published") || tag(block, "updated"));
    const atom = [...block.matchAll(/<link\b[^>]*>/gi)].map(m => m[0]).find(link => /href=/i.test(link) && !/rel=["'](?:self|enclosure|edit)["']/i.test(link));
    const href = atom?.match(/href=["']([^"']+)["']/i)?.[1];
    const link = href ? decode(href) : tag(block, "link");
    try {
      const url = new URL(link);
      if (!["https:", "http:"].includes(url.protocol) || !title || !Number.isFinite(date)) return [];
      return [{ source, title, link: url.href, date }];
    } catch { return []; }
  });
}

async function fetchFeed([source, url]) {
  const response = await fetch(url, {signal: AbortSignal.timeout(9000), headers: {"User-Agent":"CherkaniStackBriefing/1.0"}});
  if (!response.ok) throw new Error("HTTP " + response.status);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 2_000_000) { await reader.cancel(); throw new Error("feed too large"); }
    chunks.push(Buffer.from(value));
  }
  return parseFeed(Buffer.concat(chunks).toString("utf8"), source);
}

export function suggestConcepts(items, query) {
  const text = query.toLowerCase();
  return items.map(item => ({item, score: item.keywords.reduce((n, word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return n + (new RegExp("(^|[^a-z0-9])" + escaped + "([^a-z0-9]|$)", "i").test(text) ? 1 : 0);
  }, 0)})).filter(x => x.score > 0).sort((a,b) => b.score - a.score).map(x => x.item);
}

function showConcept(item) {
  console.log("\n" + item.title + " [" + item.id + "]\n" + item.explanation);
  console.log("Where to change: " + item.change);
  console.log("Tradeoff: " + item.tradeoff);
  console.log("Recall: " + item.question);
  console.log("Read: " + item.source);
}

export async function runLearning([action = "list", ...args]) {
  const items = JSON.parse(await readFile(catalog, "utf8"));
  if (action === "list") {
    for (const item of items) console.log(item.id + "  " + item.title);
  } else if (action === "show") {
    const item = items.find(x => x.id === args[0]);
    if (!item) throw new Error("Unknown concept. Run learning list.");
    showConcept(item);
  } else if (action === "suggest") {
    if (!args.length) throw new Error('Usage: learning suggest "task description"');
    const matches = suggestConcepts(items, args.join(" "));
    if (matches.length) showConcept(matches[0]);
    else console.log("No close match. Run learning list to browse concepts.");
  } else throw new Error("Usage: learning list|show ID|suggest \"task description\"");
}

function localBrief() {
  const git = args => spawnSync("git", args, {encoding:"utf8", timeout:5000});
  const root = git(["rev-parse", "--show-toplevel"]);
  console.log("Local briefing · " + new Date().toLocaleDateString());
  if (root.status !== 0) { console.log("Current directory is outside a Git repository."); return; }
  const branch = git(["branch", "--show-current"]);
  const status = git(["status", "--porcelain"]);
  const log = git(["log", "--since=24 hours ago", "--format=%h %s", "-5"]);
  console.log("Repository: " + root.stdout.trim().split(/[\\/]/).pop());
  console.log("Branch: " + (branch.stdout.trim() || "(detached)"));
  console.log("Changed paths: " + (status.status === 0 ? status.stdout.split("\n").filter(Boolean).length : "unavailable"));
  console.log("Recent commits in this checkout:\n" + (log.stdout.trim() || "None in the last 24 hours."));
}

async function newsBrief() {
  const results = await Promise.allSettled(feeds.map(fetchFeed));
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  const items = results.flatMap(r => r.status === "fulfilled" ? r.value : [])
    .filter(x => x.date >= cutoff && x.date <= Date.now() + 3600000).sort((a,b) => b.date - a.date).slice(0, 5);
  console.log("Public engineering headlines · last 48 hours");
  for (const item of items) console.log("- " + item.source + " · " + new Date(item.date).toISOString().slice(0,10) + " · " + item.title + "\n  " + item.link);
  if (!items.length) console.log("No dated headlines found in the available feeds.");
  results.forEach((r,i) => { if (r.status === "rejected") console.log("Unavailable: " + feeds[i][0]); });
  if (results.every(r => r.status === "rejected")) process.exitCode = 2;
}

export async function runBriefing([action] = []) {
  if (action === "local") return localBrief();
  if (action === "news") return newsBrief();
  if (action) throw new Error("Usage: briefing [local|news]");
  if (!stdin.isTTY || !stdout.isTTY) {
    console.log("Would you like a short tech briefing? Run briefing local or briefing news.");
    return;
  }
  const rl = createInterface({input:stdin, output:stdout});
  try {
    if (!/^y(es)?$/i.test((await rl.question("Would you like a short tech briefing? [y/N] ")).trim())) return;
    localBrief();
    if (/^y(es)?$/i.test((await rl.question("Include current public engineering headlines? [y/N] ")).trim())) await newsBrief();
  } finally { rl.close(); }
}
