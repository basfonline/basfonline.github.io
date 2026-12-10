#!/usr/bin/env python3
"""Builds the Believers Assembly of South Florida website.

  python3 build.py           build the site into dist/ and a one-file preview into preview/
  python3 build.py --serve   build, then preview it at http://localhost:8080

No packages to install: this uses only Python's standard library."""
import datetime as dt, hashlib, json, os, re, shutil
from html import escape as html_escape
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
CONTENT = ROOT / "content"
STATIC = ROOT / "static"
VIDEO_DIR = ROOT / "assets" / "video"
DIST = ROOT / "dist"          # the website that gets published
PREVIEW = ROOT / "preview"    # one-file preview to share for feedback
CONFIG = json.loads((CONTENT / "site.json").read_text())
# Where the site is hosted. "cloudflare" (the default) sends contact-form messages through worker/index.js.
# "github-pages" is the free github.io copy: no server, so the form opens the visitor's email app,
# and search engines are asked to skip it so Google keeps pointing at the church domain.
HOST = os.environ.get("SITE_HOST", "cloudflare")

CSS = (SRC / "site.css").read_text()
JS = (SRC / "site.js").read_text()

EMAIL = CONFIG["contact_email"]
YT = f"https://www.youtube.com/channel/{CONFIG['youtube_channel_id']}"
DIRS = "https://www.google.com/maps/dir/?api=1&amp;destination=6565+Stirling+Rd+Davie+FL+33314"
MAP = "https://www.google.com/maps?q=6565+Stirling+Rd,+Davie,+FL+33314&amp;z=15&amp;output=embed"

IMG = {   # To use your own photo: put it in static/photos/ and write "photos/name.jpg" instead of the id
    "bread": "1520629716099-d147346eb224",      # bread and cup on linen
    "kerala": "1593693411515-c20261bcad6e",     # houseboat on Kerala backwaters
    "friends": "1511632765486-a01980e01a18",    # friends, arms around shoulders, sunset
    "girls": "1663162550932-f67b561e656f",      # two young women reading Bibles on grass
    "child": "1745162829464-c3487261f90d",      # child reading the Bible
    "manhands": "1437603568260-1950d3ca6eab",   # man's hands on an open Bible
    "woman": "1475938476802-32a7e851dad1",      # woman praying
    "praygroup": "1609234656388-0ff363383899",  # group praying, arms around each other
    "hymns": "1536777525605-e146b6cef617",      # 'Hymns of Faith' hymnal
    "palms": "1572268725773-9a8a8af24e27",      # palm trees from below
    "benches": "1761671595934-4737d86dba1f",    # quiet room, people praying on benches (B&W)
    "holybible": "1600019246742-3b66977db044",  # hands holding a Holy Bible
    "openbible": "1504052434569-70ad5836ab65",  # open Bible in hand
    "family": "1762158007944-81c9db8df85f",     # families and small children in a meeting room
    "handsbible": "1645620549807-0aea79c18482", # two people praying over a Bible
}

def u(key, w=1400):
    """Photo address. Stock photos are Unsplash ids; your own photos go in static/photos/
    and are written here as "photos/your-file.jpg"."""
    v = IMG[key]
    if v.startswith("photos/"):
        return "/" + v
    return f"https://images.unsplash.com/photo-{v}?auto=format&amp;fit=crop&amp;w={w}&amp;q=72"

def im(key, w, alt, eager=False, cls=""):
    c = f' class="{cls}"' if cls else ""
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return f'<img{c} src="{u(key, w)}" alt="{alt}" {load} decoding="async">'

# ---------- icons ----------
ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
CHEV = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5l15 8.5-15 8.5z" fill="currentColor"/></svg>'
PLAYC = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.2 6.6l5 3.4-5 3.4z" fill="currentColor"/></svg>'
CAL = '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2" y="3.5" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 7.5h14M6 2v3M12 2v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
CLOSE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
PLUS = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1v10M1 6h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
YTI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3z" fill="currentColor"/></svg>'
MAIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
SEARCH = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13 13l5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
TOGGLE = ('<svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor"/></svg>'
          '<svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>')
PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.2s-6.6-5.7-6.6-11.1a6.6 6.6 0 0 1 13.2 0c0 5.4-6.6 11.1-6.6 11.1z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="10.1" r="2.3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'
CROSS = '<svg viewBox="0 0 20 30" aria-hidden="true"><path d="M8 0h4v8h8v4h-8v18H8V12H0V8h8z" fill="currentColor"/></svg>'
DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
CHEVR = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
LOGO = ('<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20.5" fill="none" stroke="currentColor" stroke-width="1.5"/>'
        '<path d="M13.4 30.2a8.6 8.6 0 0 1 17.2 0" fill="none" stroke="#F0B23C" stroke-width="2.2"/>'
        '<path d="M8.8 30.2h26.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
        '<path d="M22 9.4v20.8M16.6 14.8h10.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
        '<path d="M14.5 34h15M18.5 37.2h7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".55"/></svg>')

# The church's logo (src/brand): the cross in its frame with "Est. 1990", and the name in three lines.
# Drawn in the current text colour, so it is white on the dark header and black on light pages.
BRAND = SRC / "brand"
LOGO = ('<svg class="brand-svg" viewBox="0 0 1766 634" fill="currentColor" aria-hidden="true" focusable="false">'
        + (BRAND / "logo-lockup.svgpart").read_text().strip() + '</svg>')
LOGO_MARK = (BRAND / "logo-mark.svgpart").read_text().strip()

def WORDMARK(open_=False):
    """BASF wordmark. In the header, B A S F rolls up and away as the page scrolls, and the full name
    rolls up into its place, word by word (and back again at the top). Elsewhere it is the full name."""
    if open_:
        return '<span class="lw open" aria-hidden="true">Believers Assembly of South Florida</span>'
    a = "".join(f'<i style="--i:{n}">{c}</i>' for n, c in enumerate("BASF"))
    b = "".join(f'<i style="--i:{n}">{w}</i>' for n, w in enumerate("Believers Assembly of South Florida".split()))
    return f'<span class="wmr" aria-hidden="true"><span class="wmr-a">{a}</span><span class="wmr-b">{b}</span></span>'

def L(slug):
    return "/" if slug == "home" else f"/{slug}"

LIVE = ["home"] + [p for p in CONFIG.get("pages_live", []) if p != "home"]   # pages on the site, in menu order
LABELS = {"home": "Home", "about": "Our Church", "leaders": "Our Leaders", "beliefs": "Our Beliefs",
          "new-here": "I’m New", "meetings": "Meetings", "ministries": "Ministries", "watch": "Messages",
          "gospel": "The Gospel", "contact": "Contact"}

def live(slug):
    return slug in LIVE

ABOUT_GROUP = [p for p in ("about", "leaders", "beliefs") if live(p)]   # shown together under "About"
OTHER_LIVE = [p for p in LIVE if p not in ABOUT_GROUP and p not in ("home", "ministries")]  # the logo is the way home

# Ministries: one page per group (Kids and Youth, Prayer and Fellowship); the menu lists every ministry
# and jumps straight to it, and each page ends with a link to the other group
MINISTRIES = json.loads((CONTENT / "ministries.json").read_text())
MIN_GROUPS = MINISTRIES["groups"] if "ministries" in LIVE else []
LIVE += [g["id"] for g in MIN_GROUPS]

def min_meeting(m):
    return CONFIG["meetings"].get(m.get("meeting", ""), {})

def min_when(m):
    """The short line under a ministry's name in the menu: the "when" written for it, or its day and time."""
    mt = min_meeting(m)
    return m.get("when") or (f'{days_label(mt["days"])}, {clock(mt["time"])}' if mt else "")

def kidz(name):
    """Playful names (read aloud, and copied, as the plain word): "Kidz" as bright, crooked blocks, one letter at a time,
    "Vacation" in serif italic like a postcard, on a hand-drawn sunset-orange wave,
    and "Youth" in black-and-gold varsity letters with a bandaid stuck on."""
    if "Kidz" in name:
        letters = "".join(f"<i>{c}</i>" for c in "Kidz")
        name = name.replace("Kidz", f'<span class="kz" role="img" aria-label="Kidz">{letters}</span>', 1)
    if "Vacation" in name:
        wave = ('<svg class="vac-w" viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">'
                '<path pathLength="1" d="M3 9C15 3 25 3 36 8S58 13 70 8 94 2 117 7"/></svg>')
        name = name.replace("Vacation", f'<span class="vac" role="img" aria-label="Vacation">Vacation{wave}</span>', 1)
    if "Youth" in name:
        aid = ('<svg class="yv-aid" viewBox="0 0 44 16" aria-hidden="true"><rect x="1" y="1" width="42" height="14" rx="7" fill="#EDC096" stroke="#C98E5E" stroke-width="1"/>'
               '<rect x="15" y="3" width="14" height="10" rx="2" fill="#F7DCC0"/>'
               '<g fill="#C98E5E"><circle cx="7" cy="6" r=".9"/><circle cx="10" cy="10" r=".9"/><circle cx="7" cy="10" r=".9"/><circle cx="10" cy="6" r=".9"/>'
               '<circle cx="34" cy="6" r=".9"/><circle cx="37" cy="10" r=".9"/><circle cx="34" cy="10" r=".9"/><circle cx="37" cy="6" r=".9"/></g></svg>')
        name = name.replace("Youth", f'<span class="yv" role="img" aria-label="Youth">Youth{aid}</span>', 1)
    return name

DESCS = {"about": "How our assembly came to be", "leaders": "How the assembly is cared for",
         "beliefs": "What we hold from Scripture"}

def contact_base():
    """Where "Contact us for details" goes: the Contact page once it is live, or an email until then."""
    return L("contact") if live("contact") else f"mailto:{CONFIG['contact_email']}"

def contact_href(topic, subject):
    if live("contact"):
        return f"{L('contact')}?topic={topic}"
    return f"mailto:{CONFIG['contact_email']}?subject=" + subject.replace(" ", "%20").replace("&", "%26")

