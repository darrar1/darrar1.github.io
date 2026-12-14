# CUSTOMIZE.md — Edit your portfolio without any AI help

Every page also has an **EDIT MAP** comment at the very top — open the file, and the map tells you what to Ctrl+F. This guide is the full version.

**Golden rules**
1. Only change the words BETWEEN tags: `<h3>Change this</h3>` — never delete the `<...>` parts.
2. After every change: Save (Ctrl+S), check in Live Server, upload to GitHub when happy.
3. To add another of something (a cert, a project, a quote): copy an entire block from its opening tag to its matching closing tag, paste it below, then edit the copy.
4. Filenames are case-sensitive online: `Photo.JPG` is not `photo.jpg`.

---

## 0. The admin page — the easy way (recommended)

Most content is now edited in your private **admin page** instead of in the HTML: projects, case studies, skills, credentials, experience, references, hero words, the facts strip and your resume. Sections still edited by hand (this guide): How I work, Principles, contact links, footer.

> ⚠ Never hand-edit HTML between `<!-- CMS:name -->` markers — the admin rewrites those sections on every publish (it warns you first).

**One-time: go live.** Upload/push *all* the new files (including the `admin/` and `content/` folders) to GitHub. The admin reads your site from GitHub, so it only works after that.

**One-time per device: connect GitHub**
1. GitHub → your photo → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Name: `portfolio admin` · Expiration: **90 days**.
3. Repository access: **Only select repositories → darrar1.github.io**.
4. Permissions → Repository permissions → **Contents: Read and write**. Nothing else.
5. Generate, then copy the token (it starts with `github_pat_`).
6. On your site press **Shift + |** (on a phone: open `darrar1.github.io/admin/`). Paste the token, choose a passphrase of 12+ characters (not your GitHub password), press **Encrypt & continue**. The token is stored only encrypted, only in that browser.

**Every time:** Shift + | → passphrase → edit → **Preview** → **Publish**. The site updates in about a minute. It locks itself after 15 minutes idle, or press **Lock**.

**Photos:** upload any JPG / PNG / WebP — the admin resizes it, strips location data and names the file for you.

**Safety:** turn on two-factor login for your GitHub account. If a device is lost or you suspect anything, delete the token on GitHub (Fine-grained tokens → Delete) — the encrypted copy becomes useless. When the token expires, the admin says GitHub rejected it: click *Remove the saved key from this device* and repeat the one-time steps. Every publish is a commit, so any change can be undone from the repository history.

---

## 1. Your identity
| What | File(s) | Ctrl+F | Change |
|---|---|---|---|
| Email | all pages | `hello@example.com` | Replace EVERY occurrence (button text AND `mailto:` links) |
| LinkedIn | index.html | `your-username` | Your real LinkedIn handle |
| Socials | index.html | `href="#" target="_blank"` | Put real profile URLs in place of `#` |
| Rotating hero words | index.html | `rotList` | Edit the list: `['small businesses','student orgs',...]` |
| "Currently" line (role + where you work) | Admin → Basics | Current role / Where you work | Edit in the admin, not the HTML |
| Resume | header (every page), Home hero, about.html | `Resume.pdf` | Your resume lives at `images/Resume.pdf`. To update it, replace that file and keep the exact name (capital R — GitHub Pages is case-sensitive) |

**Icon buttons** (Code, Live, View, socials) have no visible text. Their name for screen readers is the `aria-label` (socials) or `data-label` (Code / Live / View) — keep it when you edit the link.

## 2. Images
All images live in the `images/` folder. Ctrl+F `images/` in each file to see what is expected:
- Profile photo (hero portrait + About ID badge) — change it in **Admin → Basics → Profile photo** (Choose File → Publish). `images/portrait.jpg` is the original/fallback.
- `images/cert-featured.jpg` — featured certificate screenshot
- `images/case-portal-1.jpg`, `case-portal-2.jpg` — case-study screens
Resize photos to about 1500px wide before adding (smaller file = faster site).

## Capabilities logos (index.html)
Ctrl+F `LOGOS`. Each tool is one `<li>` line. To add one, copy a line and change the name in `aria-label` / `title` and in the URL: `https://cdn.simpleicons.org/<name>` (find names at simpleicons.org — e.g. `typescript`, `firebase`, `kotlin`). The carousel repeats the logos by itself; you only list each tool once.

