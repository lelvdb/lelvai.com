# Nebula handoff — lelvai.com (fix round, deploy 822b299b)

Handoff record for Codex. Branch `muse/nebula-handoff` on `lelvdb/lelvai.com`.
Live site: https://lelvai.com/ (also https://lelvai.pages.dev/).

## Pointers

- **Branch:** `muse/nebula-handoff` — https://github.com/lelvdb/lelvai.com/tree/muse/nebula-handoff
- **Code HEAD on branch (fix round):** `016141bbc978b5418caf0709d2199ce36e448e4d`
  ("site: fix round — B1 RTL, terminal, 320px status, Light logo, preview offline (deploy 822b299b)")
- **Draft PR:** https://github.com/lelvdb/lelvai.com/pull/1 (Draft, #1)
- **Current live version:** deploy **`822b299b`** (2026-12-07 02:07 CST, 86 files, production),
  deployment ID `822b299b-36a2-4f99-be20-dc063df9598a`, https://822b299b.lelvai.pages.dev
- **Versions live:** styles.css **v15**, i18n/adapter.js **v9**, locales **v9**
- **Superseded:** deploy `bbbe30e2` (2026-12-07 01:12, 85 files, v14/v9/v9) — it shipped with
  live B1 (RTL desktop hero overlap). Do not roll back to it unless the fix round itself regresses.
- **Main:** synced to this deploy (see "Repo sync" below).

## What this round fixed (all 6 acceptance items)

Acceptance baseline: `~/workspace/verification/nebula-handoff-acceptance/REPORT.md`
(15 items: 14 passed, 1 blocking B1). All 6 items below are fixed and independently re-verified
(`~/workspace/verification/nebula-fix-verify/REPORT.md` — 7/7 passed, 0 blocking).

1. **B1 (blocking): RTL desktop Nebula hero — text over the portrait's face.**
   Cause: `.hero-inner` uses `margin-inline: 0` (flips right in RTL, x 640–1260) while
   `.hero-figure` uses physical `right: 48px` (stays right, x 490–1232).
   Fix: on desktop (`min-width: 769px`) anchor the text column to the left in RTL —
   `[dir="rtl"][data-theme="nebula"] .hero-inner { margin-inline-start: auto; text-align: right; }`
   (`styles.css` ~1771). Figure, mist and veil untouched. Note: the first idea (mirror the
   figure left) was tried and FAILED in testing — the face sits right-biased in the image
   (x 67–89%), moving it put the face under the text column (slogan still overlapped 2727px²).
   Also note: `[dir="rtl"] [data-theme="nebula"]` (with a space) never matches — both
   attributes live on the same `<html>` element. Other physical `right`/`left` were audited;
   none else overlaps text (nav panels use symmetric left+right, decor is aria-hidden under
   `overflow: clip`).
   Evidence: ar + fa at 1280px, slogan / hero-sub / both buttons / terminal / h1 / eyebrow
   overlap with the face bbox all **0** (baseline 6336/4293/5236/1646/9911 px²); LTR 1280
   regression all 0, figure right edge still 1232 (= 1280−48); 393px ar all 0, face in first screen.
2. **Terminal first line past the 2s line.** Baseline: first Chinese prose line at 1991ms
   (acceptance) / 2495–3132ms (fix-round re-measure). Delay sources: render-blocking Google
   Fonts (~600ms in sandbox, blocked all scripts), terminal script at body end, waiting for
   i18n init + 26ms/char typing. Fix (`index.html`): Fonts non-blocking
   (`media="print" onload="this.media='all'"` + `<noscript>` fallback); terminal script moved
   to right after `</header>`; commands type immediately (identical in all 41 dicts), only prose
   output lines wait for the dictionary (25ms poll, 3s cap, fallback snapshot); typing
   2 chars/10ms, line gap 420→100ms; head inline script preloads this session's dictionary
   (fetch ~900ms → ~85ms, i18n init 676–1535ms → 471–802ms).
   Evidence: Chinese fresh load 6 runs **977–1336ms** (fix worker), independent re-verify
   5 runs **820–1581ms** (median 919, all < 2000ms); **0 English prose lines in 8s** in all runs;
   English first line 818/795ms; reduced-motion 8 static lines intact; zh→en switch restarts terminal.
   Note: margin is thin under CPU contention (worst 1581ms ≈ 419ms to the 2s line). If it
   regresses, the next step is design-level (hero animation / image decode), out of this round.
3. **320px status strip wrapped to 2 lines.** Fix (`styles.css` ~509–517): only at `≤360px`
   shrink the strip (`font-size: 0.7rem; padding: 9px 12px`), copy unchanged.
   Evidence: 320px **37px / 1 line** (en + zh, 3 runs), 393px stays **39px / 1 line**, no overflow.