IM_NEW = L("new-here") if live("new-here") else L("home") + "#first-sunday"

def acc(title, body, ref="", open_=False):
    r = f'<span class="acc-ref">{ref}</span>' if ref else ""
    o = " open" if open_ else ""
    return (f'<details class="acc"{o}><summary><span class="acc-t">{title}</span>{r}'
            f'<span class="acc-i" aria-hidden="true">{PLUS}</span></summary><div class="acc-b">{body}</div></details>')

# ---------- messages (from the assembly's YouTube channel, Nov 2026) ----------
MESSAGES = sorted(json.loads((CONTENT / "messages.json").read_text()), key=lambda m: m.get("published", ""), reverse=True)
# Sermons only: their YouTube titles start with the message's name in quotes. Other videos (a Sunday School
# showcase, say) stay on the channel but are never the one featured on the Home page.
SERMONS = [m for m in MESSAGES if m.get("sermon", bool(m.get("speaker")))] or MESSAGES
THEMER = '<div class="themer"><div class="themer-panel" role="group" aria-label="Color theme"><p>Try a color theme</p><button class="themer-opt" data-theme="gold" aria-pressed="true"><span class="sw" aria-hidden="true"><i style="background:#000"></i><i style="background:#F0B23C"></i><i style="background:#F1F0EC"></i></span><b>Black &amp; Gold</b><small>Cinematic, like NYICA and Bethel</small></button><button class="themer-opt" data-theme="midnight" aria-pressed="false"><span class="sw" aria-hidden="true"><i style="background:#0C1A2B"></i><i style="background:#C9A45C"></i><i style="background:#EFEBE2"></i></span><b>Midnight &amp; Brass</b><small>Deep navy with warm brass, classic and calm</small></button><button class="themer-opt" data-theme="kasavu" aria-pressed="false"><span class="sw" aria-hidden="true"><i style="background:#3A0E13"></i><i style="background:#D4A23C"></i><i style="background:#F4ECDD"></i></span><b>Kasavu</b><small>Kerala cream and gold, with deep maroon</small></button><button class="themer-opt" data-theme="palm" aria-pressed="false"><span class="sw" aria-hidden="true"><i style="background:#0B2B25"></i><i style="background:#FF7F5C"></i><i style="background:#EDF2EE"></i></span><b>Palm &amp; Coral</b><small>South Florida palm green with sunset coral</small></button><button class="themer-opt" data-theme="morning" aria-pressed="false"><span class="sw" aria-hidden="true"><i style="background:#1D3352"></i><i style="background:#FFDA7E"></i><i style="background:#B7D1E6"></i></span><b>Morning Light</b><small>Soft colors on warm white, like the Quaker School</small></button></div><button class="themer-btn" aria-expanded="false"><span class="sw" aria-hidden="true"><i style="background:#000"></i><i style="background:#0C1A2B"></i><i style="background:#3A0E13"></i><i style="background:#0B2B25"></i><i style="background:#1D3352"></i></span><span>Colors: <span data-theme-name>Black &amp; Gold</span></span></button></div>'
EVENTS = json.loads((CONTENT / "events.json").read_text()) if (CONTENT / "events.json").exists() else {"source": "manual", "events": []}
def photo(v, w=900):
    """Photo address for the Home page event cards: "photos/your-file.jpg", or a name from IMG above."""
    if v.startswith("photos/"):
        return "/" + v
    return f"https://images.unsplash.com/photo-{IMG.get(v, v)}?auto=format&fit=crop&w={w}&q=72"
CHURCH_PHOTO = {"img": "/photos/worship-davie-900.jpg", "alt": "The congregation standing in worship at BASF Davie"}
def name_key(t):
    return re.sub(r"\s+", " ", t.replace("’", "'").lower()).strip()
EVENTS_JS = "window.BASF_EVENTS=" + json.dumps({
    "source": EVENTS.get("source", "manual"), "events": EVENTS.get("events", []),
    "photos": {name_key(t): {"img": photo(v), "alt": t} for t, v in CONFIG.get("event_photos", {}).items()},
    "fallback": CHURCH_PHOTO}, ensure_ascii=False)
MSG_JS = "window.BASF_MESSAGES=" + json.dumps(
    [{k: m.get(k, "") for k in ("id", "title", "speaker", "day", "date", "dur")} for m in MESSAGES],
    ensure_ascii=False) + ";"

# ---------- shared chrome ----------
def header(page, group):
    def cur(slug):
        return ' aria-current="page"' if slug == page else ""
    def act(g):
        return " active" if g == group else ""
    return f'''
<header class="hdr">
  <div class="hdr-in">
    <a class="logo brand" href="{L('home')}" aria-label="Believers Assembly of South Florida, home">{LOGO}</a>
    <nav aria-label="Main" class="hdr-nav">
      <ul class="nav">
        {f'''<li class="nav-item has-mega">
          <button class="nav-link{act('about')}" data-group="about" aria-expanded="false" aria-controls="mega-about">About {CHEV}</button>
          <div class="mega mega-r" id="mega-about">
            <ul>{"".join(f'<li><a href="{L(p)}" data-nav="{p}"{cur(p)}>{LABELS[p]}<span>{DESCS[p]}</span></a></li>' for p in ABOUT_GROUP)}</ul>
          </div>
        </li>''' if ABOUT_GROUP else ""}
        {f'''<li class="nav-item has-mega">
          <button class="nav-link{act('ministries')}" data-group="ministries" aria-expanded="false" aria-controls="mega-ministries">Ministries {CHEV}</button>
          <div class="mega mega-r mega-m" id="mega-ministries">
            {"".join(f'<div><h4><a href="{L(g["id"])}">{g["name"]}</a></h4><ul>' + "".join(f'<li><a href="{L(g["id"])}#{m["id"]}">{kidz(m["name"])}<span>{min_when(m)}</span></a></li>' for m in g["list"]) + '</ul></div>' for g in MIN_GROUPS)}
          </div>
        </li>''' if MIN_GROUPS else ""}
        {"".join(f'<li class="nav-item"><a class="nav-link" href="{L(p)}" data-nav="{p}"{cur(p)}>{LABELS[p]}</a></li>' for p in OTHER_LIVE)}
      </ul>
    </nav>
    <div class="hdr-cta">
      <a class="btn btn-gold btn-sm" href="{IM_NEW}">I’m New</a>
      <button class="burger" aria-expanded="false" aria-controls="mnav"><span>Menu</span><i aria-hidden="true"><b></b><b></b></i><span class="sr-only">Open menu</span></button>
    </div>
  </div>
</header>
<div class="mnav" id="mnav" aria-hidden="true" role="dialog" aria-label="Menu">
  <div class="mnav-top"><a class="logo brand" href="{L('home')}" aria-label="Believers Assembly of South Florida, home">{LOGO}</a><button class="mnav-x" aria-label="Close menu">{CLOSE}</button></div>
  <div class="mnav-body">
    <nav class="mnav-big" aria-label="Main">{f'''<button class="mnav-acc" type="button" aria-expanded="false" aria-controls="mnav-about">About {CHEV}</button>
      <div class="mnav-sub" id="mnav-about"><div inert>{"".join(f'<a href="{L(p)}">{LABELS[p]}</a>' for p in ABOUT_GROUP)}</div></div>''' if ABOUT_GROUP else ""}{f'''<button class="mnav-acc" type="button" aria-expanded="false" aria-controls="mnav-ministries">Ministries {CHEV}</button>
      <div class="mnav-sub mnav-sub-m" id="mnav-ministries"><div inert>{"".join(f'<a class="mnav-h" href="{L(g["id"])}">{g["name"]}</a>' + "".join(f'<a href="{L(g["id"])}#{m["id"]}">{kidz(m["name"])}</a>' for m in g["list"]) for g in MIN_GROUPS)}</div></div>''' if MIN_GROUPS else ""}{"".join(f'<a href="{L(p)}">{LABELS[p]}</a>' for p in OTHER_LIVE)}</nav>
    <div class="mnav-visit">
      <a class="btn btn-gold" href="{IM_NEW}">I’m New</a>
      <p class="mnav-times"><b>Sundays</b><span>⟦SS⟧ Sunday School</span><span>⟦BB⟧ Worship</span></p>
      <a class="mnav-addr" href="{DIRS}" target="_blank" rel="noopener">6565 Stirling Rd, Davie</a>
    </div>
    <div class="social"><a href="{YT}" target="_blank" rel="noopener" aria-label="YouTube">{YTI}</a><a href="mailto:{EMAIL}" aria-label="Email">{MAIL}</a></div>
  </div>
</div>'''

def footer():
    return f'''
<footer class="ftr">
  <div class="ftr-snow" aria-hidden="true"></div>
  <div class="wrap">
    <div class="ftr-top">
      <div class="ftr-visit">
        <p>6565 Stirling Rd<br>Davie, FL 33314</p>
        <p>Sundays from ⟦SS⟧</p>
        <a href="{DIRS}" target="_blank" rel="noopener">Get directions</a>
      </div>
{f'      <nav class="ftr-links" aria-label="Footer">{"".join(f"<a href=\"{L(p)}\">{LABELS[p]}</a>" for p in OTHER_LIVE)}</nav>' if OTHER_LIVE else ""}
      <div class="social ftr-social"><a href="{YT}" target="_blank" rel="noopener" aria-label="YouTube">{YTI}</a><a href="mailto:{EMAIL}" aria-label="Email the assembly">{MAIL}</a></div>
    </div>
    <div class="ftr-mark"><svg viewBox="0 -9 1000 66" role="img" aria-label="Believers Assembly of South Florida"><text x="0" y="47" font-size="59" textLength="1000" lengthAdjust="spacing">Believers Assembly of South Florida</text>
      <g class="ftr-hat" aria-hidden="true" transform="translate(18 5) rotate(-8) scale(.53)">
        <path d="M-31 -10C-30 -46 -2 -74 28 -68C44 -65 55 -54 60 -40C49 -45 38 -44 31 -10Z" fill="#D4232B"/>
        <path d="M28 -68C44 -65 55 -54 60 -40C52 -46 44 -47 38 -40C36 -52 33 -61 28 -68Z" fill="#A9161D"/>
        <rect x="-40" y="-14" width="80" height="17" rx="8.5" fill="#F7F4EC"/>
        <circle cx="60" cy="-38" r="10" fill="#F7F4EC"/>
      </g></svg></div>
    <div class="ftr-base">
      <span>© 2026 Believers Assembly of South Florida</span>
      <span class="ftr-love" role="img" aria-label="BASF loves Jesus">BASF<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21.2 10.6 20C5.4 15.3 2 12.2 2 8.4 2 5.3 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.3 22 8.4c0 3.8-3.4 6.9-8.6 11.6z"/></svg>JESUS</span>
    </div>
  </div>
</footer>
<div class="lb" role="dialog" aria-modal="true" aria-label="Video player"><p class="lb-t"></p><button class="lb-x" aria-label="Close video">{CLOSE}</button><div class="lb-box"></div></div>'''