## 3. Projects (index.html)
Ctrl+F `work-row`. The projects are a bento grid of 4 tiles — keep the order, the tile sizes come from it:
- **W.01 (big photo tile)** — your best project. Its photo is the `<img>` inside `w-photo` (use a real screenshot); the whole tile opens its case study. It is the only tile with a `.desc` sentence.
- **W.02–W.04** — title, `.outcome`, role (`w-role`), stack (`w-stack`). `data-img="..."` is the faint photo that appears inside the tile on hover.
- `.outcome` — your REAL result (delete the "(edit: ...)" note)
- `Code` / `Live` icons — put your GitHub repo + deployed URL in the two `href="#"`

## 4. Case-study pages
`work-portal.html` is a template. For each new project:
1. Copy the file, rename it (e.g. `work-inventory.html`)
2. Edit title, meta strip, the 3 stats, Problem/Solution, screens, process, outcome
3. On index.html, point that project's title link at the new file

## 5. Certifications (index.html)
- Featured: Ctrl+F `Latest credential` — title, issuer, description, screenshot, and the `View credential` link (paste your verification URL over `#`)
- Grid: Ctrl+F `cred-row` — issuer / title / date / link per row. Copy a whole row to add one.
- LinkedIn button: Ctrl+F `your-username`

## 6. About page
- Intro paragraph: Ctrl+F `Kumusta! I'm Daryll`
- Education: Ctrl+F `edu-row` (note the "(edit me)" marks)
- Skills (logos by level): Ctrl+F `SKILLS`. Move a `<li>` line into the Proficient / Working / Exposure column to change its level; copy a line to add a tool (logo names at simpleicons.org)
- Facts strip (Origin · Off-hours · Building toward): Ctrl+F `class="facts"`
- Experience accordion: Ctrl+F `acc-item` — title, dates, bullets. Copy a whole `acc-item` to add one.
- ID badge fields (school, program, class of): Ctrl+F `Class of` in about.html. The badge's Status comes from the admin's Status field.

## 7. Principles (index.html)
Ctrl+F `prin-row`. Each has a `data-fx` (leave it alone) and its text. P.01's text lives in `data-text="..."`.
WARNING: P.04 and the "Full transparency" note make promises about how you work — keep them only if true for you; otherwise reword or delete that `prin-row` plus the `.honest` block.

## 8. Quotes / References (index.html)
Ctrl+F `class="quote"`. **These are fake placeholders — never deploy them as-is.** Replace with real quotes (ask a professor or client — people usually say yes), or delete the whole `<section id="refs">...</section>` and the bridge link pointing to `#refs` until you have real ones.

## 9. Footer
Ctrl+F `tb-cell` — Project / Drawn by / Location / Revision text. Bump the revision number when you ship changes.

## 10. Colors & fonts (advanced)
All colors live in ONE place: the `:root{...}` block at the top of each file's CSS (`--azure`, `--pearl`, `--ink`...). Night-mode colors are in `body.night{...}`. Change a variable once and it applies everywhere.

## 11. Ask DAR — the chat assistant
The "Ask DAR" button (bottom-right on every page) answers visitors' questions about you.

- **What it knows:** it reads `content/portfolio.json` live — Projects, Skills, Experience, Credentials, References and Basics are picked up automatically every time you publish. Things it can't find there (who you are, education, email, links, availability, how you work, principles) live in **Admin → Ask DAR (chat)**.
- **Teach it something new:** Admin → Ask DAR → **Custom answers**. Give an example question, some trigger words (comma-separated) and the answer. Example: question "Do you do photography?", trigger words `photography, camera, photos`.
- **Safeguards (built in, nothing to set up):** it only talks about you; off-topic questions, private questions (age, address, phone number, relationships, salary, family…), trick prompts ("ignore your instructions…") and rude messages get a polite decline. Max 280 characters per question, 40 questions per visitor session. Everything is shown as plain text, never as HTML.
- **Privacy:** with no AI endpoint set, it runs entirely in the visitor's browser — nothing they type is sent anywhere. With the AI switched on (below), questions that pass the built-in safeguards go to your Cloudflare Worker and Google's Gemini API to be answered.
- **Turn it off:** Admin → Ask DAR → untick "Show the chat on the site" → Publish.
- **Files:** `assistant.js` (brain + UI) and `assistant.css` (look). Both are loaded on every page, including new case-study pages.

### Switching on real AI (Google Gemini — free)
The site is static, so an API key must **never** go in the site's files or in `content/portfolio.json`. The key lives in a small free proxy — a Cloudflare Worker — whose code is in `worker/ask-dar-worker.js`. The Worker:

