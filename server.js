import express from "express";
import Parser from "rss-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "WorldFeed3D/1.0 (+curated public-feed reader)" }
});
const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL_MS = 5 * 60 * 1000;

const SOURCES = [
  { id: "reddit-world", name: "Reddit · World News", platform: "Reddit", category: "World", url: "https://www.reddit.com/r/worldnews/.rss", region: "Global" },
  { id: "reddit-tech", name: "Reddit · Technology", platform: "Reddit", category: "Technology", url: "https://www.reddit.com/r/technology/.rss", region: "Global" },
  { id: "reddit-science", name: "Reddit · Science", platform: "Reddit", category: "Science", url: "https://www.reddit.com/r/science/.rss", region: "Global" },
  { id: "reddit-art", name: "Reddit · Art", platform: "Reddit", category: "Art & Culture", url: "https://www.reddit.com/r/Art/.rss", region: "Global" },
  { id: "reddit-travel", name: "Reddit · Travel", platform: "Reddit", category: "Travel", url: "https://www.reddit.com/r/travel/.rss", region: "Global" },
  { id: "reddit-gaming", name: "Reddit · Gaming", platform: "Reddit", category: "Gaming", url: "https://www.reddit.com/r/gaming/.rss", region: "Global" },
  { id: "reddit-food", name: "Reddit · Food", platform: "Reddit", category: "Food", url: "https://www.reddit.com/r/food/.rss", region: "Global" },
  { id: "reddit-photography", name: "Reddit · Photography", platform: "Reddit", category: "Photography", url: "https://www.reddit.com/r/photography/.rss", region: "Global" },
  { id: "hn-front", name: "Hacker News", platform: "Hacker News", category: "Technology", url: "https://hnrss.org/frontpage", region: "Global" },
  { id: "devto", name: "DEV Community", platform: "DEV", category: "Developers", url: "https://dev.to/feed", region: "Global" },
  { id: "nasa", name: "NASA", platform: "NASA", category: "Science", url: "https://www.nasa.gov/feed/", region: "United States" },
  { id: "un-news", name: "UN News", platform: "UN News", category: "World", url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml", region: "Global" },
  { id: "arstechnica", name: "Ars Technica", platform: "Ars Technica", category: "Technology", url: "https://feeds.arstechnica.com/arstechnica/index", region: "Global" },
  { id: "the-verge", name: "The Verge", platform: "The Verge", category: "Technology", url: "https://www.theverge.com/rss/index.xml", region: "Global" },
  { id: "smithsonian", name: "Smithsonian Magazine", platform: "Smithsonian", category: "Art & Culture", url: "https://www.smithsonianmag.com/rss/latest_articles/", region: "United States" }
];

let cache = { at: 0, items: [], sources: [] };

function stripHtml(input = "") {
  return String(input).replace(/<script[\\s\\S]*?<\\/script>/gi, " ")
    .replace(/<style[\\s\\S]*?<\\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\\s+/g, " ").trim();
}
function safeUrl(value) {
  try {
    const u = new URL(value);
    return ["http:", "https:"].includes(u.protocol) ? u.toString() : null;
  } catch { return null; }
}
function normalize(item, source) {
  const link = safeUrl(item.link || item.guid);
  if (!link) return null;
  const title = stripHtml(item.title || "Untitled story");
  const description = stripHtml(item.contentSnippet || item.summary || item.content || item.description || "");
  const date = new Date(item.isoDate || item.pubDate || Date.now());
  return {
    id: `${source.id}-${Buffer.from(link).toString("base64url").slice(0, 18)}`,
    title: title.slice(0, 240),
    excerpt: (description || "Open the original source to explore this story.").slice(0, 360),
    url: link,
    source: source.name,
    platform: source.platform,
    category: source.category,
    region: source.region,
    publishedAt: Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString()
  };
}
async function fetchSource(source) {
  try {
    const feed = await parser.parseURL(source.url);
    return {
      source: source.id,
      ok: true,
      items: (feed.items || []).slice(0, 18).map(item => normalize(item, source)).filter(Boolean)
    };
  } catch (error) {
    return { source: source.id, ok: false, error: error.message, items: [] };
  }
}
async function refreshCache(force = false) {
  if (!force && Date.now() - cache.at < CACHE_TTL_MS && cache.items.length) return cache;
  const results = await Promise.all(SOURCES.map(fetchSource));
  const seen = new Set();
  const items = [];
  for (const result of results) {
    for (const item of result.items) {
      const key = item.url.split("#")[0].replace(/\\/$/, "");
      if (!seen.has(key)) { seen.add(key); items.push(item); }
    }
  }
  items.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  cache = {
    at: Date.now(),
    items,
    sources: results.map(r => ({
      id: r.source,
      name: SOURCES.find(s => s.id === r.source)?.name || r.source,
      ok: r.ok,
      count: r.items.length
    }))
  };
  return cache;
}

app.use("/node_modules/three", express.static(path.join(__dirname, "node_modules", "three")));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "world-feed-3d", timestamp: new Date().toISOString() });
});
app.get("/api/sources", (_req, res) => {
  res.json({ sources: SOURCES.map(({ id, name, platform, category, region }) => ({ id, name, platform, category, region })) });
});
app.get("/api/feed", async (req, res) => {
  try {
    const data = await refreshCache(req.query.refresh === "1");
    let items = data.items;
    if (req.query.category) items = items.filter(x => x.category.toLowerCase() === String(req.query.category).toLowerCase());
    if (req.query.platform) items = items.filter(x => x.platform.toLowerCase() === String(req.query.platform).toLowerCase());
    if (req.query.q) {
      const q = String(req.query.q).toLowerCase();
      items = items.filter(x => `${x.title} ${x.excerpt} ${x.source}`.toLowerCase().includes(q));
    }
    res.json({
      updatedAt: new Date(data.at).toISOString(),
      total: items.length,
      sourceCount: SOURCES.length,
      sourcesOnline: data.sources.filter(s => s.ok).length,
      sources: data.sources,
      items
    });
  } catch (error) {
    res.status(503).json({ error: "Feed refresh failed", detail: error.message });
  }
});
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`WORLD FEED 3D listening on port ${PORT}`));