def phero(key, title, text, buttons="", crumbs="", alt=""):
    c = f'<nav class="crumbs" aria-label="Breadcrumb">{crumbs}</nav>' if crumbs else ""
    return f'''<section class="phero">{im(key, 1800, alt, eager=True)}
  <div class="phero-in">{c}<h1 class="t-h1">{title}</h1><p>{text}</p>{f'<div class="btns">{buttons}</div>' if buttons else ""}</div>
</section>'''

def shero(kicker, title, text, buttons=""):
    return f'''<section class="shero"><span class="kicker">{kicker}</span><h1 class="t-serif-xl">{title}</h1><p>{text}</p>{f'<div class="btns">{buttons}</div>' if buttons else ""}</section>'''

def cta_band(title, text, buttons, dark=True):
    cls = "bg-black" if dark else "bg-sand"
    return f'''<section class="{cls} sec-s"><div class="wrap cta-band"><div><h2 class="t-h2">{title}</h2><p class="body-l {'muted' if dark else ''}" style="margin-top:16px">{text}</p></div><div class="btns">{buttons}</div></div></section>'''

TILE = lambda slug, key, title, sub, alt: f'''<a class="tile" href="{L(slug)}">{im(key, 1100, alt)}<span class="tile-in"><span><h3>{title}</h3><p>{sub}</p></span><span class="row-go">{ARROW}</span></span></a>'''
TILES = {
    "youth": ("youth", "friends", "Youth Meetings", "Middle and high school students", "Friends with their arms around each other at sunset"),
    "sunday-school": ("sunday-school", "holybible", "Sunday School", "Sundays, ⟦SS⟧", "Hands holding a Bible"),
    "mens-prayer": ("mens-prayer", "manhands", "Men’s Prayer", "Wednesdays, ⟦MP⟧", "A man’s hands folded on an open Bible"),
    "ladies-prayer": ("ladies-prayer", "woman", "Ladies’ Prayer", "Weekdays, ⟦LP⟧ on Zoom", "A woman praying"),
}

# ======================================================================
# PAGES
# ======================================================================
HERO_CLIP = 30307   # Mixkit: looking up through palm fronds (shown in black and white)

def bg_start(m):
    """Start the muted background a fifth of the way into the message, past the opening."""
    try:
        parts = [int(x) for x in m.get("dur", "").split(":")]
        secs = parts[0] * 60 + parts[1] if len(parts) == 2 else parts[0] * 3600 + parts[1] * 60 + parts[2]
        return int(secs * .2)
    except (ValueError, IndexError):
        return 60

def hero_video():
    """The Home page clip: our own copy once scripts/prepare_videos.sh has run, else Mixkit's."""
    if (VIDEO_DIR / f"hero-{HERO_CLIP}.mp4").exists():
        return f"/assets/video/hero-{HERO_CLIP}.mp4", f"/assets/video/hero-{HERO_CLIP}.jpg"
    return (f"https://assets.mixkit.co/videos/{HERO_CLIP}/{HERO_CLIP}-720.mp4",
            f"https://assets.mixkit.co/videos/{HERO_CLIP}/{HERO_CLIP}-thumb-720-0.jpg")

VERSES = json.loads((CONTENT / "verses.json").read_text())

LOADER_CLIPS = ["7491", "51490", "34363"]   # calm footage for the opening screen (scripts/prepare_videos.sh)

def loader_html():
    """Home page opening screen: one of the verses in content/verses.json over calm footage (waves at sunrise,
    birds across a sunset sky, light on the sea), both picked at random each visit and never the same as last
    time. The footage plays a little slowed; the verse fades in gently one line at a time, then the reference. It stays while the background
    sermon gets ready to play, then dissolves into the page. Until the clips are stored with the site
    (Actions > Prepare hero videos), a warm light glows behind the words instead."""
    pick = json.dumps(VERSES["verses"], ensure_ascii=False)
    clips = json.dumps([c for c in LOADER_CLIPS if (VIDEO_DIR / f"ld-{c}-720.mp4").exists()])
    lead = VERSES.get("lead", "")
    return f'''<div class="loader" data-loader aria-hidden="true">
  <video class="ld-vid" muted playsinline loop preload="auto" disableremoteplayback></video>
  <div class="ld-glow"></div><div class="ld-shade"></div>
  <div class="ld-in">
    {f'<p class="ld-lead">{lead}</p>' if lead else ""}
    <p class="ld-verse" data-verse></p>
    <p class="ld-ref" data-ref></p>
  </div>
</div>
<script>(function(){{var V={pick},C={clips},l=document.querySelector('[data-loader]');if(!l)return;
function one(n,key){{var i=Math.floor(Math.random()*n);try{{var last=localStorage.getItem(key);if(n>1&&String(i)===last)i=(i+1)%n;localStorage.setItem(key,i)}}catch(e){{}}return i}}
var i=one(V.length,'basf-verse'),w=V[i][0].split(' '),q=l.querySelector('[data-verse]');w.forEach(function(t,n){{var s=document.createElement('span');s.textContent=t;s.style.setProperty('--i',n);q.appendChild(s);q.appendChild(document.createTextNode(' '))}});
l.querySelector('[data-ref]').textContent=V[i][1];l.dataset.words=w.length;q.dataset.size=w.length<=10?'l':w.length<=17?'m':'s';
var gone=false;function go(){{if(gone)return;gone=true;var top=null,ln=-1,wi=0;[].forEach.call(q.children,function(s){{if(s.offsetTop!==top){{top=s.offsetTop;ln++;wi=0}}s.style.setProperty('--ln',ln);s.style.setProperty('--wi',wi++)}});
l.dataset.lines=ln+1;l.dataset.goAt=performance.now();l.style.setProperty('--ref-at',(500+(ln+1)*380+450)+'ms');l.classList.add('ld-go');document.dispatchEvent(new Event('basf:ld-go'))}}
if(document.fonts&&document.fonts.ready){{document.fonts.ready.then(go);setTimeout(go,700)}}else go();
if(C.length){{var c=C[one(C.length,'basf-clip')],v=l.querySelector('.ld-vid'),b='/assets/video/ld-'+c,
big=innerWidth>=900&&!(navigator.connection&&navigator.connection.saveData),img=new Image();
l.classList.add('ld-has-vid');l.dataset.clip=c;img.onload=function(){{l.classList.add('ld-show')}};img.src=b+'.jpg';v.poster=b+'.jpg';v.defaultPlaybackRate=.8;v.src=b+(big?'-1080':'-720')+'.mp4';v.playbackRate=.8;v.addEventListener('loadedmetadata',function(){{v.playbackRate=.8}});
v.addEventListener('playing',function(){{l.classList.add('ld-show')}});var p=v.play();p&&p.catch&&p.catch(function(){{}})}}}})();</script>'''

DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

def days_label(days):
    """[1,2,3,4,5] -> "Weekdays", [0] -> "Sundays", [0,3] -> "Sundays and Wednesdays"."""
    d = sorted(set(days))
    if d == [1, 2, 3, 4, 5]: return "Weekdays"
    if len(d) == 7: return "Every day"
    names = [DAY_NAMES[x] + "s" for x in d]
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]

def place_line(where, details, topic, name=""):
    if details == "directions" and where:
        return f'<a href="{DIRS}" target="_blank" rel="noopener">{where}</a>'
    if details == "contact":
        lead = "On Zoom. " if where == "Zoom" else (f"{where}. " if where else "")
        return f'{lead}<a href="{contact_href(topic, name)}">Contact us for details</a>'
    return where

def week_fallback():
    """The meeting cards for "Happening this week", for browsers without JavaScript. The script
    replaces them with this week's dates in order (or the Google Calendar's events, once connected)."""
    cards = {}
    for m in sorted(CONFIG["meetings"].values(), key=lambda m: (min(m["days"]), m["time"])):
        cards.setdefault(m.get("card", m["name"]), (m, card_for(m)))
    out = ""
    for name, (m, c) in cards.items():
        out += (f'<li class="ec"><div class="ec-img"><img src="{c["img"].replace("&", "&amp;")}" alt="{c["alt"]}" loading="lazy" decoding="async"></div>'
                f'<div class="ec-body"><h3 class="ec-name">{name}</h3><p class="ec-when">{days_label(m["days"])}, {clock(m["time"])}</p>'
                f'<p class="ec-blurb">{c["blurb"]}</p><p class="ec-where">{place_line(m.get("where", ""), m.get("details", "contact"), m.get("topic", "visit"), name)}</p></div></li>')
    return out

def msg_byline(m):
    """Who gave a message and when, e.g. "Bro. Mammen Thomas, Nov 29" (no year for this year's)."""
    when = m.get("date", "")
    if when.endswith(f", {dt.date.today().year}"):
        when = when.rsplit(",", 1)[0]
    return ", ".join(x for x in (m.get("speaker", ""), when) if x)