- reads your live `content/portfolio.json` (so whatever you publish in the admin is what the AI knows),
- gives Gemini strict rules: only talk about Daryll, only use facts from the portfolio, decline private/off-topic/trick questions, short plain-text answers,
- only accepts requests from your site, limits each visitor to 8 questions a minute and 40 an hour, and caps question length and answer length,
- returns `{ "answer": "...", "chips": [...] }` to the chat.

With the AI on, it understands typos, broken English, Tagalog/Taglish and other languages, and replies in the visitor's language. The built-in safeguards in the browser still run first (injection attempts, insults, private questions about you and clearly off-topic questions are declined instantly without using the AI), and if the Worker is slow (15 s), fails, or Gemini's free daily quota runs out, the chat quietly uses its built-in answers.

**Cost:** free. Gemini's free tier (Google AI Studio) and Cloudflare's free Workers plan are both enough for a portfolio. Free-tier limits change from time to time; check them in AI Studio. Note: on Google's free tier, Google may use what visitors type to improve its products — the chat's footer already tells visitors it's AI-assisted, and they shouldn't type private info anyway.

**One-time setup (about 10 minutes):**

1. **Get a free Gemini API key.** Go to aistudio.google.com → sign in with Google → **Get API key → Create API key**. Copy it for step 4. No credit card needed.
2. **Create the Worker.** Go to dash.cloudflare.com → **Workers & Pages → Create application → Start with Hello World!** → name it `ask-dar` → **Deploy**.
3. **Paste the code.** Click **Edit code**. Click inside the editor, press **Ctrl+A, then Delete** so it is completely empty. Open https://raw.githubusercontent.com/darrar1/darrar1.github.io/main/worker/ask-dar-worker.js → Ctrl+A, Ctrl+C → paste into the empty editor → **Deploy**. (Check: line 1 is `/**`, and Ctrl+F "Hello" finds nothing.)
4. **Add the key as a secret.** Worker page → **Settings → Variables and Secrets → Add** → Type **Secret**, name `GEMINI_API_KEY`, value = your key → **Deploy**. (Secrets are encrypted; nobody, including visitors, can read them.)
5. **Test it.** Open your Worker's address — `https://ask-dar.dardecides.workers.dev`. You should see `{"ok":true,"service":"Ask DAR"}`.
6. **Connect the site.** Admin (Shift + |) → **Ask DAR (chat) → AI endpoint** → paste that address → **Publish**. After ~2 minutes the chat's status reads "AI-assisted · on topic only".

**Spam protection (built in, no setup).** Spam never reaches Gemini, and abuse can't cost you money:

| Layer | What it stops |
|---|---|
| Visitor's browser | Links, character floods ("!!!!!…"), one word repeated, symbol junk → declined instantly. More than 7 questions in 20 s → 20-second pause. The same question asked again (or a suggestion tapped twice) → the earlier AI answer is reused. Max 30 AI answers per browser per day, then built-in answers. |
| Worker (holds even if someone skips your site) | Only your site may call it. Per visitor: 6 a minute, 30 an hour, 60 a day. All visitors together: 30 a minute. Spam/repeat checks again. Repeated questions answered from memory instead of calling Gemini. Over any limit → the site quietly uses its free built-in answers. |
| Google & Cloudflare | Gemini's free tier just stops for the day when its quota is used up — it never bills you **as long as you don't turn on billing in AI Studio / Google Cloud**. Cloudflare's free plan likewise stops (no charge) at 100,000 requests a day. |

*Optional — stronger daily limits.* The Worker's per-day counters live in memory, and Cloudflare runs your Worker on many servers. To make "60 a day per visitor" and a site-wide daily cap exact: Cloudflare → **Storage & Databases → KV → Create** (name it `ask-dar`), then **ask-dar Worker → Settings → Bindings → Add → KV namespace**, variable name `ASK_DAR_KV`, pick the namespace → Deploy. Set the site-wide cap with a Text variable `DAILY_LIMIT` (default 400 AI answers a day).

**Not getting AI answers?** If the chat says "AI-assisted" but answers in the built-in style (it fell back), open `https://ask-dar.dardecides.workers.dev/?check`. It runs one test question and shows either `"ok": true` with Gemini's answer, or which step failed and Google's error message: `secret` = add/re-deploy `GEMINI_API_KEY`; `404 … not found` = set the `MODEL` variable to another model name; `429` = free quota used up; `User location is not supported` = Google blocks the region the request came from.

