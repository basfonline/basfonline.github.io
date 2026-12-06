# Believers Assembly of South Florida — website

The website for **believersassemblysf.org**. It's a plain website (HTML, CSS and JavaScript),
hosted free on Cloudflare, with the code kept here on GitHub. There's no WordPress, no plugins
and no database, so nothing needs updating or patching.

**First time setting it up?** Follow [DEPLOY.md](DEPLOY.md).

---

## How changes go live

1. Change a file here on GitHub (click the file, then the pencil icon).
2. Click **Commit changes**.
3. Cloudflare rebuilds the site automatically. It's live in about two minutes.

If something looks wrong afterwards, open the file's **History** on GitHub and restore the
previous version, or in Cloudflare go to *Workers & Pages → believers-assembly → Deployments*
and roll back to the last good one.

## Common changes

| To change… | Edit this | Notes |
|---|---|---|
| A meeting **time** | `content/site.json` → `meetings` | 24-hour clock: `"17:00"` is 5:00 PM. Every page updates. |
| A meeting **day** | `content/site.json` → `days`, then search `build.py` for the old day name (e.g. "Wednesday") | 0 = Sunday … 6 = Saturday |
| The site's **colors** | `content/site.json` → `theme` | `gold`, `midnight`, `kasavu`, `palm` or `morning` |
| Where contact-form messages go | `content/site.json` → `contact_email` **and** `wrangler.jsonc` (2 places) | The new address must be verified in Cloudflare Email Routing first (see DEPLOY.md). |
| **Happening this week** on the Home page | Until a calendar is connected: the `meetings` in `content/site.json`. After: just edit the church's Google Calendar. | To connect it, paste the calendar's *Public address in iCal format* (Google Calendar → the calendar's Settings → Integrate calendar; the calendar must be public) into `content/site.json` → `google_calendar_ics`. Events with "Zoom" as the location show *Contact for details*, never the Zoom link. |
| A **photo or blurb** on a *Happening this week* card | `content/site.json` → the meeting's `photo`, `photo_alt` and `blurb` (for a shared card such as *Worship*, under `cards`). For a Google Calendar event, add its title to `event_photos`; the event's description becomes its blurb. | Put the photo in `static/photos/` and write `"photos/your-file.jpg"`. `scripts/grade_photo.py` crops a photo to 10 × 7 and gives it the same warm look as the other cards. |
| **Which pages are on the site** | `content/site.json` → `pages_live` | Only Home and the three About pages (Our Church, Our Leaders, Our Beliefs) for now. Add a page’s name there when it is finished, and it appears in the menu and footer. |
| **Sermons** on the Messages page | Nothing. They're added every morning from YouTube. | To add or fix one by hand, edit `content/messages.json`. |
| Words on a page | `build.py` | Each page is a section starting `def page_…`. Search for the sentence you want to change. |
| A **photo** | Put the photo in `static/photos/`, then in `build.py` (the `IMG` list near the top) replace the stock id with `"photos/your-file.jpg"` | Real photos of the assembly are better than stock ones. |
| Old links that should forward | `static/_redirects` | One line per old address: `/old-page  /new-page  301` |

## What's in this folder

```
content/site.json      Settings: meeting times, colors, contact email, YouTube channel
content/about.json     Words for Our Church, Our Leaders and Our Beliefs (timeline, officers, beliefs)
content/messages.json  Sermon list (updated automatically from YouTube)
content/events.json    Calendar events for "Happening this week" (updated from Google Calendar once connected)
build.py               Builds every page into dist/ (the site that gets published)
src/                   Styles (site.css), behaviour (site.js) and fonts
static/                Files copied as they are: redirects, headers, robots.txt, your photos
assets/video/          Home page video clips (filled by the "Prepare hero videos" action)
worker/index.js        Sends contact-form messages to the church inbox
wrangler.jsonc         Cloudflare settings
scripts/               The YouTube and Google Calendar updaters, and the video preparer
.github/workflows/     The automatic jobs that run on GitHub
```

## Automatic jobs (GitHub → Actions tab)

- **Update messages from YouTube**: every morning. Adds new videos from the channel to the Messages page.
- **Update events from Google Calendar**: every morning. Copies the next two months of the church calendar to the Home page. Does nothing until `google_calendar_ics` is set.
- **Prepare hero videos**: run once by hand. Downloads and compresses the Home page clip so the site serves its own copy.
- **Publish to GitHub Pages**: puts the site on its free github.io address after every change. Delete it once the site runs on Cloudflare with the church domain.

## Trying changes on your own computer (optional)

You need Python 3. In this folder, run:

```
python3 build.py --serve
```

Then open http://localhost:8080. The contact form works there too, but only prints the message
in the terminal; it doesn't send email.

`python3 build.py` also writes `preview/believers-assembly-preview.html`: the whole site in one
file, with a color picker, that you can send to someone for feedback.

## Credits

Scripture from the King James Version. Stock video from Mixkit and photos from Unsplash, both
free to use. Fonts: Inter Tight and Instrument Serif, under the SIL Open Font License (see
`src/fonts/`).