def page_home():
    FEAT_SUN = next((m for m in SERMONS if m.get('day') == 'Sunday'), SERMONS[0])
    NEW = SERMONS[0]   # the newest sermon plays, muted, behind the Home page
    return f'''
{loader_html()}
<section class="hero" aria-label="Welcome">
  <div class="hero-media hero-yt" data-hero-yt="{NEW['id']}" data-start="{bg_start(NEW)}" aria-hidden="true">
    <img class="hero-still" src="https://i.ytimg.com/vi/{NEW['id']}/maxresdefault.jpg" alt="" fetchpriority="high" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/{NEW['id']}/hqdefault.jpg'">
    <div class="m-grain"></div>
  </div>
  <button class="vid-toggle" data-hero-toggle aria-pressed="false" aria-label="Pause background video">{TOGGLE}</button>
  <div class="hero-in">
    <div class="hero-name">
      <h1>Believers Assembly of South Florida</h1>
      <p class="hero-sub">Join us Sundays at ⟦SS⟧ and ⟦BB⟧ <a class="hero-loc" href="{DIRS}" target="_blank" rel="noopener">{PIN}<span>6565 Stirling Rd, Davie</span></a></p>
      <p class="hero-msg">{NEW['title'].replace("'", "’")}</p>
      <button class="watch" data-yt-open="{NEW['id']}" data-yt-title="{NEW['title']}"><span class="watch-ic">{PLAYC}</span><span class="watch-t"><b>Watch now</b><small>{msg_byline(NEW)}</small></span></button>
    </div>
    <aside class="toast" data-toast aria-label="Next gathering">
        <button class="toast-x" data-toast-close aria-label="Close">{CLOSE}</button>
        <p class="toast-h">Next gathering</p>
        <p class="toast-name" data-next-name>Breaking of Bread</p>
        <p class="toast-when" data-next-when>Sunday, ⟦BB⟧</p>
        <p class="toast-where" data-next-where>6565 Stirling Rd, Davie</p>
        <p class="toast-now" data-next-now hidden></p>
        <a class="toast-link" data-next-link href="{DIRS}" data-dirs="{DIRS}" data-contact="{contact_base()}" target="_blank" rel="noopener">Get directions</a>
    </aside>
  </div>
</section>

  <section class="sec visit" id="visit">
    <div class="wrap">
      <div class="visit-head">
        <h2>Come worship with BASF</h2>
        <p>Join us every Sunday at our Davie location.</p>
        {f'<a class="btn-mono" href="{L("new-here")}">Plan your visit</a>' if live("new-here") else '<a class="btn-mono" href="#" data-ics>Add Sundays to my calendar</a>'}
      </div>
      <article class="loc" data-loc>
        <div class="loc-media">
          <img src="/photos/worship-davie-900.jpg" srcset="/photos/worship-davie-900.jpg 900w, /photos/worship-davie-1600.jpg 1600w" sizes="(max-width: 720px) 90vw, 460px" width="900" height="600" alt="The congregation standing in worship at BASF Davie" loading="lazy">
          <div class="loc-map"><iframe title="Map showing 6565 Stirling Rd, Davie, Florida" data-src="{MAP}" referrerpolicy="no-referrer-when-downgrade" tabindex="-1"></iframe></div>
          <button class="loc-pill" type="button" data-first-open aria-haspopup="dialog" aria-controls="first-sunday">{PLAY} Preview</button>
          <button class="loc-pill loc-maptoggle" type="button" data-map-toggle aria-pressed="false">Map</button>
        </div>
        <div class="loc-info">
          <h3>BASF Davie</h3>
          <p class="loc-times">⟦SS⟧ / ⟦BB⟧</p>
          <p class="loc-what">Sunday School / Worship</p>
        </div>
        <a class="loc-addr" href="{DIRS}" target="_blank" rel="noopener"><span>6565 Stirling Rd, Davie, FL 33314</span><b>Directions</b></a>
      </article>
    </div>
  </section>

  <section class="sec week" id="this-week" aria-labelledby="week-h">
    <div class="wrap week-head">
      <h2 id="week-h">Happening this week</h2>
      <div class="ev-nav" data-ev-nav hidden>
        <button type="button" data-ev-step="-1" aria-label="Previous events">{CHEVR}</button>
        <button type="button" data-ev-step="1" aria-label="More events">{CHEVR}</button>
      </div>
    </div>
    <ul class="ecs" data-week data-dirs="{DIRS}" data-contact="{contact_base()}" tabindex="0" aria-label="Events this week">{week_fallback()}</ul>
  </section>

  <section class="punch-sec" aria-label="Who we are">
    <div class="wrap"><p class="punch" data-fill>{fill_words(ABOUT["church"]["story"])}</p></div>
  </section>
<dialog class="fs-dlg" id="first-sunday" aria-labelledby="first-h">
  <div class="fs-in" tabindex="-1" autofocus>
    <button class="fs-x" type="button" data-first-close aria-label="Close">{CLOSE}</button>
    <div class="first-head">
      <h2 id="first-h">Your first Sunday</h2>
      <p>Come for an hour or stay for all three.<br>Come as you are. There’s nothing you need to know beforehand.</p>
    </div>
    <ol class="first-steps">
      <li><p class="fs-time">⟦SS⟧</p><h3>Sunday School</h3><p>Bible classes for children and adults. Bring the kids, and a teacher will help them find their class.</p></li>
      <li><p class="fs-time">⟦BB⟧</p><h3>Breaking of Bread</h3><p>A quiet, unhurried hour of worship centered on the Lord Jesus: hymns, Scripture and prayer, then the bread and the cup, as He asked. Guests are warmly welcome to sit with us.</p></li>
      <li><p class="fs-time">⟦FBH⟧</p><h3>Family Bible Hour</h3><p>A message from God’s Word for the whole family, with time to talk afterward.</p></li>
    </ol>
    <p class="first-note"><b>No need to let us know you’re coming.</b> If you’d like someone to look out for you, <a href="mailto:{EMAIL}?subject=Visiting%20this%20Sunday">email us</a>.</p>
    <div class="fs-btns">
      <a class="btn btn-gold" href="{DIRS}" target="_blank" rel="noopener">Get directions</a>
      <button class="btn btn-line" type="button" data-yt-open="{FEAT_SUN['id']}" data-yt-title="{FEAT_SUN['title']}">{PLAYC} Watch a Sunday message</button>
    </div>
  </div>
</dialog>'''

def page_new_here():
    faq = "".join([
        acc("What happens at the Breaking of Bread?", "It is a quiet, unhurried time of worship that centers on the Lord Jesus: hymns, Scripture reading and prayer, then the bread and the cup, as He asked (1 Corinthians 11:23–26). Guests are warmly welcome to sit with us.", open_=True),
        acc("Is there something for my kids?", f"Yes. Sunday School at ⟦SS⟧ has classes for children, and the <a href=\"{L('youth')}\">youth meetings</a> are for middle and high school students."),
        acc("Who brings the messages?", "Brothers from the assembly and visiting speakers. You can hear a few before you come on our Messages page."),
        acc("How do I join the Ladies’ Prayer Meeting?", f"The sisters meet on Zoom at ⟦LP⟧, Monday to Friday. <a href=\"mailto:{EMAIL}?subject=Zoom%20link%20for%20Ladies%E2%80%99%20Prayer\">Email us</a> and we’ll send the link."),
        acc("Do I need to let you know I’m coming?", f"No, just come. If you’d like someone to look out for you, <a href=\"{L('contact')}\">send us a note</a>."),
    ])
    return phero("family", "I’m New", "If you’re new, you may be wondering what to expect. We’re a close-knit assembly of families, and we’d love to meet you. Here’s everything you need for your first visit.",
                 f'<a class="btn btn-white" href="#expect">What to expect</a><a class="btn btn-ghost" href="{L("watch")}">{PLAYC} Watch a message first</a>',
                 alt="Families and young children in a meeting room") + f'''
<section class="sec center">
  <div class="wrap">
    <h2 class="t-h2">Hi there!<br>We can’t wait to meet you.</h2>
    <p class="body-l muted" style="margin:22px auto 0">Believers Assembly is a Bible-centered church in Davie. We gather to remember the Lord Jesus, to open the Scriptures and to pray, and there is always room for one more.</p>
  </div>
</section>

<section class="bg-paper sec" id="expect">
  <div class="wrap">
    <span class="kicker">Your first Sunday</span>
    <h2 class="t-h2">Three gatherings, one morning</h2>
    <div class="steps">
      <div class="step"><div class="img">{im('child', 800, 'A child reading the Bible')}</div><div><span class="step-time">⟦SS⟧</span><h3 class="t-h3">Sunday School</h3><p>Classes for children and adults work through the Bible and its core teachings. Bring the kids; a teacher will help them find their class.</p></div></div>
      <div class="step key"><div class="img">{im('bread', 800, 'Bread and a cup on a linen cloth')}</div><div><span class="step-time">⟦BB⟧</span><h3 class="t-h3">Breaking of Bread</h3><p>The heart of our week. As the Lord Jesus asked, we gather to remember Him with the bread and the cup.</p></div></div>
      <div class="step"><div class="img">{im('hymns', 800, 'A hymnal titled Hymns of Faith')}</div><div><span class="step-time">⟦FBH⟧</span><h3 class="t-h3">Family Bible Hour</h3><p>A message from God’s Word for the whole family, with time to talk afterward.</p></div></div>
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap split">
    <div class="sticky"><span class="kicker">Good to know</span><h2 class="t-h2">Questions people ask</h2><p class="body-l muted" style="margin-top:18px">Anything else? We’re happy to help.</p><div class="btns" style="margin-top:26px"><a class="btn btn-dark" href="{L('contact')}">Ask us a question</a></div></div>
    <div class="acc-list">{faq}</div>
  </div>
</section>

<section class="bg-black sec">
  <div class="wrap split split-c">
    <div><span class="kicker">Find us</span><h2 class="t-h2">6565 Stirling Rd<br>Davie, FL 33314</h2><p class="body-l muted" style="margin-top:18px">Just off Stirling Road in Davie. Sundays from ⟦SS⟧.</p>
      <div class="btns" style="margin-top:30px"><a class="btn btn-gold" href="{DIRS}" target="_blank" rel="noopener">Get directions</a><a class="btn btn-ghost" href="#" data-ics>{CAL} Add Sundays to my calendar</a></div></div>
    <div class="map"><iframe title="Map showing 6565 Stirling Rd, Davie, Florida" src="{MAP}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
  </div>
</section>'''