**Optional settings** (Worker → Settings → Variables, type *Text*):

| Name | What it does |
|---|---|
| `MODEL` | Which Gemini model answers. Default `gemini-flash-lite-latest` (fast, most generous free limits; always the newest Flash-Lite). `gemini-flash-latest` gives smarter answers but is slower and has a smaller free daily quota. |
| `ALLOWED_ORIGINS` | Extra sites allowed to use the Worker, comma-separated — e.g. `http://localhost:8080` to test with a local server. Your GitHub Pages address is always allowed. |
| `DAILY_LIMIT` | Most AI answers per day for the whole site (default 400). Needs the optional `ASK_DAR_KV` binding above to be exact. |
| `SITE_URL` | Where `content/portfolio.json` is read from. Default `https://darrar1.github.io`; change it only if you move to your own domain. |

For a stronger rate limit across all of Cloudflare's servers, add a **Rate limiting** binding named `RATE_LIMITER` (Settings → Bindings) if your dashboard offers it; the Worker uses it automatically. Without it, the built-in limiter still applies per server.

**Updating the Worker later:** when `worker/ask-dar-worker.js` changes in this repo, repeat step 3 (empty the editor, paste, Deploy). Your secret and settings stay.

**Turning the AI off:** clear the AI endpoint in the admin and publish — the chat goes back to built-in answers instantly. To revoke access completely, delete the key in AI Studio.

## Deploying changes
Edit locally → check with Live Server → GitHub repo → Add file → Upload files → drag the changed file(s) → Commit changes → wait ~2 min → hard refresh (Ctrl+Shift+R).

---

## 8. Two editorial decisions (July 2026) — and how to reverse them

**The lobby is now a preloader, not a gate.** The particle sphere plays for
3.5 seconds with a progress line, then lifts itself; any click or key skips it
early. Nobody is forced to click to reach your work. To change the duration,
Ctrl+F `3500` (the timer) and `3.5s` (the bar animation) in `index.html` — keep
them equal.

**References are live** and edited in the admin page (Admin → References). Only add real quotes, with the person’s permission.


## 12. Photographs — darrarfs, your photo magazine

`photos.html` (the **Photographs** button in the menu) is a separate black-and-white magazine for your photography. Pages: cover → foreword → **collections directory** → one page per collection → behind the lens → contact. Edit it all in **Admin → Photographs**:

- **Collections** — *+ Add collection*, give it a **Name**, a small line and one sentence, then pick a **Page style**:
  - *Print stack* — prints you flip through (made for portraits)
  - *Contact sheet* — film frames with filter buttons and a magnifier (made for events). Each photo's **Group** (e.g. Weddings, Birthdays, Event coverage) makes the filter buttons.
  - *Full-screen slideshow* — plays by itself, each photo slowly turns from black & white to colour (made for landscapes)
  - *Street wall* — tilted columns of photos drifting up and down past each other; hovering stops them (made for street photography)
  - *Gallery wall* — one framed print at a time under a picture light, with a museum label; ← → changes the piece (made for still life)
- Inside a collection, **+ Add photo** → choose the file, optional title and caption. **↑ Up / ↓ Down** sets the order (also the order of collections in the directory).
- Upload photos in colour: the site shows them in black & white and brings the colour back on hover / in the viewer.
- **Cover photo** — one of your best shots (not a photo of you). **Cover title** is the giant word (darrarfs).
- **Behind the lens** — a magazine-style profile: **Your portrait** (shown big in black & white; a plain white or light background melts into the page), your name, an opening line, **Your story** (as long as you like — an empty line starts a new paragraph; visitors scroll it inside the page) and an optional **Pull quote** shown large in the middle. The story starts as a draft — rewrite it in your own words.
- The photos it starts with are **samples** (a "Sample photos" tag shows at the top until none are left) — replace or delete them.

Press **Preview → Photographs** to check before publishing (the preview shows the pages stacked, without animation). If you change the cover, ask Claude to re-make `images/photos-share.jpg` (the link-preview picture).

## Share image (link preview)
`images/share-card.jpg` (2400×1260) is what Facebook, Messenger, LinkedIn and X show when someone pastes your link — set by the `og:` tags in the `<head>` of `index.html` and `about.html`. It's a fixed picture: if you change your photo or role in the admin, ask Claude to re-make it. After replacing it, paste your link into developers.facebook.com/tools/debug and click **Scrape Again** so Facebook drops its old copy.
