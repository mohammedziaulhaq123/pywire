#!/usr/bin/env python3
"""PyWire builder: fetch feeds, classify, cluster duplicates, write static data.

Standard library only. Usage:  python3 build.py   (writes into ./site)
"""
from __future__ import annotations

import concurrent.futures as cf
import email.utils
import html
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

from sources import RELEASE_PACKAGES, SOURCES, TOPICS

ROOT = Path(__file__).parent
OUT = ROOT / "site"
UA = "PyWire/1.0 (+feed aggregator)"
MAX_PER_SOURCE = 15
ATOM = "{http://www.w3.org/2005/Atom}"

# Keyword rules that re-file a story regardless of its source's default topic.
RULES = [
    ("mcp", r"\bMCP\b|model context protocol"),
    ("security", r"\bCVE-\d|vulnerab|security (release|advisory|fix)|malware|supply[- ]chain|typosquat|exploit"),
    ("agents", r"\b(agent|agents|agentic|LLM|LLMs|RAG|prompt|Claude|GPT|Gemini|chatbot)\b"),
    ("web", r"\b(Django|FastAPI|Flask|Starlette|HTMX|Litestar)\b"),
    ("data", r"\b(pandas|Polars|NumPy|Jupyter|DuckDB|dataframe|Arrow|SciPy|matplotlib)\b"),
]


def fetch(url: str, timeout: int = 20) -> bytes | None:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except Exception as exc:  # noqa: BLE001 - one bad feed must not stop the build
        print(f"  ! {url}: {exc}")
        return None


def strip_html(s: str | None, limit: int = 260) -> str:
    s = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", s or "", flags=re.S | re.I)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s))
    s = re.sub(r"\s+", " ", s).strip()
    return s if len(s) <= limit else s[: limit].rsplit(" ", 1)[0] + "…"


def parse_date(s: str | None) -> datetime | None:
    if not s:
        return None
    s = s.strip()
    try:
        d = email.utils.parsedate_to_datetime(s)
    except (TypeError, ValueError):
        try:
            d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except ValueError:
            return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def text(el, *tags) -> str | None:
    for t in tags:
        found = el.find(t)
        if found is not None and (found.text or "").strip():
            return found.text
    return None


def parse_feed(raw: bytes) -> list[dict]:
    root = ET.fromstring(raw)
    items = []
    if root.tag == f"{ATOM}feed":
        for e in root.findall(f"{ATOM}entry"):
            link = next((l.get("href") for l in e.findall(f"{ATOM}link")
                         if l.get("rel", "alternate") == "alternate"), None)
            items.append({
                "title": text(e, f"{ATOM}title"),
                "url": link,
                "summary": text(e, f"{ATOM}summary", f"{ATOM}content"),
                "date": text(e, f"{ATOM}published", f"{ATOM}updated"),
            })
    else:
        for e in root.iter("item"):
            items.append({
                "title": text(e, "title"),
                "url": text(e, "link", "guid"),
                "summary": text(e, "description", "{http://purl.org/rss/1.0/modules/content/}encoded"),
                "date": text(e, "pubDate", "{http://purl.org/dc/elements/1.1/}date"),
            })
    return items


def classify(title: str, summary: str, default: str) -> str:
    hay = f"{title} {summary[:200]}"
    for topic, pattern in RULES:
        if re.search(pattern, hay, re.I):
            # Don't pull AI sources into "web"/"data" on a passing mention.
            if default in ("ai", "agents") and topic in ("web", "data"):
                continue
            return topic
    return default


def fetch_source(src: dict) -> tuple[dict, list[dict]]:
    raw = fetch(src["url"])
    if not raw:
        return src, []
    try:
        entries = parse_feed(raw)
    except ET.ParseError as exc:
        print(f"  ! {src['name']}: parse error {exc}")
        return src, []
    out = []
    for e in entries[:MAX_PER_SOURCE]:
        d = parse_date(e["date"])
        if not (e["title"] and e["url"] and d):
            continue
        title = strip_html(e["title"], 200)
        summary = strip_html(e["summary"])
        is_release = src["url"].endswith("releases.atom")
        if is_release and not title.lower().startswith(src["name"].lower()):
            title = f"{src['name']} {title}"
        out.append({
            "title": title,
            "url": e["url"].strip(),
            "summary": summary,
            "source": src["name"],
            # Release notes mention everything; keep them in their source's section.
            "topic": src["topic"] if is_release else classify(title, summary, src["topic"]),
            "published": d.astimezone(timezone.utc).isoformat(),
        })
    return src, out