ABOUT = json.loads((CONTENT / "about.json").read_text())

def photo_tag(name, alt, sizes="100vw", eager=False):
    """One of the church's own photos (static/photos/<name>-900.jpg and -1600.jpg)."""
    return (f'<img src="/photos/{name}-900.jpg" srcset="/photos/{name}-900.jpg 900w, /photos/{name}-1600.jpg 1600w" '
            f'sizes="{sizes}" alt="{alt}"{"" if eager else " loading=\"lazy\""} decoding="async">')

def about_head(slug, title, lede):
    """Shared top of the three About pages: the title and one line. (The pages are reached from the About menu.)"""
    return f'''<section class="ab-head">
  <div class="wrap">
    <h1>{title}</h1>
    <p class="ab-lede">{lede}</p>
  </div>
</section>'''

def red_name(html):
    """"Lord Jesus Christ" in red wherever it appears in a page's text, like the verses."""
    return html.replace("Lord Jesus Christ", '<span class="jc">Lord Jesus Christ</span>')

def verse(text, ref):
    return f'<blockquote class="scr"><p>{text}</p><cite>{ref}</cite></blockquote>'

def fill_words(text):
    """One span per word, so the statement can fill in word by word as it scrolls into view.
    The words of "Lord Jesus Christ" are marked to fill in red."""
    out, words = [], text.split(" ")
    red = set()
    for i in range(len(words) - 2):
        if " ".join(words[i:i + 3]).rstrip(",.") == "Lord Jesus Christ":
            red.update({i, i + 1, i + 2})
    for i, w in enumerate(words):
        out.append(f'<span class="fw{" fw-r" if i in red else ""}">{w}</span>')
    if red:   # keep His name on one line, and end the first line after it on wider screens
        a, b = min(red), max(red)
        out[a:b + 1] = ['<span class="nw">' + " ".join(out[a:b + 1]) + '</span>' + ('<br class="br-wide">' if b < len(out) - 1 else "")]
    return " ".join(out)

def page_about():
    C = ABOUT["church"]
    purposes = "".join(f'<li><h3>{t}</h3><div><p>{d}</p>{verse(v, r)}</div></li>' for t, d, v, r in C["purposes"])
    return f'''<section class="ab-hero" data-reveal tabindex="0" aria-label="Our Church">
  <img src="/photos/church-family-1200.jpg" srcset="/photos/church-family-1200.jpg 1200w, /photos/church-family-2000.jpg 2000w" sizes="100vw" alt="The Believers Assembly church family, children to grandparents, together in matching BASF shirts under two palm trees">
  <div class="ab-hero-in">
    <h1>Our Church</h1>
    <p class="ab-lede">{C["lede"]}</p>
  </div>
</section>

<section class="ab-sec ab-why" aria-labelledby="why-h">
  <div class="wrap">
    <h2 id="why-h" class="ab-h2">Why we exist</h2>
    <ol class="why">{purposes}</ol>
  </div>
</section>
'''

PERSON = ('<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="39" r="17"/>'
          '<path d="M16 100c2-22 16-35 34-35s32 13 34 35z"/></svg>')

def person(name, role="", pic="", style=""):
    img = f'<img src="/{pic}" alt="{name}" loading="lazy" decoding="async">' if pic else PERSON
    r = f'<span class="ppl-role">{role}</span>' if role else ""
    return f'<li{style}><span class="ppl-ph">{img}</span><span class="ppl-name">{name}</span>{r}</li>'

def people(rows, cls, below=()):
    """Round photos with names under them (and titles, for the officers). No photo yet: a plain outline.
    "below" is a second row (the deacons), each set between two people of the first row."""
    out = ""
    for r in rows:   # [name, photo] or [name, title, photo]
        out += person(r[0], r[1], r[2]) if len(r) == 3 else person(r[0], "", r[1] if len(r) > 1 else "")
    for i, r in enumerate(below):
        out += person(r[0], "", r[1] if len(r) > 1 else "", f' style="grid-column:{2 + 2 * i} / span 2"')
    return f'<ul class="ppl ppl-{cls}">{out}</ul>'

def page_leaders():
    D = ABOUT["leaders"]
    how = "".join(f'<li><h3>{t}</h3><p>{d}</p>{verse(v, r)}</li>' for t, d, v, r in D["how"])
    return about_head("leaders", "Our Leaders", D["lede"]) + f'''
<section class="ab-sec" aria-labelledby="how-h">
  <div class="wrap">
    <h2 id="how-h" class="ab-h2">How the assembly is led</h2>
    <ol class="how">{how}</ol>
  </div>
</section>

<section class="ab-sec ab-people" aria-label="Elders and officers">
  <div class="wrap">
    <h2 class="ab-h2">Our Elders and Deacons</h2>
    {people(D["elders"], "eld", D.get("deacons", []))}
    <h2 class="ab-h2 ppl-h2">Our Officers</h2>
    {people(D["officers"], "off")}
    <p class="ppl-note">{D["nonprofit"]} {D["office"]}.</p>
  </div>
</section>
'''

def page_beliefs():
    B = ABOUT["beliefs"]
    rows = "".join(f'<li class="bl"><h2>{t}</h2><div><p>{d}</p>{verse(v, r)}</div></li>' for t, d, v, r in B["list"])
    ask = contact_href("visit", "A question about what we believe")
    return about_head("beliefs", "Our Beliefs", B["lede"]) + f'''
<section class="ab-sec ab-beliefs" aria-label="Our beliefs">
  <div class="wrap">
    <ol class="bls">{rows}</ol>
    <p class="bl-ask">Have a question about any of this? <a href="{ask}">We’d be glad to open the Bible with you.</a></p>
  </div>
</section>
'''

TIMETABLE = f'''
<div class="tt" role="list" aria-label="Weekly schedule">
  <div class="tt-corner" aria-hidden="true"></div>
  {''.join(f'<div class="tt-day" data-day="{i}" style="grid-column:{i+2}" aria-hidden="true">{d}</div>' for i, d in enumerate(['Sun','Mon','Tue','Wed','Thu','Fri','Sat']))}
  <div class="tt-row" style="grid-row:2" aria-hidden="true">Morning</div>
  <div class="tt-row" style="grid-row:3" aria-hidden="true">Afternoon</div>
  <div class="tt-row" style="grid-row:4" aria-hidden="true">Evening</div>
  {''.join(f'<div class="tt-col" data-day="{i}" style="grid-column:{i+2}" aria-hidden="true"></div>' for i in range(7))}
  <div class="ev-stack">
    <div class="ev" role="listitem" data-days="0"><span class="ev-day">Sunday</span><span class="ev-time">⟦SS⟧</span><span class="ev-name">Sunday School</span><span class="ev-note">Children and adults</span></div>
    <div class="ev key" role="listitem" data-days="0"><span class="ev-day">Sunday</span><span class="ev-time">⟦BB⟧</span><span class="ev-name">Breaking of Bread</span><span class="ev-note">The Lord’s Supper</span></div>
    <div class="ev" role="listitem" data-days="0"><span class="ev-day">Sunday</span><span class="ev-time">⟦FBH⟧</span><span class="ev-name">Family Bible Hour</span></div>
  </div>
  <div class="ev band" role="listitem" data-days="1,2,3,4,5" style="grid-column:3 / 8;grid-row:3"><span class="ev-day">Monday to Friday</span><span class="ev-name">Ladies’ Prayer Meeting</span><span class="ev-time">⟦LP⟧ on Zoom</span></div>
  <div class="ev" role="listitem" data-days="3" style="grid-column:5;grid-row:4"><span class="ev-day">Wednesday</span><span class="ev-time">⟦MP⟧</span><span class="ev-name">Men’s Prayer Meeting</span></div>
  <div class="ev" role="listitem" data-days="6" style="grid-column:8;grid-row:4"><span class="ev-day">Saturday</span><span class="ev-time">⟦BS⟧</span><span class="ev-name">Bible Study &amp; Prayer</span></div>
</div>'''