4. **preview.html not 100% offline self-contained.** Fix (`build-preview.js` offline pass):
   strips Google Fonts stylesheet + both preconnects, canonical, og:url, hreflang x-default,
   JSON-LD block; og/twitter image → relative path; Worker API disabled (`API_BASE=''`,
   fetch → rejected promise, existing `.catch()` keeps hard-coded cards).
   Evidence: offline load **0 external requests, 0 console errors**; renders identically
   (first-screen pixel diff mean 0.29/channel, animation phase only); `LYRA_I18N_RESOURCES` present.
   Rebuild note: the fix round changed `index.html`'s Fonts link to non-blocking, which broke
   the strip's exact-string match — the strip now matches any css2 link by regex plus the
   `<noscript>` fallback. If the Fonts link changes shape again, update that regex.
5. **Light theme nav logo.** The pack raster mark (`lyra-mark-128.png`) is dark-on-dark and
   unreadable on light backgrounds. Fix: light / nord / emerald (the three light-background
   themes) now use the v2 SVG mark (`assets/brand/lyra-mark-v2.svg`, added to the deploy list);
   the four dark themes keep the pack mark. Both `<img>`s carry `loading="lazy"` so the hidden
   one is not downloaded.
   Evidence: light/nord/emerald each download only the v2 SVG; contrast (median / darkest
   stroke) light **4.40 / 5.66:1**, nord **3.82 / 4.91:1** (independent re-verify: 4.34 / 3.77 / 4.34
   median, darkest 6.07 / 5.27 / 6.07); nebula keeps pack mark (contrast 1.73:1 median — by design).
6. **OG + 16px favicon.** OG confirmed: `twitterbot`, `facebookexternalhit`, `Slackbot`
   all fetch the homepage 200 with identical HTML; all six tags present and correct
   (og:title/description/image/url, twitter:card `summary_large_image`, twitter:image);
   og:image 200, `image/jpeg`, 161,972 B, 1200×630, MD5 `356ae053e305401d9dc00569ce1f72bb`
   byte-identical to the local file; same on `lelvai.pages.dev`.
   **16px favicon real tab-bar check: NOT done** — see open item 1 below. Do not claim it was checked.

## Verification evidence (all local, headless Chromium 158 + local HTTP)

- Fix worker report: `~/workspace/verification/nebula-fix-round/REPORT.md`
  (probe.js, regress.js, data/ 34 files, shots/ 18)
- Preview offline: `~/workspace/verification/nebula-fix-round/SUMMARY-preview-offline.md`
  (probe-offline.js, probe-before/after.json, before/after screenshots + ×8 diff)
- OG + favicon: `~/workspace/verification/nebula-fix-round/og-favicon-check-notes.md`
  (v2 16px candidate + 1×/4× comparison images in the same directory)
- **Independent re-verification: `~/workspace/verification/nebula-fix-verify/REPORT.md` —
  7/7 passed, 0 blocking** (scripts/ 11 probes, data/ 12 files, shots/ 37)
- Previous acceptance: `~/workspace/verification/nebula-handoff-acceptance/REPORT.md`

## Deploy list (86 files, dry-run verified)

Same as deploy `bbbe30e2` (85) **plus `assets/brand/lyra-mark-v2.svg`** (3,476 B,
hash `21201e953adaf6960f9a2275d62bd701`, `image/svg+xml`). Every file referenced by
`index.html` + `styles.css` is in the manifest (34 referenced local files, 0 missing).
`preview.html` and `build-preview.js` are NOT deployed (chat-preview tooling only).
Old Nebula files (hero-bg-plain / old hero-mobile / lyra-figure-transparent / 5 illustrations /
decor-ribbon-teal / decor-starmap) remain in the repo and branch but are NOT deployed
(replaced by the pack). Do not delete old asset files.

## Pack asset usage (live)

- `assets/nebula/pack/web/` (13): hero-desktop, hero-mobile, lyra-portrait, section-about,
  section-capabilities, section-workflow, faq-footer, research-notes, tools-lab, explore-map,
  overlay-ribbon, overlay-star-trail, og-lyra-1200x630.jpg
- `assets/nebula/pack/icons/` (6): lyra-mark-128, favicon.ico, lyra-favicon-16/32/48, apple-touch-icon
- `assets/nebula/pack/motion/` (6): mist / ribbon / star-trail loops + static fallbacks
- HD masters (Part 2) are backup only, NOT deployed. No GIF is used on the website.

## Unfinished / unverified items (handoff order)

