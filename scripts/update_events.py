"""Copy the church's Google Calendar into content/events.json for the Home page's "Happening this week".

Runs every morning on GitHub (.github/workflows/update-events.yml). It does nothing until a calendar
address is pasted into content/site.json as "google_calendar_ics" (Google Calendar > the calendar's
Settings > Integrate calendar > Public address in iCal format; the calendar must be public).

Needs: pip install icalendar recurring-ical-events

    python3 scripts/update_events.py                 # read the address from content/site.json
    python3 scripts/update_events.py path/to/file.ics   # or test with a saved calendar file
"""
import datetime as dt
import html
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "content" / "events.json"
TZ = ZoneInfo("America/New_York")
DAYS_AHEAD = 60   # the site shows seven days; a longer window keeps the page right between daily runs


def read_calendar():
    if len(sys.argv) > 1:
        return Path(sys.argv[1]).read_bytes()
    url = json.loads((ROOT / "content" / "site.json").read_text()).get("google_calendar_ics", "").strip()
    if not url:
        print("No Google Calendar connected yet (google_calendar_ics is empty). Nothing to do.")
        sys.exit(0)
    req = urllib.request.Request(url, headers={"User-Agent": "BASF website calendar sync"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def place_and_details(location):
    """Zoom meetings get 'Contact for details' (the Zoom link is never put on the website);
    real addresses get a directions link."""
    loc = (location or "").strip()
    if not loc:
        return "", "", ""
    if "zoom" in loc.lower():
        return "Zoom", "contact", ""
    short = ", ".join(loc.split(", ")[:2])            # "6565 Stirling Rd, Davie"
    maps = "https://www.google.com/maps/dir/?api=1&destination=" + urllib.parse.quote_plus(loc)
    return short, "directions", maps


PRIVATE = re.compile(r"zoom|meeting id|passcode|password|pwd|dial|\+1 ?\d", re.I)

def blurb(description):
    """The first sentences of the event's description, for its Home page card. Links, and any line
    that looks like Zoom or dial-in details, are left out so they never appear on the website."""
    text = re.sub(r"<br\s*/?>|</p>|</li>", "\n", str(description or ""), flags=re.I)
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    keep = []
    for ln in text.splitlines():
        if PRIVATE.search(ln):
            continue
        bare = re.sub(r"https?://\S+|www\.\S+", "", ln).strip()
        if bare != ln.strip() and len(bare.split()) < 5:    # "More at <link>" means nothing without the link
            continue
        if bare:
            keep.append(bare)
    text = " ".join(keep)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > 180:
        text = text[:180].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return text


def main():
    import icalendar
    import recurring_ical_events

    cal = icalendar.Calendar.from_ical(read_calendar())
    today = dt.datetime.now(TZ).date()
    start, end = today - dt.timedelta(days=1), today + dt.timedelta(days=DAYS_AHEAD)
    events = []
    for ev in recurring_ical_events.of(cal).between(start, end):
        if str(ev.get("STATUS", "")).upper() == "CANCELLED":
            continue
        s, e = ev.get("DTSTART").dt, ev.get("DTEND").dt if ev.get("DTEND") else None
        all_day = not isinstance(s, dt.datetime)
        if all_day:
            s = dt.datetime.combine(s, dt.time(0, 0), TZ)
            e = None
        else:
            s = (s if s.tzinfo else s.replace(tzinfo=TZ)).astimezone(TZ)
            e = (e if e.tzinfo else e.replace(tzinfo=TZ)).astimezone(TZ) if isinstance(e, dt.datetime) else None
        where, details, link = place_and_details(str(ev.get("LOCATION", "")))
        item = {"title": str(ev.get("SUMMARY", "Event")).strip(), "start": s.isoformat(), "where": where}
        if e: item["end"] = e.isoformat()
        about = blurb(ev.get("DESCRIPTION"))
        if about: item["blurb"] = about
        if all_day: item["allDay"] = True
        if details: item["details"] = details
        if link: item["link"] = link
        if details == "contact": item["topic"] = "zoom"
        events.append(item)
    events.sort(key=lambda x: x["start"])

    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    data = {"_read_me": old.get("_read_me", ""), "source": "google",
            "updated": dt.datetime.now(TZ).isoformat(timespec="minutes"), "events": events}
    if old.get("source") == "google" and old.get("events") == events:
        print(f"No calendar changes ({len(events)} events).")
        return
    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print(f"Saved {len(events)} events from Google Calendar.")


if __name__ == "__main__":
    main()