def page_meetings():
    return shero("Meetings", "Our week together", "Six gatherings, every one of them open to you. Sundays are the center of the week; the rest are for prayer and the study of God’s Word.",
                 f'<a class="btn btn-gold" href="{L("new-here")}">I’m New</a><a class="btn btn-ghost" href="#" data-ics>{CAL} Add Sundays to my calendar</a>') + f'''
<section class="bg-paper sec">
  <div class="wrap">
    <h2 class="t-h2" style="margin-bottom:40px">Schedule</h2>
    <div class="cards3">
      <div class="card"><h3 class="t-h3">Sunday mornings</h3><p class="muted">6565 Stirling Rd, Davie, FL 33314</p>
        <ul class="times"><li><b>⟦SS⟧</b><span>Sunday School<small>Children and adults</small></span></li><li><b>⟦BB⟧</b><span>Breaking of Bread<small>The Lord’s Supper</small></span></li><li><b>⟦FBH⟧</b><span>Family Bible Hour<small>For the whole family</small></span></li></ul>
        <a class="btn btn-dark" href="{DIRS}" target="_blank" rel="noopener">Get directions</a></div>
      <div class="card"><h3 class="t-h3">Weeknights</h3><p class="muted">Prayer and the study of God’s Word</p>
        <ul class="times"><li><b>Wed ⟦MP⟧</b><span>Men’s Prayer Meeting<small>Praying for the assembly’s needs</small></span></li><li><b>Sat ⟦BS⟧</b><span>Bible Study &amp; Prayer<small>The Saturday message is posted on YouTube</small></span></li></ul>
        <a class="btn btn-line" href="{L('mens-prayer')}">About Men’s Prayer</a></div>
      <div class="card"><h3 class="t-h3">Online</h3><p class="muted">Wherever you are</p>
        <ul class="times"><li><b>Mon–Fri ⟦LP⟧</b><span>Ladies’ Prayer Meeting<small>On Zoom, email us for the link</small></span></li><li><b>Every week</b><span>Saturday and Sunday messages<small>On our YouTube channel</small></span></li></ul>
        <a class="btn btn-line" href="mailto:{EMAIL}?subject=Zoom%20link%20for%20Ladies%E2%80%99%20Prayer">Ask for the Zoom link</a></div>
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <div class="sun-head" style="margin-bottom:36px"><div><span class="kicker">At a glance</span><h2 class="t-h2">This week</h2></div><p class="body-l muted">Today is highlighted. All times are Eastern.</p></div>
    {TIMETABLE}
    <div class="tt-foot"><span>Youth meetings for middle and high schoolers run through the year. Email us for the current dates.</span><a class="txtlink" href="{L('youth')}">Youth Meetings {ARROW}</a></div>
  </div>
</section>

<section class="bg-black sec">
  <div class="wrap split">
    <div class="sticky"><span class="kicker">What to expect</span><h2 class="t-h2">Before you come</h2></div>
    <div class="acc-list">
      {acc("The Breaking of Bread", "A quiet, unhurried hour of hymns, Scripture and prayer that centers on Christ and His death for us, followed by the bread and the cup. Guests are warmly welcome to sit with us.", open_=True)}
      {acc("Your children", f"Sunday School at ⟦SS⟧ has classes for children. Middle and high school students can join the <a href=\"{L('youth')}\" style=\"color:#fff\">youth meetings</a>.")}
      {acc("Weeknight meetings", "The Wednesday and Saturday evening meetings are smaller and quieter, a good first step if you’d rather not start with a Sunday.")}
    </div>
  </div>
</section>''' + cta_band("Your first Sunday", "Everything you need for your first visit, in one place.", f'<a class="btn btn-dark" href="{L("new-here")}">Plan your visit</a>', dark=False)

MIN = {
    "youth": dict(img="girls", alt="Two young women reading their Bibles on the grass", title="Youth Meetings",
        summary="Fellowship and Bible study for middle and high school students.",
        when="Through the year", who="Middle and high school students", where="Email us for details",
        lead="The teenage years come with real questions. Youth meetings are a place to bring them to the Bible, together.",
        body="Students meet for Bible study and fellowship through the year. Parents are welcome to get in touch with any questions, and we’ll share the current schedule.",
        verse="Let no man despise thy youth; but be thou an example of the believers, in word, in conversation, in charity, in spirit, in faith, in purity.", ref="1 Timothy 4:12",
        cta="Email us for dates"),
    "sunday-school": dict(img="child", alt="A child reading the Bible", title="Sunday School",
        summary="Teachers walk children and adults through the Bible and its core teachings.",
        when="Sundays, ⟦SS⟧", who="Children and adults", where="6565 Stirling Rd, Davie",
        lead="Every Sunday starts with the Bible open.",
        body="Sunday School meets at ⟦SS⟧, before the Breaking of Bread. There are classes for children and for adults, so the whole family can learn together on the same morning.",
        verse="Train up a child in the way he should go: and when he is old, he will not depart from it.", ref="Proverbs 22:6",
        cta="Ask about classes"),
    "mens-prayer": dict(img="manhands", alt="A man’s hands folded on an open Bible", title="Men’s Prayer",
        summary="Men come together to pray about the assembly’s ongoing needs.",
        when="Wednesdays, ⟦MP⟧", who="Men", where="Email us for details",
        lead="Brothers bringing the needs of the assembly before the Lord.",
        body="On Wednesday evenings the men meet to pray for the families of the assembly, for needs as they arise, and for the work of the gospel here and abroad.",
        verse="The effectual fervent prayer of a righteous man availeth much.", ref="James 5:16",
        cta="Ask about joining"),
    "ladies-prayer": dict(img="woman", alt="A woman praying", title="Ladies’ Prayer",
        summary="Women come together to pray about ongoing needs.",
        when="Monday to Friday, ⟦LP⟧", who="Women", where="Online, on Zoom",
        lead="Sisters praying together every weekday, wherever they are.",
        body="The Ladies’ Prayer Meeting is held on Zoom at ⟦LP⟧, Monday to Friday, so sisters can join from home or from work. Email us and we’ll send you the link.",
        verse="Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.", ref="Philippians 4:6",
        cta="Ask for the Zoom link"),
}

def min_row(m):
    """One ministry: its name and when on the left, a line about it and where to ask on the right."""
    mt = min_meeting(m)
    if m.get("times"):
        lines = []
        for t in m["times"]:
            tm = CONFIG["meetings"][t["meeting"]]
            lines.append(f'{t["label"]}: {days_label(tm["days"])}, {clock(tm["time"])}{", on Zoom" if tm.get("where") == "Zoom" else ""}')
        when = "<br>".join(lines)
    else:
        when = f'{days_label(mt["days"])}, {clock(mt["time"])}' if mt else m.get("when", "")
    if mt:
        where = place_line(mt.get("where", ""), mt.get("details", "contact"), mt.get("topic", "visit"), m["name"])
    else:
        where = place_line("", "contact", "visit", m["name"]) if m.get("details") == "contact" else ""
    blurb = f'<p class="mn-blurb">{m["blurb"]}</p>' if m.get("blurb") else ""
    return (f'<li class="mn" id="{m["id"]}"><div class="mn-h"><h2>{kidz(m["name"])}</h2><p class="mn-when">{when}</p></div>'
            f'<div class="mn-b">{blurb}{f'<p class="mn-where">{where}</p>' if where else ""}</div></li>')

def page_min_group(g):
    """A Ministries page for one group, ending with a link over to the other group."""
    others = [o for o in MIN_GROUPS if o["id"] != g["id"]]
    nxt = ""
    for o in others:
        names = [kidz(m["name"]) for m in o["list"]]
        names = names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]
        nxt += (f'<a class="mn-next" href="{L(o["id"])}"><span class="mn-next-k">More ministries</span>'
                f'<span class="mn-next-t">{o["name"]}</span><span class="mn-next-l">{names}</span>'
                f'<span class="mn-next-go" aria-hidden="true">{ARROW}</span></a>')
    ask = contact_href("visit", "A question about a ministry")
    v = g.get("verse")
    lede = (f'<span class="ab-scr{" ab-scr-red" if v.get("jesus") else ""}">“{v["text"]}”</span><cite class="ab-cite">{v["ref"]}</cite>'
            if v else g["lede"])   # red only for the Lord Jesus' own words
    return about_head(g["id"], g["name"], lede) + f'''
<section class="ab-sec ab-min" aria-label="{g["name"]}">
  <div class="wrap">
    <ul class="mns">{"".join(min_row(m) for m in g["list"])}</ul>
    <p class="bl-ask">Not sure where to start? <a href="{ask}">Email us and we’ll help.</a></p>
    {nxt}
  </div>
</section>
'''

def page_ministry(slug):
    m = MIN[slug]
    others = "".join(TILE(*TILES[k]) for k in ["sunday-school", "youth", "mens-prayer", "ladies-prayer"] if k != slug)
    subject = m['title'].replace('’', "'")
    return phero(m['img'], m['title'], m['summary'],
                 f'<a class="btn btn-gold" href="mailto:{EMAIL}?subject={subject.replace(" ", "%20")}">{m["cta"]}</a><a class="btn btn-ghost" href="{L("ministries")}">All ministries</a>',
                 crumbs=f'<a href="{L("ministries")}">Ministries</a><span aria-hidden="true">/</span><span>{m["title"]}</span>', alt=m['alt']) + f'''
<section class="sec">
  <div class="wrap">
    <div class="facts"><div><small>When</small><b>{m['when']}</b></div><div><small>Who</small><b>{m['who']}</b></div><div><small>Where</small><b>{m['where']}</b></div></div>
    <div class="split" style="margin-top:clamp(56px,7vw,96px)">
      <h2 class="t-serif-l">{m['lead']}</h2>
      <div><p class="body-l">{m['body']}</p>
        <blockquote class="callout" style="margin-top:36px">“{m['verse']}”<cite>{m['ref']}</cite></blockquote>
        <div class="btns" style="margin-top:36px"><a class="btn btn-dark" href="{L('contact')}">Contact us</a><a class="btn btn-line" href="{L('meetings')}">Weekly schedule</a></div></div>
    </div>
  </div>
</section>
<section class="bg-paper sec">
  <div class="wrap"><h2 class="t-h2">More ministries</h2><div class="tiles tiles-3">{others}</div></div>
</section>'''

GOSPEL = [   # title, our words, KJV verse, reference
    ("God made us to know Him",
     "God is the Creator of all things, perfectly holy and good. He made us to know Him and to live for Him.",
     "And this is life eternal, that they might know thee the only true God, and Jesus Christ, whom thou hast sent.", "John 17:3"),
    ("Sin separates us from God",
     "Every one of us has gone our own way instead of God’s. Sin is more than doing wrong things. It is turning away from God, and it leaves us guilty before Him. No amount of good living can undo it.",
     "For all have sinned, and come short of the glory of God.", "Romans 3:23"),
    ("Christ died for sinners and rose again",
     "God sent His Son. The Lord Jesus lived a sinless life, died on the cross bearing the punishment our sins deserve, was buried, and rose again on the third day.",
     "For Christ also hath once suffered for sins, the just for the unjust, that he might bring us to God.", "1 Peter 3:18"),
    ("Salvation is God’s free gift",
     "Forgiveness and eternal life cannot be earned or deserved. They are received by turning from sin and trusting the Lord Jesus Christ alone.",
     "For by grace are ye saved through faith; and that not of yourselves: it is the gift of God: Not of works, lest any man should boast.", "Ephesians 2:8–9"),
]

