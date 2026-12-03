# Launching the website (one-time setup)

This moves believersassemblysf.org from Wix to GitHub + Cloudflare. After this, the only
yearly cost is the domain (about $11).

**Do it in this order.** The Wix site stays online until step 5, the switch-over. Start at least
**3 weeks before the Wix renewal date** so there's time for the domain transfer in step 7.

You'll need about 2 hours in total, spread over a few days.

---

## 1. Create the church accounts (30 minutes)

Use the **church Gmail** for both, not a personal email, so the site never depends on one person.

- **GitHub**: sign up at github.com. Turn on two-factor sign-in (Settings → Password and authentication).
- **Cloudflare**: sign up at dash.cloudflare.com/sign-up. Turn on two-factor sign-in. Later, add a
  second trusted person under *Manage Account → Members*.

## 2. Put the code on GitHub (15 minutes)

> **Already on GitHub under a volunteer?** Don't copy it; hand it over, so the history and the
> automatic jobs come along.
> - If it's in a GitHub **organization** (for example `basfonline`): *Organization → People → Invite
>   member*, invite the church's account with the **Owner** role, and once accepted, remove the volunteer.
> - If it's in a volunteer's **personal** account: in the repository, *Settings → General → Danger
>   Zone → Transfer ownership*, and enter the church's GitHub account.
>
> Then skip to step 3.

1. On GitHub, click **New repository**. Name it `website`. Private is fine. Don't add a README.
2. Upload this folder. The easiest way is **GitHub Desktop** (free): *File → Add local repository*,
   choose this folder, click *create a repository*, then **Publish repository** to the `website` repo.

   Or with the command line:
   ```
   git init && git add . && git commit -m "First version of the new website"
   git branch -M main
   git remote add origin https://github.com/<church-account>/website.git
   git push -u origin main
   ```
   (Uploading through the GitHub web page skips the hidden `.github` folder, so use one of the two
   ways above.)

## 3. Connect Cloudflare to GitHub (10 minutes)

1. In Cloudflare: **Workers & Pages → Create → Import a repository**.
2. Connect GitHub when asked, and allow access to the `website` repository.
3. Settings:
   - **Project name:** `believers-assembly`
   - **Build command:** `python3 build.py`
   - **Deploy command:** `npx wrangler deploy` (the default)
4. Click **Deploy**. After a minute you get a test address like
   `believers-assembly.<something>.workers.dev`. Send it to the elders to look over.

From now on, every change committed on GitHub goes live by itself.

> **Tested it in a personal Cloudflare account first?** Do this step again in the church's account,
> because the website and the domain must live in the same Cloudflare account. All the settings are
> in the code, so it takes about 10 minutes. Then delete the test copy from the personal account.

> Until step 6, the contact form can't send email yet. It opens the visitor's own email
> app instead, so nothing is lost.

> **Was the site on GitHub Pages (a github.io address) until now?** Once the Cloudflare address works,
> delete `.github/workflows/github-pages.yml` and turn Pages off in *Settings → Pages*, so there is
> only one copy of the site.

## 4. Store the Home page videos (5 minutes)

On GitHub, open the **Actions** tab. If asked, click to enable workflows. Then choose
**Prepare hero videos → Run workflow**. In a few minutes it saves the compressed Home page clip (a few MB) to
`assets/video/`, and Cloudflare republishes the site with them.

The **Update messages from YouTube** job needs nothing. It runs every morning by itself.
(You can click *Run workflow* on it once to check that it works.)

To show the church's Google Calendar under **Happening this week**: make the calendar public (Google Calendar →
the calendar's Settings → Access permissions), copy its **Public address in iCal format** (Settings → Integrate
calendar), paste it into `content/site.json` as `"google_calendar_ics"`, and save. Then run
**Update events from Google Calendar → Run workflow** once. After that it updates every morning, and the weekly
meeting list in `site.json` is no longer used on the Home page.

## 5. Switch-over: point the domain at Cloudflare (30 minutes, then a short wait)

Do this once the elders have approved the test address, on a weekday evening rather than near a
Sunday. The Wix site goes offline at step **b** and the new one appears at step **d**, usually
within an hour.

