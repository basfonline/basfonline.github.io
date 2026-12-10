#!/usr/bin/env python3
"""Adds new sermons from the assembly's YouTube channel to content/messages.json.

GitHub runs this every morning (.github/workflows/update-messages.yml). When it
finds a new video it saves the file, GitHub records the change, and Cloudflare
republishes the site with the new message on the Messages page.

Run it yourself with:  python3 scripts/update_messages.py
Uses only Python's standard library.
"""
import datetime as dt
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MESSAGES = ROOT / "content" / "messages.json"
CONFIG = json.loads((ROOT / "content" / "site.json").read_text())
FEED = f"https://www.youtube.com/feeds/videos.xml?channel_id={CONFIG['youtube_channel_id']}"
KEEP = 150   # how many messages to keep on the site

NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
# e.g.  "Never-ending Love" - Bro. Daniel Pidugu - BASF Saturday Message November 28, 2026
TITLE = re.compile(
    r'^\s*["“”]?(?P<title>.+?)["“”]?\s+-\s+(?P<speaker>(?:Bro|Brother|Dr|Pastor|Evangelist|Sis|Sister)\.?\s.+?)\s+-\s+'
    r'BASF\s+(?P<day>Sunday|Saturday|Wednesday|Special|Youth|[A-Za-z]+)\s+Message\s+(?P<date>[A-Za-z]+\s+\d{1,2},\s*\d{4})\s*$',
    re.I)


def parse_entry(entry):
    vid = entry.findtext("yt:videoId", namespaces=NS)
    raw = (entry.findtext("a:title", namespaces=NS) or "").strip()
    published = (entry.findtext("a:published", namespaces=NS) or "")[:10]
    m = TITLE.match(raw)
    if m:
        when = dt.datetime.strptime(re.sub(r"\s+", " ", m["date"]), "%B %d, %Y").date()
        title, speaker, day = m["title"].strip(), m["speaker"].strip(), m["day"].capitalize()
    else:   # a video titled differently: keep it, using YouTube's own date
        when = dt.date.fromisoformat(published) if published else dt.date.today()
        quoted = re.search(r'["“](.+?)["”]', raw)   # use the part in quotes, if there is one
        title, speaker, day = (quoted[1] if quoted else raw).strip('"“” '), "", when.strftime("%A")
    # A sermon's YouTube title starts with its name in quotes; other videos (a Sunday School
    # showcase, say) don't, and the Home page never features them
    sermon = raw[:1] in '"“”'
    return {"id": vid, "title": title, "speaker": speaker, "day": day,
            "date": when.strftime("%b %-d, %Y"), "dur": "", "published": when.isoformat(), "sermon": sermon}


def main(feed_text=None):
    if feed_text is None:
        req = urllib.request.Request(FEED, headers={"User-Agent": "believers-assembly-website/1.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            feed_text = r.read().decode("utf-8")
    entries = ET.fromstring(feed_text).findall("a:entry", NS)
    current = json.loads(MESSAGES.read_text())
    known = {m["id"] for m in current}
    new = [parse_entry(e) for e in entries]
    new = [m for m in new if m["id"] and m["id"] not in known]
    if not new:
        print("No new messages.")
        return 0
    merged = sorted(current + new, key=lambda m: m.get("published", ""), reverse=True)[:KEEP]
    MESSAGES.write_text(json.dumps(merged, indent=2, ensure_ascii=False) + "\n")
    for m in new:
        print(f"Added: {m['title']} ({m['speaker'] or 'speaker not in title'}, {m['date']})")
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1]).read_text() if len(sys.argv) > 1 else None))