def fetch_release(pkg: str) -> dict | None:
    raw = fetch(f"https://pypi.org/rss/project/{pkg}/releases.xml")
    if not raw:
        return None
    try:
        item = next(ET.fromstring(raw).iter("item"))
    except (ET.ParseError, StopIteration):
        return None
    d = parse_date(text(item, "pubDate"))
    return {
        "package": pkg,
        "version": (text(item, "title") or "").strip(),
        "url": f"https://pypi.org/project/{pkg}/",
        "published": d.isoformat() if d else None,
    }


def tokens(title: str) -> set[str]:
    stop = {"the", "a", "an", "and", "of", "for", "to", "in", "on", "with", "is", "now", "available"}
    return {w for w in re.findall(r"[a-z0-9.]+", title.lower()) if w not in stop and len(w) > 1}


def cluster(articles: list[dict]) -> list[dict]:
    """Fold near-duplicate headlines into one story with 'also covered by' links."""
    kept: list[dict] = []
    for a in articles:  # newest first
        t = tokens(a["title"])
        for k in kept:
            kt = k["_tok"]
            if t and kt and len(t & kt) / len(t | kt) >= 0.6 and k["source"] != a["source"]:
                k["related"].append({"title": a["title"], "url": a["url"], "source": a["source"]})
                break
        else:
            a["_tok"], a["related"] = t, []
            kept.append(a)
    for k in kept:
        del k["_tok"]
    return kept


def rss(articles: list[dict], now: datetime) -> str:
    def esc(s):
        return html.escape(s or "", quote=True)
    items = "\n".join(
        f"<item><title>{esc(a['title'])}</title><link>{esc(a['url'])}</link>"
        f"<guid isPermaLink=\"true\">{esc(a['url'])}</guid>"
        f"<category>{esc(TOPICS[a['topic']])}</category>"
        f"<description>{esc(a['summary'])}</description>"
        f"<pubDate>{email.utils.format_datetime(datetime.fromisoformat(a['published']))}</pubDate></item>"
        for a in articles[:60]
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'
        "<title>PyWire</title><link>https://thepywire.dev/</link>"
        "<description>The Python &amp; AI news wire</description>"
        f"<lastBuildDate>{email.utils.format_datetime(now)}</lastBuildDate>\n{items}\n</channel></rss>\n"
    )


def main() -> None:
    now = datetime.now(timezone.utc)
    print(f"Fetching {len(SOURCES)} sources and {len(RELEASE_PACKAGES)} packages…")
    with cf.ThreadPoolExecutor(max_workers=16) as pool:
        feed_results = list(pool.map(fetch_source, SOURCES))
        releases = [r for r in pool.map(fetch_release, RELEASE_PACKAGES) if r]

    articles, health = [], []
    for src, items in feed_results:
        health.append({"name": src["name"], "url": src["url"], "topic": src["topic"],
                       "live": bool(items), "count": len(items)})
        articles.extend(items)

    seen, unique = set(), []
    for a in sorted(articles, key=lambda a: a["published"], reverse=True):
        if a["url"] not in seen and a["published"] <= now.isoformat():
            seen.add(a["url"])
            unique.append(a)
    stories = cluster(unique)
    for i, s in enumerate(stories):
        s["id"] = i + 1
    releases.sort(key=lambda r: r["published"] or "", reverse=True)

    data = {
        "generated": now.isoformat(),
        "topics": TOPICS,
        "sources": health,
        "releases": releases,
        "articles": stories,
    }
    OUT.joinpath("data").mkdir(parents=True, exist_ok=True)
    OUT.joinpath("data/articles.json").write_text(json.dumps(data, indent=1, ensure_ascii=False))
    OUT.joinpath("rss.xml").write_text(rss(stories, now))
    live = sum(h["live"] for h in health)
    print(f"Done: {len(stories)} stories, {len(releases)} releases, {live}/{len(health)} sources live.")


if __name__ == "__main__":
    main()