**a. Add the domain to Cloudflare.**
*Cloudflare → Add a domain →* `believersassemblysf.org` *→ Free plan.* Cloudflare shows you
**two name servers**. Keep that page open.

**b. In Wix, hand the domain's DNS to Cloudflare** (the domain stays registered at Wix for now).
1. Unassign the domain from the Wix site.
2. *Wix → Domains →* the ⋯ next to the domain *→ Manage DNS records.*
3. In **Nameservers**, click **Use custom nameservers**, enter Cloudflare's two name servers, and
   click **Switch nameservers**. If Wix shows **DNSSEC** as on, turn it off first.

> **If Wix doesn't offer "Use custom nameservers":** get the transfer code from Wix (step 7a),
> transfer the domain to a registrar that lets you change name servers, such as Porkbun
> (about $12 a year), and set its name servers to Cloudflare's there.

**c. Wait until Cloudflare shows the domain as Active.** Usually minutes, sometimes up to a day.
If the church receives email at an `@believersassemblysf.org` address today, check under
*DNS → Records* that Cloudflare copied the **MX** records from Wix.

**d. Put the new site on the domain.**
*Workers & Pages → believers-assembly → Settings → Domains & Routes → Add → Custom domain.*
Add `believersassemblysf.org`, then `www.believersassemblysf.org`. If Cloudflare says old Wix
records are in the way, let it replace them. The secure padlock (https) is set up automatically.

## 6. Turn on church email (10 minutes)

*Cloudflare → the domain → Email → Email Routing → Enable.*

1. Under **Destination addresses**, add `southfloridabelieversassembly@gmail.com`. Cloudflare sends
   that inbox a confirmation link; click it.
2. Under **Routing rules**, create `info@believersassemblysf.org` → send to that Gmail. Add others
   such as `prayer@` if you like.
3. Connect the contact form. On GitHub, open `wrangler.jsonc`, click the pencil icon, find the line
   that starts with `// "send_email"`, delete the two slashes at its start, and click
   **Commit changes**. Cloudflare republishes the site in about a minute.

The contact form now sends messages to the Gmail from `website@believersassemblysf.org`.
Replying answers the person who wrote.

> If the church ever uses a different inbox, change it in `content/site.json` and
> `wrangler.jsonc`, and verify the new address here first.

Then check, on a phone and a computer:

- [ ] Every page in the menu opens.
- [ ] The Home page video plays. **If iPhones show a black video**, follow Cloudflare's guide
      *"Issues with MP4 videos on iOS and Safari"* (a caching setting for .mp4 files). Even
      before that, the Home page falls back to animated photos, so it never looks broken.
- [ ] A test message from the Contact page arrives in Gmail.
- [ ] An old Wix link like `believersassemblysf.org/contact-us` lands on the new Contact page.

## 7. Move the domain registration to Cloudflare (a few days, mostly waiting)

This saves money: Cloudflare charges the domain's wholesale price, about $11 a year. (If you used
Porkbun in step 5b, the domain has already left Wix. You can stay there, or move it to Cloudflare
60 days later the same way.)

**a. Get the transfer code from Wix.** First check you can read the inbox listed as the domain's
**registrant contact** in Wix, because the code goes there.
*Wix → Domains →* the ⋯ next to the domain *→ Transfer away from Wix → Transfer Domain →
I Still Want to Transfer.*

**b. Start the transfer in Cloudflare.** *Cloudflare → Domain Registration → Transfer Domains*,
select the domain, paste the code and pay for one year (this adds a year to the expiry date).
Approve the confirmation email if one arrives. It usually finishes within a few days. Auto-renew is
on by default; keep a card on file.

A domain can't be transferred within 60 days of being registered or last transferred. If that
applies, wait, and keep the domain renewed at Wix until then.

## 8. Cancel Wix (last)

Only once everything above works **and the domain transfer shows as complete**:
download any photos or files you uploaded to Wix, then **turn off auto-renew and cancel the
Wix plan**. Don't let the domain itself expire while it's still registered at Wix.

---

## Later: keeping it running

- **Weekly:** nothing. Sermons are added automatically.
- **When something changes:** see the table in README.md.
- **Yearly:** the domain renews itself (about $11). Send a test message from the Contact page now and then.
- **People:** keep at least two people with access to GitHub, Cloudflare and the church Gmail.
