# WORLD FEED 3D

A responsive, 3D-inspired global discovery website that aggregates curated public RSS feeds into one searchable, filterable and randomizable feed.

## Features

- Responsive desktop, tablet and mobile layout
- Three.js interactive rotating globe with decorative node network
- Curated public sources across world news, technology, science, culture, travel, gaming, food, photography and developer communities
- Random discovery / shuffle
- Search, category and publisher filters
- Source health summary and five-minute server cache
- Original-source links with safe external-link attributes
- No user accounts, tracking SDKs, API keys or database required

## Requirements

- Node.js 20+
- npm
- Internet access for RSS feeds and Google Fonts
- WebGL for the animated 3D globe (the feed still works if WebGL is unavailable)

## Run locally

```bash
npm install
npm start
```

Open http://localhost:3000.

For development with automatic server restart:

```bash
npm run dev
```

## API

- `GET /api/health` — service health
- `GET /api/sources` — curated source catalogue
- `GET /api/feed` — aggregated feed
- `GET /api/feed?refresh=1` — force refresh
- `GET /api/feed?category=Technology` — category filter
- `GET /api/feed?platform=Reddit` — publisher/platform filter
- `GET /api/feed?q=climate` — server-side text search

## Architecture

```text
Browser
  ├── Responsive HTML/CSS interface
  ├── Three.js globe (decorative 3D visualization)
  └── app.js
       └── GET /api/feed
             └── Express API
                  ├── Curated RSS source registry
                  ├── RSS Parser (parallel fetch)
                  ├── Normalization + safe URL validation
                  ├── De-duplication
                  └── 5-minute in-memory cache
```

## Curated source policy

The initial source list is an editable allowlist in `server.js`. It includes public RSS endpoints from Reddit communities, Hacker News, DEV Community, NASA, UN News, Ars Technica, The Verge and Smithsonian Magazine.

RSS availability and terms can change. A source may fail temporarily, block automated requests, change its feed URL, or return no items. The API reports source health rather than pretending every source is always online. Add or remove sources in the `SOURCES` array.

## Production deployment

This repository contains a Node.js backend and static frontend. **GitHub Pages can host only the static files; it cannot run `server.js` or the RSS aggregation API.** To run the complete application, deploy this repository to a host that supports persistent Node.js processes (or use the included Dockerfile). Set `PORT` if required and expose the service over HTTPS.

For a larger audience, replace the in-memory cache with Redis, add request timeouts and per-source concurrency limits, schedule refreshes in a background worker, and persist normalized items in PostgreSQL. Add source-specific rate limits and monitoring.

## Privacy and content

The starter does not require registration or collect personal profile data. Requests to external RSS publishers and Google Fonts reveal normal network metadata to those services.

This is a curated public-feed reader, not a universal social-media firehose. Instagram, Facebook, TikTok and X do not offer unrestricted access to all public posts. This starter intentionally does not bypass logins, platform restrictions, robots rules or API permissions. It displays short feed excerpts and links to original publishers rather than copying full articles.
