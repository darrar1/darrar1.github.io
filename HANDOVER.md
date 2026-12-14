# HANDOVER.md — Daryll Celestial's Portfolio
*Prepared by Claude (Fable) for whichever model continues this work. Read fully before editing anything.*

---

## 1. The person and the goal

Daryll Celestial — incoming 4th-year BSIT student, Philippines. Web & mobile
developer first; graphic designer and amateur photographer second (always this
order). Goals: (a) get hired after graduation, (b) win freelance clients.
Live site: **https://darrar1.github.io** (GitHub Pages, repo `darrar1.github.io`,
"Deploy from a branch" → main → root, `.nojekyll` present).

He is a **coding beginner**. He edits in VS Code + Live Server on Windows,
uploads via GitHub's web UI (drag-and-drop → Commit). Give him Ctrl+F search
strings, exact filenames, and one step at a time. Remind him about: the green
Commit button, hard-refresh (Ctrl+Shift+R), lowercase filenames (Pages is
case-sensitive), and checking F12 → Console when "nothing works." CRLF warnings
are harmless — tell him so if he asks again.

## 2. The files

| File | Role |
|---|---|
| `index.html` | Home. Preloader + hero + sections 01–06 + contact + footer. |
| `about.html` | About page. ID badge hero, intro, education, skill depth, experience. |
| `work-portal.html` | Case-study TEMPLATE (duplicate per project). |
| `CUSTOMIZE.md` | His self-service manual. **Update it whenever you change structure.** |
| `assistant.js` / `assistant.css` | **Ask DAR** chat assistant (Dec 2026), loaded with `defer` on every page. Built-in rule-based brain over `content/portfolio.json` (+ `assistant` block, edited in Admin → Ask DAR). Guards: topic/privacy/injection/abuse filters, 280-char + 40-turn limits, text-only rendering (no innerHTML). REF buttons scroll + draw an annotation frame (`.qa-spot`). Optional `assistant.endpoint` = the AI proxy below. Uses `div`s only — page CSS styles bare `section`/`header`. |
| `worker/ask-dar-worker.js` | **Ask DAR AI proxy** (Dec 2026) — a Cloudflare Worker the owner pastes into the Cloudflare dashboard (not served by Pages). Calls Google Gemini (free tier, owner's choice); holds `GEMINI_API_KEY` as a secret, reads live `content/portfolio.json`, strict on-topic system instruction, JSON-schema output `{answer, chips}`, origin allow-list, per-IP rate limit, input/answer caps. Default model `gemini-flash-lite-latest`, overridable with the `MODEL` variable. Setup: CUSTOMIZE.md §11. |
| `photos.html` | **darrarfs — Photographs** (Dec 2026; revised to collections). Separate photo magazine, own look (black, white, olive `#6b7a2a`/`#a9b863`; Instrument Serif + Inter self-hosted in `assets/photos/`). Owner rule: **no photo of his face anywhere in it except his own portrait on Behind the lens** (his choice) — it showcases his pictures, brand name `darrarfs`. Pages: cover (colour spotlight) · foreword · collections directory (scrollable list left [`data-vscroll` gets the wheel first], clip-path wipe picture right) · one page per collection in its style — `stack` (print stack, portraits), `sheet` (contact sheet + tag filters + colour loupe, events), `cinema` (Ken-Burns slideshow that develops B&W→colour, landscapes), `street` (tilted wall of 3 looping columns, each written twice for a seamless loop — the viewer de-duplicates by `data-k`; street), `gallery` (framed print on a lit wall, light follows the mouse via `--lx`, museum plaque; still life) · behind the lens (magazine profile: portrait blended onto the paper with `multiply` — needs a paper background on its own stacking context — and his story scrolling inside `.ab-body[data-vscroll]`, `--s` = reading progress; draft story written from his own lines, he replaces it) · contact. One CMS region `photos` = `R.photos` from `content.photos.albums`. Photos B&W via CSS grayscale, colour layer fades in. `images/photo-sample-*.jpg` are generated stand-ins ("Sample photos" tag while used). Don't reuse `--r` (registered length for the spotlight) or the class `top` (header) inside the magazine. Share image `images/photos-share.jpg`. |
| `resume.pdf`, `images/*` | User-supplied. `portrait.jpg` is the fallback profile photo; the live one is `basics.portrait` (Admin → Basics, CMS regions `portrait` on index.html and `badge-photo` on about.html). Everything else is uploaded through the admin. |

Everything is **hand-coded vanilla HTML/CSS/JS, single file per page, zero
dependencies, no build step**. This is a deliberate brand point (footer says
"designed & hand-coded"). Do not introduce frameworks, bundlers, or external JS.

## 3. The design concept — protect it

**"Engineering draft → blueprint."** Pearl paper with a faint drafting grid;
uppercase UI annotations as the vernacular (Space Grotesk via the `--ui` token since Nov 2026 — he found the old thin JetBrains Mono dull; only the Principles typewriter still uses mono); hairline rules; sharp
3px-radius buttons; numbered document sections (`01 / Selected work`) with
`Next — 0X / …` **bridge** links; footer as
a blueprint **title block**; **night mode** = the draft becoming the blueprint, switched by the header **theme toggle** (saved in localStorage `theme`, defaults to the OS setting)
(deep navy, glowing grid). Fonts: Sora (display), Inter (body), Space Grotesk
(annotations, buttons, menu). Tokens live in `:root`; index flips them wholesale under
`body.night`; about.html uses an indirection layer (`--bg/--fg/--hd/--ln/--srf`)
instead — **the two pages' variable systems differ; check before copying CSS
between them.**

When he brings inspiration from other portfolios (he will — Charn Phivnil,
Fudali, ForAI, Kristián Ulrych so far), the winning move every time has been
**translating the idea into draft vocabulary, never carbon-copying**.

## 4. Feature inventory (do NOT re-add or duplicate these)

**index.html** — Preloader: full-screen canvas **particle sphere** (~1,400
fibonacci-distributed dots, cursor/touch repulsion via pointer events, scanner
band every 7s, progress line, auto-lifts after 3.5s, any click/key skips;
skipped for `#hash` arrivals, same-session returns via `sessionStorage
lobbySeen`, and reduced-motion). Hero: giant name with per-letter hover, second
line stroke-outlined, rotating positioning word (`rotList` in JS), dimension
line "SCALE 1:1 — BUILT BY HAND", tilting portrait with crop marks, spec line.
Sections: 01 Work (bento: W.01 photo hero tile w/ stretched case-study link, W.02 wide, W.03/W.04 small; fills not borders; crop-mark hover; small tiles reveal their data-img faintly in-tile on hover (old floating #preview removed — it covered neighbouring tiles) + outcome
metrics + role labels; W.01 links to work-portal.html), 02 Capabilities (logo carousel, two JS-driven lanes over drafting rulers, logos glow on
mouse hover or touch-and-hold, scroll-velocity boost + skew, no hover-pause, pause button;
CDN masks from cdn.simpleicons.org, Adobe marks drawn inline), 03 Credentials (featured doc + ledger + LinkedIn button), 04 References
(quote cards, edited in the admin), 05 How I work, 06 Principles (kinetic
typography: typewriter / cursor-wave letters / progress+stamp / AI
Tab-autocomplete), Contact (animated heading, click-to-copy email). **Night mode is a header toggle** (`#themeBtn`) — the old scroll trigger was removed. Wow kit: grid spotlight
(#spot), crosshair cursor ring + click squeeze, paper grain, ghost numerals w/
parallax, self-drawing header rules, magnetic buttons. Header: expanding logo
(DAR → DARYLL CELESTIAL, crosshair dot), live sheet indicator (#loc). Footer:
status strip w/ pulsing live-dot + Top button, hover cells, live PH clock
(`phTime`), title block. **References section is COMMENTED OUT** (search
`HIDDEN REFERENCES`) — fake quotes removed by editorial decision; restore
instructions in CUSTOMIZE.md §8 (requires renumbering 04–06 back to 05–07).

**about.html** — ID badge on a lanyard (Nov 2026 rework: drops in once, real pendulum physics, drag/fling to swing, cursor brushing nudges it, 3D tilt + glare + foil hologram on hover; NO idle sway or cursor-chasing — he found that "cheap, like a flash animation"; status line is the `badge-status` CMS region; the ONLY
remaining cursor context label: "HI ^_^" on the badge). A1 Intro, A2 Education, A3 Skill depth
(logo depth chart: size/weight = level, bars draw in tier by tier, logos pop in, glow on hover/hold; 3-cell facts strip),
A4 Experience accordion. Own loc indicator (A1–A4), letter-hover on heading,
CTA "Seen enough? / See the work." blur-to-focus.

**work-portal.html** — Case template: meta strip, 3-stat outcome band, Problem→
Solution, figure plates, process rows, outcome + Code/Live buttons, next-sheet
handoff. Contains a visible "this is a template" disclaimer — **keep it until
he fills real content** (protects him from fake-metrics readings).

## 5. Code architecture & conventions

- `index.html` has **TWO `<script>` blocks**: a small standalone **gate script**
  right after the lobby markup (must survive main-script crashes — never merge
  them), and the main script at the end. Validate each block separately:
  `node --check` per block, not concatenated.
- Every page top has an **EDIT MAP** comment (Ctrl+F search keys). Placeholder
  spots are marked; some carry `(edit: your real result)` or `[EDIT]`.
- Guards everywhere: `prefers-reduced-motion` disables all animation (verify
  final states are visible!), `(hover:hover)` gates pointer effects, a
  `<noscript>` block unhides the hero and removes the preloader.
- Observers: `.reveal` fade-ups, `.idx` self-draw, rail dots + `#loc` labels
  (shared IntersectionObserver with an `idMap`), night toggles, per-effect
  observers in Principles.
- Copy voice: first person, specific, no slogans. Mono labels UPPERCASE.

## 6. Hard-won lessons — read twice

1. **Interrupted turns still execute.** Repeatedly, an assistant reply appeared
   empty/cut off but its tool calls HAD partially or fully applied — sometimes a
   *different variant* than later attempted. **Always audit with `grep -c` on
   distinctive markers before applying anything**, and use Python
   `assert s.count(x) == 1` string surgery so mismatches abort before writing.
2. **Exact-string replaces die on formatting drift** (a `140px 140px, 140px`
   space variant silently no-op'd once and doubled the dot grid). Probe the
   real file text first; verify counts after.
3. **Bugs that shipped and were fixed** (don't reintroduce): `cDown` TDZ crash
   (declare-before-rAF-loop!), duplicate const declarations from double-applied
   blocks, `tbClock` null crash killing everything after it, orphaned `.`
   outside the logo, loc indicator overlapping nav (now in a `.brand` group).
   A single JS error halts everything after it — that's WHY the gate script is
   standalone.
4. **GitHub Pages quirks he hit**: stuck deployments (fix: Settings→Pages source
   toggle + fresh commit; `.nojekyll` added), Actions red-X reading, and one
   AI-generated bad advice episode (a Node build workflow for a no-build site —
   he pastes external AI advice sometimes; sanity-check it against his actual
   setup before endorsing).

## 7. His taste (learned the hard way)

Likes: night-mode flip, the ID badge, kinetic typography, the particle sphere,
minimal-but-alive, "wow" moments that mean something. Dislikes/rejected: word
spheres ("cringe"), giant marquee footers, ink-wash/breathing backgrounds,
context cursor labels (except the badge's), anything that "shouts AI CODED" —
emoji icons, uniform card grids, centered-everything, slogan copy. He responds
well to honest RED TEAM framing and has now **granted editorial judgment**:
push back when a request would hurt the portfolio.

## 8. Content status & the ONLY remaining work

**Everything personal is still placeholder** except his name/photos he's added
locally: email `hello@example.com`, social `href="#"`, LinkedIn `your-username`,
all four projects, all certs, case-study content,
education/experience details, `resume.pdf`. Two items need his conscious
sign-off: **P.04 "AI-assisted. Human-accountable."** (a public promise he must
actually keep — keep only if he owns it) and **References** (restore only with
real, permissioned quotes).

**The design phase is DECLARED FINISHED** — communicated and agreed. The next
session's job is to help him fill real content, then do one final proofread/QA
pass (link check, image check, mobile check, console check). If he asks for new
features, the right first response is gentle pushback: every hour on effects
now has negative return. He knows this; hold the line kindly.

*— Fable, July 2026. It was a good build. Take care of it — and of him.*

## 9. Content admin (added Nov 2026) — read CLAUDE.md

Content now lives in `content/portfolio.json` and is edited through a private admin at `/admin/` (Shift + | on any page). Security: fine-grained GitHub token (this repo, Contents read/write), stored only AES-GCM-encrypted with a PBKDF2 passphrase key, memory-only when unlocked, 15-minute idle lock, strict CSP, no third-party scripts. Publishing = one Git commit through the GitHub API (content JSON + regenerated pages + images).
CMS sections are marked `<!-- CMS:name -->` in index/about/work-portal; their markup comes ONLY from `admin/templates.js`. After any template change run `node admin/tools/regenerate.mjs`, then `--check`. `work-portal.html` doubles as the template for new case-study pages.
**Plates (photo/design gallery + lightbox) was removed in Nov 2026 at his request** — sections renumbered (05 How I work, 06 Principles). Don't re-add it unless he asks. Full rules: `CLAUDE.md`.