1. **16px favicon real Chrome tab-bar check — NOT DONE.** Needs a device browser
   (user's Chrome, Windows B). Repro: open a new tab to https://lelvai.com/ and look at the
   16px tab-bar icon. Candidate ready:
   `~/workspace/verification/nebula-fix-round/v2-favicon-16-candidate.png` (rendered from
   `assets/brand/favicon-v2.svg` via cairosvg, 16×16 RGBA). Side-by-side evidence in the same
   directory (`favicon-16-compare-1x.png`, `favicon-16-compare-4x.png`): the pack 16px is
   dark (~#002020/#204040), fragmented edges, near-invisible on a dark background — close to a
   dark blob; v2 is brighter (~#206080/#208080), clean round profile, gold ribbon line visible.
   **If the tab-bar check confirms illegibility:** replace the content of
   `assets/nebula/pack/icons/lyra-favicon-16.png` with the v2 render, redeploy (no version
   bump needed — favicons carry no `?v=`), and record the swap. **Do not swap without the check.**
2. **Remote OG card rendering** (X / Facebook / iMessage actual card preview) — tags and image
   verified via curl with crawler UAs (see item 6 above); the platforms' rendered cards were
   not verified.
3. **Terminal 2s margin is thin under CPU contention** (worst observed 1581ms). See item 2 note.
4. **Cloudflare ticket 02472169** (registrar nameserver change to bowen/cloe) still pending;
   cron `lelvai-nameserver-watch` (~09:14 CST daily) watches the Lyra zone and syncs if it
   activates. `api.lelvai.com` stays inactive until then; the site's `API_BASE` stays on
   `https://lyra-api.lelv.workers.dev` (cut back to api.lelvai.com once the ticket completes).
5. **Nebula pack logo contrast on dark themes 1.73:1 median** — by design (pack mark kept on
   dark themes); the "Lyra" wordmark beside it carries identification.
6. **Resend signup NOT complete** (browser task died ~01:04, stuck on the secure login card
   since 23:04) — separate workstream, restart after the site work. No DNS records yet.
7. Old issue 4 (nav "目录" once flashed "Directory") never reproduced; flicker window ~0.2s,
   mechanism known, not a blocker.

## HALTED — do not rebuild

- **Share feature + auto-hide header: HALTED 2026-12-06** (delegated work removed before
  delivery). Do not retry, re-delegate, rebuild, or rename it. If the user asks again,
  decline briefly and suggest another task. (The shrink-style sticky topbar, 52px, always
  usable, is a different design and is allowed. Setting `og:image` is a meta tag, not the
  share feature.)
- User 2026-12-07 01:40: the endless site-polish loop is not worth his energy — **this fix
  round is the LAST site-polish round**. Finish it, deploy once, close the handoff. Do not
  open new polish rounds without the user asking.

## Local preview / deploy / rollback

- **Preview:** `cd ~/workspace/lyra-site && node build-preview.js` — rebuilds `preview.html`
  (inlines styles.css, vendor JS, adapter, English dictionary, avatar webp as data URI;
  offline pass strips fonts / canonical / og / hreflang / JSON-LD / Worker API).
  The script throws if a strip needle is missing or a leftover external ref survives.
  Send the user `preview.html` for previews (the in-app file preview does not load the
  separate `styles.css`). Note: `build-preview.js` hardcodes the stylesheet version string —
  sync it on every `?v` bump or the rebuild silently keeps the old CSS.
- **Deploy:** re-read `~/workspace/custom-connectors/custom.cloudflare/CONNECTOR.md` first;
  check `blake3` is installed; `python3 pages_deploy.py --dry-run` (**NEVER `--help` — it
  executes a real deploy**); check the manifest contains every referenced asset;
  `python3 pages_deploy.py`; curl-verify live (homepage 200 + new version in HTML +
  new/changed assets 200 + API 200).
- **Rollback:** redeploy the previous file state with the same script, or in the Cloudflare
  dashboard → Pages → lelvai → Deployments → `bbbe30e2` → Rollback.
  Previous production deployment: `bbbe30e2` (85 files, v14/v9/v9).
- **Repo sync:** `gh_push.py <staging-dir> <message>` pushes to `main`;
  `gh_branch.py push <staging-dir> <branch> <message>` pushes to a branch;
  `gh_branch.py pr <branch> main <title> <body> --draft` opens a Draft PR.
  Always use the `custom.github-lyra` connector (lelvdb) — never the system GitHub
  connector (xiaopengsvip) for Lyra repos.

## Repo sync

- Branch `muse/nebula-handoff` HEAD after the fix-round push: `016141bbc978b5418caf0709d2199ce36e448e4d`.
  This doc was pushed after it (`462ca7de1f70e975ae8798de4e228e2817e7993c`); this final link
  update is the last commit on the branch — the branch HEAD after it is in the PR description.
- Main synced to deploy `822b299b` (86 files): HEAD `8c501a3f1c975b4d3e305d7bbcafc63caba90882`
  (2026-12-07 02:19 CST), verified blob-by-blob against the local deploy set (0 mismatches).
  Main has 102 blobs (86 deploy + old nebula assets + README + workers).