def page_gospel():
    steps = "".join(f'''<div class="gstep"><div class="gstep-h"><span class="gstep-n">{i}</span><h2 class="t-h3">{t}</h2></div>
      <div><p class="body-l">{body}</p><blockquote class="callout">“{v}”<cite>{ref}</cite></blockquote></div></div>'''
                    for i, (t, body, v, ref) in enumerate(GOSPEL, 1))
    return phero("benches", "The Gospel", "The best news you will ever hear is about Jesus Christ: who He is, what He has done, and how you can know Him.",
                 f'<a class="btn btn-gold" href="{L("contact")}?topic=gospel">Talk with someone</a><a class="btn btn-ghost" href="#good-news">Read it now</a>',
                 alt="People praying quietly on benches") + f'''
<section class="sec" id="good-news">
  <div class="wrap">
    <div class="gospel-head"><h2 class="t-serif-l">Good news, in four parts</h2><p class="body-l muted">This is the message the Bible calls the gospel. Each part is in Scripture’s own words, so you can read it for yourself.</p></div>
    <div class="gsteps">{steps}</div>
  </div>
</section>

<section class="verse" aria-label="John 5:24">
  {im('holybible', 1800, '', cls='verse-bg')}
  <div class="wrap verse-in"><blockquote><p>“He that heareth my word, and believeth on him that sent me, hath everlasting life, and shall not come into condemnation; but is passed from death unto life.”</p><cite>John 5:24</cite></blockquote></div>
</section>

<section class="bg-paper sec">
  <div class="wrap">
    <h2 class="t-h2" style="margin-bottom:40px">Where to go from here</h2>
    <div class="cards3">
      <div class="card"><h3 class="t-h3">Read it for yourself</h3><p class="muted">Start with the Gospel of John. It was written “that ye might believe that Jesus is the Christ, the Son of God” (John 20:31).</p>
        <a class="btn btn-line" href="https://www.biblegateway.com/passage/?search=John+1&amp;version=KJV" target="_blank" rel="noopener">Read John, chapter 1</a></div>
      <div class="card"><h3 class="t-h3">Talk with someone</h3><p class="muted">We would be glad to open the Bible with you and answer your questions, in person or by email.</p>
        <a class="btn btn-dark" href="{L('contact')}?topic=gospel">Send us a note</a></div>
      <div class="card"><h3 class="t-h3">Come on a Sunday</h3><p class="muted">The Family Bible Hour at ⟦FBH⟧ is a message from God’s Word for the whole family. Everyone is welcome.</p>
        <a class="btn btn-line" href="{L('new-here')}">Plan your visit</a></div>
    </div>
  </div>
</section>'''

def page_watch():
    FEAT = SERMONS[0]
    return shero("Messages", "Open the Word with us", "Brothers from the assembly and visiting speakers bring a message from God’s Word every Saturday and Sunday.",
                 f'<a class="btn btn-gold" href="{YT}" target="_blank" rel="noopener">{YTI} Subscribe on YouTube</a>') + f'''
<section class="sec">
  <div class="wrap">
    <div class="latest">
      <div><span class="kicker">Latest message</span><h2 class="t-h2">{FEAT['title']}</h2><p class="meta muted">{FEAT['speaker']}. {FEAT['day']}, {FEAT['date']}</p>
        <div class="btns"><button class="btn btn-dark" data-yt-open="{FEAT['id']}" data-yt-title="{FEAT['title']}">{PLAY} Watch now</button><a class="btn btn-line" href="https://www.youtube.com/watch?v={FEAT['id']}" target="_blank" rel="noopener">Open on YouTube</a></div></div>
      <button class="vcard" data-yt-open="{FEAT['id']}" data-yt-title="{FEAT['title']}" aria-label="Play “{FEAT['title']}”"><img src="https://i.ytimg.com/vi/{FEAT['id']}/maxresdefault.jpg" alt="" width="1280" height="720"><span class="play">{PLAY}</span></button>
    </div>
    <div class="tools">
      <div class="chips" role="group" aria-label="Filter messages"><button data-filter="all" aria-pressed="true">All</button><button data-filter="sunday" aria-pressed="false">Sunday</button><button data-filter="saturday" aria-pressed="false">Saturday</button></div>
      <label class="search"><span class="sr-only">Search messages</span>{SEARCH}<input type="search" placeholder="Search by title or speaker" data-msg-search></label>
    </div>
    <p class="muted" data-msg-count aria-live="polite" style="margin-bottom:22px"></p>
    <div class="mgrid" data-msg-grid></div>
    <div class="more-wrap"><button class="btn btn-line" data-more>Load more</button></div>
    <div class="banner" style="margin-top:clamp(72px,9vw,120px)"><div><h2 class="t-h2">650+ messages on YouTube</h2><p>The full library goes back years. New messages every Saturday and Sunday.</p></div><a class="btn btn-dark" href="{YT}/videos" target="_blank" rel="noopener">{YTI} Browse the channel</a></div>
  </div>
</section>'''

def page_contact():
    return phero("palms", "Contact Us", "Questions about visiting, a prayer request, or the Zoom link for Ladies’ Prayer. We’d love to hear from you.", alt="Palm trees against the sky") + f'''
<section class="sec">
  <div class="wrap split">
    <div>
      <h2 class="t-h2" style="margin-bottom:36px">Ways to reach us</h2>
      <div class="ways">
        <a href="mailto:{EMAIL}"><small>Email</small><b>{EMAIL}</b><span class="row-go">{ARROW}</span></a>
        <a href="{DIRS}" target="_blank" rel="noopener"><small>Visit</small><b>6565 Stirling Rd, Davie, FL 33314</b><span class="row-go">{ARROW}</span></a>
        <a href="{YT}" target="_blank" rel="noopener"><small>Watch</small><b>Believers Assembly on YouTube</b><span class="row-go">{ARROW}</span></a>
      </div>
    </div>
    <form class="form" data-note-form data-endpoint="{'/api/contact' if HOST == 'cloudflare' else ''}" data-fallback="{EMAIL}" novalidate>
      <h3 class="t-h3">Send us a note</h3>
      <p>We read every message and reply by email.</p>
      <div class="two">
        <div class="field"><label for="n-name">Your name</label><input id="n-name" name="name" autocomplete="name" required maxlength="100"></div>
        <div class="field"><label for="n-email">Your email</label><input id="n-email" name="email" type="email" autocomplete="email" required maxlength="200"></div>
      </div>
      <div class="field hp" aria-hidden="true"><label for="n-company">Leave this empty</label><input id="n-company" name="company" tabindex="-1" autocomplete="off"></div>
      <div class="field"><label for="n-topic">About</label><select id="n-topic" name="topic"><option data-key="visit">Planning a visit</option><option data-key="gospel">Questions about the gospel</option><option data-key="prayer">Prayer request</option><option data-key="zoom">Ladies’ Prayer Zoom link</option><option data-key="youth">Youth meetings</option><option data-key="other">Something else</option></select></div>
      <div class="field"><label for="n-msg">Message</label><textarea id="n-msg" name="message" required maxlength="5000"></textarea></div>
      <button class="btn btn-dark" type="submit">Send message</button>
      <p class="form-msg" role="status"></p>
    </form>
  </div>
  <div class="wrap" style="margin-top:clamp(56px,7vw,96px)"><div class="map"><iframe title="Map showing 6565 Stirling Rd, Davie, Florida" src="{MAP}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div></div>
</section>'''

def page_404():
    links = "".join(f'<a class="btn btn-ghost" href="{L(p)}">{LABELS[p]}</a>' for p in OTHER_LIVE)
    return shero("Page not found", "Let’s get you home", "That page may have moved when we rebuilt the website. Try one of these instead.",
                 f'<a class="btn btn-gold" href="{L("home")}">Home</a>{links}<a class="btn btn-ghost" href="mailto:{CONFIG["contact_email"]}">Email us</a>')

PAGES = [
    # slug, title, group, builder
    ("home", "BASF | Home", "home", page_home),
    ("new-here", "I’m New | BASF", "about", page_new_here),
    ("about", "Our Church | BASF", "about", lambda: red_name(page_about())),
    ("leaders", "Our Leaders | BASF", "about", lambda: red_name(page_leaders())),
    ("beliefs", "Our Beliefs | BASF", "about", lambda: red_name(page_beliefs())),
    ("meetings", "Meetings | BASF", "meetings", page_meetings),
    *[(g["id"], f'{g["name"]} | BASF', "ministries", (lambda g=g: page_min_group(g))) for g in MIN_GROUPS],
    ("sunday-school", "Sunday School | BASF", "ministries", lambda: page_ministry("sunday-school")),
    ("youth", "Youth Meetings | BASF", "ministries", lambda: page_ministry("youth")),
    ("mens-prayer", "Men’s Prayer | BASF", "ministries", lambda: page_ministry("mens-prayer")),
    ("ladies-prayer", "Ladies’ Prayer | BASF", "ministries", lambda: page_ministry("ladies-prayer")),
    ("watch", "Messages | BASF", "watch", page_watch),
    ("gospel", "The Gospel | BASF", "gospel", page_gospel),
    ("contact", "Contact | BASF", "contact", page_contact),
    ("404", "Page not found | BASF", "", page_404),
]

DESC = "A Bible-centered assembly of families in Davie, Florida, gathered in the name of the Lord Jesus since 1990. Sunday Breaking of Bread at ⟦BB⟧, 6565 Stirling Rd."
THEMES = {"gold": "#000000", "midnight": "#0C1A2B", "kasavu": "#3A0E13", "palm": "#0B2B25", "morning": "#1D3352"}
THEME = CONFIG.get("theme", "gold") if CONFIG.get("theme") in THEMES else "gold"

# ---------- meeting times from content/site.json ----------
TOKENS = {"SS": "sunday_school", "BB": "breaking_of_bread", "FBH": "family_bible_hour",
          "LP": "ladies_prayer", "MP": "mens_prayer", "BS": "bible_study"}

