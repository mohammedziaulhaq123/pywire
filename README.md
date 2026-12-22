# PyWire

A news wire for Python and AI: core Python, web, data, ML, LLMs and agents, MCP, security, and community. It is laid out like a newspaper front page: a top story, a "Live Wire" list of the newest headlines, a PyPI "Release Radar", sections per topic, search, and three themes (Broadsheet, Terminal, Minimal).

## How it works
- `sources.py`: the RSS/Atom feeds, the default topic for each feed, and the packages tracked in the Release Radar.
- `build.py`: fetches every feed in parallel (standard library only, no dependencies), files each story under a topic using keyword rules, folds near-duplicate headlines into one story with "+N related", and writes `site/data/articles.json` and `site/rss.xml`.
- `site/`: a static front end (`index.html`, `style.css`, `app.js`) that renders the JSON. URLs: `?topic=agents`, `?q=uv`, `?page=2`, `?view=sources`, `?view=releases`.

## Run locally
```bash
python3 build.py
python3 -m http.server -d site 8000   # open http://localhost:8000
```

## Deploy
Push the repo to GitHub, then go to Settings → Pages → Source and choose "GitHub Actions". `.github/workflows/build.yml` rebuilds and redeploys every hour.

To add a source, append it to `SOURCES` in `sources.py`.