def clock(hhmm):
    h, m = (int(x) for x in hhmm.split(":"))
    return f"{(h + 11) % 12 + 1}:{m:02d} {'PM' if h >= 12 else 'AM'}"

def apply_times(text):
    for tok, key in TOKENS.items():
        text = text.replace(f"⟦{tok}⟧", clock(CONFIG["meetings"][key]["time"]))
    return text

def card_for(m):
    """The Home page card a meeting appears on: its own, or a shared one such as Worship."""
    c = CONFIG.get("cards", {}).get(m.get("card", ""), {})
    src = c if m.get("card") else m
    return {"card": m.get("card", m["name"]), "blurb": src.get("blurb", ""),
            "img": photo(src["photo"]) if src.get("photo") else CHURCH_PHOTO["img"],
            "alt": src.get("photo_alt", "") if src.get("photo") else CHURCH_PHOTO["alt"]}

SCHEDULE_JS = "window.BASF_SCHEDULE=" + json.dumps([
    {"name": m["name"], "days": m["days"], "h": int(m["time"][:2]), "m": int(m["time"][3:]), "len": m["minutes"],
     "where": m.get("where", ""), "details": m.get("details", "contact"), "topic": m.get("topic", "visit"),
     **card_for(m)}
    for m in CONFIG["meetings"].values()], ensure_ascii=False) + ";"

FONT_FILES = [
    ("Inter Tight", "normal", "100 900", "inter-tight-latin-wght-normal.woff2"),
    ("Inter Tight", "italic", "100 900", "inter-tight-latin-wght-italic.woff2"),
    ("Instrument Serif", "normal", "400", "instrument-serif-latin-400-normal.woff2"),
    ("Instrument Serif", "italic", "400", "instrument-serif-latin-400-italic.woff2"),
    ("Graduate", "normal", "400", "graduate-varsity-subset.woff2"),   # capitals only, for the varsity "Youth"
]
def font_css(inline=False):
    out = []
    for fam, style, weight, f in FONT_FILES:
        if inline:
            import base64
            url = "data:font/woff2;base64," + base64.b64encode((SRC / "fonts" / f).read_bytes()).decode()
        else:
            url = f"/assets/fonts/{f}"
        out.append(f"@font-face{{font-family:'{fam}';font-style:{style};font-weight:{weight};font-display:swap;src:url({url}) format('woff2')}}")
    return "\n".join(out) + "\n"

FAVICON = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><rect width="44" height="44" rx="10" fill="#000"/>'
           '<g transform="translate(12 6) scale(.0505)" fill="#fff" color="#fff">' + LOGO_MARK + '</g></svg>')   # the logo's framed cross

INTRO_JS = ("<script>try{if(location.hash!=='#first-sunday'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)"
            "document.documentElement.classList.add('ld-on')}catch(e){}</script>")

# Where the site is live right now: link previews (texts, social media) need a full address to fetch the logo image
LIVE_ORIGIN = "https://basfonline.github.io" if HOST == "github-pages" else f"https://{CONFIG['domain']}"

def head(title, css, slug="home", favicon="/assets/favicon.svg"):
    url = f"https://{CONFIG['domain']}{L(slug) if slug not in ('', '404') else '/'}"
    return f"""<!DOCTYPE html>
<html lang="en" data-theme="{THEME}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{'<meta name="robots" content="noindex">' if HOST != "cloudflare" else ""}
<title>{title}</title>
<meta name="description" content="{DESC}">
<meta name="theme-color" content="{THEMES[THEME]}">
<link rel="icon" href="{favicon}" type="image/svg+xml">
<link rel="canonical" href="{url}">
{INTRO_JS if slug == "home" else ""}
<meta property="og:type" content="website">
<meta property="og:title" content="{"Believers Assembly of South Florida | Davie, FL" if title == "BASF | Home" else title.replace(" | BASF", " | Believers Assembly of South Florida")}">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{LIVE_ORIGIN}/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Believers Assembly of South Florida logo: a cross in a frame, Est. 1990">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{LIVE_ORIGIN}/share.png">
{css}
</head>"""

def build_site():
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST / "assets" / "fonts").mkdir(parents=True)
    (DIST / "assets" / "site.css").write_text(font_css() + CSS)
    (DIST / "assets" / "site.js").write_text(JS)
    (DIST / "assets" / "data.js").write_text(MSG_JS + "\n" + SCHEDULE_JS + "\n" + EVENTS_JS + "\n")
    (DIST / "assets" / "favicon.svg").write_text(FAVICON)
    for _, _, _, f in FONT_FILES:
        shutil.copy(SRC / "fonts" / f, DIST / "assets" / "fonts" / f)
    for lic in (SRC / "fonts").glob("LICENSE*"):
        shutil.copy(lic, DIST / "assets" / "fonts" / lic.name)
    if VIDEO_DIR.exists():
        shutil.copytree(VIDEO_DIR, DIST / "assets" / "video", ignore=shutil.ignore_patterns(".gitkeep"), dirs_exist_ok=True)
    for f in STATIC.iterdir():                     # _redirects, _headers, robots.txt, photos/
        if f.is_dir():
            shutil.copytree(f, DIST / f.name, dirs_exist_ok=True)
        else:
            shutil.copy(f, DIST / f.name)

    # Version tags make browsers fetch the new styles and scripts right after each update
    ver = lambda f: hashlib.sha1((DIST / "assets" / f).read_bytes()).hexdigest()[:10]
    css_v, js_v, data_v = ver("site.css"), ver("site.js"), ver("data.js")
    bodies = {}
    for slug, title, group, fn in PAGES:
        if slug != "404" and not live(slug):     # not finished yet: left off the site for now
            continue
        body = apply_times(fn())
        bodies[slug] = (title, group, body)
        html = (head(title, f'<link rel="stylesheet" href="/assets/site.css?v={css_v}">', slug)
                + f'\n<body data-page="{slug}">\n<a class="skip" href="#main">Skip to content</a>'
                + apply_times(header(slug, group))
                + f'\n<main id="main" tabindex="-1">{body}\n</main>'
                + apply_times(footer())
                + f'\n<script src="/assets/data.js?v={data_v}"></script>\n<script src="/assets/site.js?v={js_v}"></script>\n</body>\n</html>\n')
        (DIST / ("index.html" if slug == "home" else f"{slug}.html")).write_text(apply_times(html))

    pages = [slug for slug, *_ in PAGES if slug != "404" and live(slug)]
    (DIST / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>https://{CONFIG['domain']}{L(p)}</loc></url>\n" for p in pages) + "</urlset>\n")
    return bodies

def build_preview(bodies):
    """One HTML file with every page inside, for sharing a draft. Includes the colour picker."""
    def to_hash(s):
        s = s.replace('href="/"', 'href="#/home"')
        return re.sub(r'href="/([a-z][\w-]*)(\?[^"#]*)?"', r'href="#/\1\2"', s)
    templates = "".join(
        f'\n<template data-page="{slug}" data-group="{group}" data-title="{title}">{to_hash(body)}</template>'
        for slug, (title, group, body) in bodies.items() if slug != "404")
    favicon = "data:image/svg+xml," + FAVICON.replace("#", "%23").replace('"', "'")
    css = f"<style>{font_css(inline=True)}{CSS}</style>"
    html = (head("BASF | Home", css, "home", favicon)
            .replace(f'<html lang="en" data-theme="{THEME}">', f'<html lang="en" data-theme="{THEME}" data-bundle="1">')
            .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">' if HOST == "cloudflare" else '<meta charset="utf-8">')   # drafts stay out of Google
            + '\n<body data-page="home">\n<a class="skip" href="#main">Skip to content</a>'
            + to_hash(apply_times(header("", ""))).replace('aria-current="page"', '')
            + '\n<main id="main" tabindex="-1"></main>'
            + to_hash(apply_times(footer()))
            + templates
            + '\n' + THEMER
            + f'\n<script>{MSG_JS}\n{SCHEDULE_JS}\n{EVENTS_JS}</script>\n<script>{JS}</script>\n</body>\n</html>\n')
    html = html.replace('/assets/video/', 'assets/video/')   # only used once videos are prepared
    PREVIEW.mkdir(exist_ok=True)
    (PREVIEW / "believers-assembly-preview.html").write_text(apply_times(html))
    return len(html)

def serve(port=8080):
    """Local test server: clean URLs like the live site, and a pretend contact form."""
    import http.server, functools
    class H(http.server.SimpleHTTPRequestHandler):
        def do_GET(self):
            path = self.path.split("?")[0]
            if path != "/" and "." not in path.rsplit("/", 1)[-1] and (DIST / (path.strip("/") + ".html")).exists():
                self.path = path + ".html"
            elif not (DIST / path.lstrip("/")).exists() and path != "/":
                self.send_response(404); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers()
                self.wfile.write((DIST / "404.html").read_bytes()); return
            return super().do_GET()
        def do_POST(self):
            if self.path != "/api/contact":
                self.send_error(404); return
            body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
            print("\n--- Contact form (local test, no email sent) ---\n" + body.decode("utf-8", "replace"))
            self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers()
            self.wfile.write(b'{"ok":true}')
    print(f"Serving dist/ at http://localhost:{port}  (Ctrl+C to stop)")
    http.server.ThreadingHTTPServer(("", port), functools.partial(H, directory=str(DIST))).serve_forever()

if __name__ == "__main__":
    import sys
    bodies = build_site()
    size = build_preview(bodies)
    print(f"Built {len(PAGES)} pages into dist/  |  preview: preview/believers-assembly-preview.html ({size // 1024} KB)")
    print(f"Host: {HOST}  |  Theme: {THEME}  |  Form messages go to: {EMAIL}  |  Home video stored with the site: {'yes' if (VIDEO_DIR / f'hero-{HERO_CLIP}.mp4').exists() else 'not yet (streams from Mixkit)'}")
    if "--serve" in sys.argv:
        serve()
