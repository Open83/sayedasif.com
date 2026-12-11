# Handoff: LIVE on production, 2026-12-11 (fourth update)

**Local-only, NOT pushed (push with the next real change; a push redeploys):** 42577fa (HANDOFF) and a978db5 (.vercelignore now hides /.gitattributes, /.gitleaks.toml, /.githooks/, which were live on production; check 16 fails if any dot-file, note, config or script is deployed; README.md is tolerated because vercel.json redirects it). HANDOFF.md, AUDIT/PROGRESS/PENDING-FACTS.md, CLAUDE.md, package.json, vercel.json, .vercelignore, scripts/, video/, drafts/, .github/ all answer 404 or redirect to / on the live site. Branch content/growth-pass deleted locally and on GitHub (it was fully merged).
**Due the week of 2026-12-14:** run Automation Exercise CI ONCE (gh workflow run "Playwright Test Suite" --ref ci/weekly-schedule-badge in Open83/automationexercise). Green: tell the owner, who decides on merging. Still 503: leave it.

**main = 5f6f30d, deployed (Production deployment 8471626489) at https://sayedasif.com/. Release run 22 PASS / 0 FAIL / 1 SKIPPED (check 20 needs a URL); check 20 against the live site: 15 of 15 PASS; live play test passed on / and /services/ (mp4 200 + range 206, poster 200, vtt 200, captions track default and showing with 20 cues, no console errors).**

- Live defect found and fixed: .vercelignore line `video/` was unanchored and also excluded assets/video/ (the intro video was 404 in production after the first deploy, db1a495). Now `/video/`. Audit of every other line: no other line excludes needed files (`scripts/` also matches video/scripts and scripts/video, tooling that is excluded anyway).
- The verify suite now matches .vercelignore with gitignore rules (scripts/verify/lib/vercelignore.js, used by lib/server.js and deployedFiles(); node scripts/verify/selftest-vercelignore.js cross-checks it against git). Checks 16 and 23 fail on the old line.
- Sitemap lastmod: tracked .githooks/post-commit adds a sitemap-only follow-up commit after page commits; enable per clone with git config core.hooksPath .githooks.
- Still open: Automation Exercise #1 unmerged (one more CI try the week of 2026-12-14; if still 503 leave it); content/growth-pass branch is merged and can be deleted.

---

# Handoff: growth pass, updated 2026-12-11 (third update)

**PUSHED 2026-12-11:** content/growth-pass at bfc0e0a -> Vercel Preview https://sayedasif-rgpeg19ln-sayed-aashs-projects.vercel.app (deployment 8470109591, state success, environment Preview). The preview is behind Vercel SSO protection (302 to vercel.com/sso-api), so check 20 and the video checks are NOT yet run. To run them: set VERCEL_PROTECTION_BYPASS in the environment (never as an argument), then node run.js --only 20 --preview <url>, plus check 23 section H against the preview. Do not push again before that unless needed: every push makes a new preview URL.

**State: commits made locally; pushing content/growth-pass creates a Vercel PREVIEW (only main = Production). Never merge to main or deploy until the preview checks are done and the owner approves.**

- Owner decisions applied (2026-12-11): Result lines approved as written; the employer-project count is removed everywhere (Home stat card and intro, About, API testing, Resume). Home and Resume stat cards now read "Dec 2024 / Professional QA since" and "Payments / Main testing domain". Resume page and both PDFs use the generic titles (Payments platform, Business management platform, Logistics platform); the two donation platforms are merged into one Payments platform entry; donation, non-profit, multi-currency, "donation management" removed from Home, About, API testing, Resume and both PDFs. Left on purpose: generic test-case wording about multi-currency checkouts in the payment-gateway blog posts and the downloadable checklist (not employer work).
- Video A and the old "2 years" cut of B were moved out of the repo to C:/Users/ASIF/Desktop/sayedasif-video-archive/. Only version B (98.6 s, 8.18 MB) is in assets/video/. node scripts/video/embed.js --version A no longer works (its source file moved).
- Automation Exercise #1 stays UNMERGED (demo site returns 503; 4 failed runs on 2026-12-11). Owner: stop re-running; try ONE more CI run in the week of 2026-12-14; if still 503 leave it, keep the 29 Aug historical text and no badge.
- Defect found by the owner in Firefox: on Services the sticky proof head slid over the "What this project does not prove" toggle while scrolling. Fixed (head spans both grid rows, toggle moved under the facts in the right column); check 23 now scrolls every proof section at 1280px. Reproduced before the fix in Chromium (7 of 7 sections); not run in Firefox (not installed for this Playwright).
- Resume stat row overflowed at 360-390px ("Payments" ran into the next cell): fixed; check 23 now measures stat text against its cell from 360 to 1280px. Check 15 now fails if either PDF contains donation, non-profit, multi-currency, old titles, a project count or "2 years".
- Verify: node run.js --release (out/run-release3): PASS 22, FAIL 0, SKIPPED 1 (check 20, needs a preview URL).
- Next: push, then node run.js --only 20 --preview <url> and the video checks (check 23 section H) against the preview; set VERCEL_PROTECTION_BYPASS in the environment if the preview is protected.

---

# Handoff: growth pass, updated 2026-12-11 (second update)

**State: nothing pushed or deployed. One local commit added (1683873, the four layout fixes). All other work below is uncommitted, waiting for the owner to approve the three employer Result lines.** Pushing content/growth-pass creates a Vercel PREVIEW (GitHub deployments API: branch pushes = Preview, only main = Production).

- Owner decisions applied: video B embedded (assets/video/, captions track has the default attribute, Home #walkthrough + Services); employer cards rewritten generically (Payments platform / Business management platform / Logistics platform, no numbers or identifying details, TODO(owner) comments cleared); "2 years" replaced by "since December 2024" (Home hero, stat card "Dec 2024", payment blog author note, resume page and both PDFs, video script and captions; video B re-rendered, 98.6 s, 8.18 MB; video A NOT re-rendered and still says 2 years, it is not embedded).
- Test-repo PRs merged 2026-12-11: Razorpay #1, RESTful Booker #1, WooCommerce #1 and #2, ERPNext #1. Post-merge default-branch runs: Razorpay, RESTful Booker, WooCommerce full suite and cross-browser all passed; ERPNext failed as before (instance gone). Automation Exercise #1 NOT merged: four manual runs failed on 5xx from the third-party demo site; re-run and merge only on green. Site shows no AE badge and keeps its historical 29 Aug text. Badges live (3 each) on Home, Services, Proof of Work for Razorpay, RESTful Booker, WooCommerce. Dated update notes added to proof-of-work #counting-method and the Evidence CI table.
- Historical CI dates (14 Sep, 22 Oct, 29 Aug 2026) re-checked against gh run history: all correct.
- Verify: node run.js --release (out/run-release2) PASS 22, FAIL 0, SKIPPED 1 (check 20 needs a preview URL). Check 16 was made to accept JSON-LD file URLs (mp4/vtt/images) that exist on disk.
- Baseline worktree removed.
- Next, in order: owner approves the Result lines and the "6 employer projects" wording; commit the remaining work; push content/growth-pass (Preview); run node run.js --only 20 --preview <url> (set VERCEL_PROTECTION_BYPASS in the environment if the preview is protected) and the video checks; only then, with owner approval, merge to main. Flag for owner: resume page/PDFs still carry specific project titles and "donation management", inconsistent with the generic Home cards.

---

# Handoff: growth pass, updated 2026-12-11

**Phase 10 finished on 2026-12-11. Nothing is pushed or deployed. Four files have uncommitted fixes (assets/css/site.css, services/index.html, the case study, scripts/verify/shots.js).** Section 1 below is the 2026-12-10 state; what changed since:

- Final verify (`node run.js --out out/run-final`): PASS 22, FAIL 0, SKIPPED 1 (check 20 needs a Vercel preview). `node run.js --release`: PASS 21, FAIL 1 (check 3: the three TODO(owner) comments at index.html 1351, 1368, 1385), SKIPPED 1.
- Lighthouse before/after done (reports in scripts/verify/out/lh-before, lh-after): accessibility, best practices and SEO unchanged; performance within run-to-run noise.
- Screenshots done (scripts/verify/out/shots, 4 modes). Three defects found and fixed: "06+07" label crowding the Services hero index; the 44px proof-link rule bending the "See pricing" line in price text; the case study Before/After table squeezed at 390 px (new opt-in class table-wrap-results).
- Video frames re-checked, A (22 frames) and B (19 frames): no photo, no clipped text.
- scripts/a11y: 56 passed, 8 skipped, 0 failed. Local test-repo runs at retries 0: Razorpay 34/34 (with the CI placeholder env), RESTful Booker 47/47, WooCommerce smoke 1/1; Automation Exercise cannot run without the account secrets; ERPNext not run (instance gone).
- Still open: the owner decisions in section 2, committing the four files, removing the baseline worktree.

---

# Earlier state (2026-12-10)

Nothing here is pushed or deployed. Everything is committed locally. This file is in `.vercelignore`.

## 1. Phase 10 status

### Done, with results

| Step | Result |
|---|---|
| Full verify suite (`node run.js`), run before the fixes below | PASS 17, FAIL 5, SKIPPED 1 (check 20 needs a Vercel preview URL). Failing: 3, 9, 10, 16, 23. |
| Causes and fixes | **23** and **Home**: the "External bug reports" section was still on Home (Phase 4 was not finished). Removed. Check 23 had two bugs of its own (case-sensitive match on an upper-cased heading; it read proof blocks on the wrong page). Fixed. **16**: new case study description was 172 characters; now 150. **9**: "64 tests" on the case study reworded to "16 checks on each of 4 profiles, 64 runs". **3**: the three employer-result TODOs are now listed in `expected.json` `pendingTodos`. **10**: the `scripts/a11y` link on GitHub 404s until the site branch is pushed; listed in `expected.json` `pendingLinks`, tolerated and noted. |
| Re-run of checks 1, 3, 9, 10, 16, 23 after the fixes | All PASS. Check 23 alone: 48 sub-checks pass. |
| Generators `--check` (booking, site chrome, sitemap, external reports) | All in sync. |
| WooCommerce cross-browser CI | Run 48561259718: 100 of 100 (5 profiles x 20 tests), retries 0. First run (48552669242) was 98 of 100; ACC-01 failed on the two mobile profiles; fixed in the test; written up in the repo README and on the site. |
| Video frames, every 5 s | Version A: 22 frames, no photo, no clipped text, captions readable. Version B: 19 frames; one real defect (footnote hidden behind a two-line caption at about 65 s); fixed and re-rendered; only the 56-86 s region of the new render was re-viewed. |

### Still to do

1. **Re-run the full verify suite.** Home changed after the full run (bug-reports section removed), so checks 4, 7, 8, 17 (axe), 18, 19 and 22 need a fresh pass. `cd scripts/verify; node run.js --out out/run-final`.
2. **Lighthouse before and after on Home and Services.** The run was interrupted; no numbers exist. Baseline tree: `C:/Users/ASIF/AppData/Local/Temp/baseline-site` (git worktree of `seo/audit-fixes` at 33ebc42, plus an untracked `scripts/a11y/`). Command: `VERIFY_ROOT="C:/Users/ASIF/AppData/Local/Temp/baseline-site" node run.js --only 19 --lighthouse --skip-network --out out/lh-before`, then the same without `VERIFY_ROOT` into `out/lh-after`. Performance and accessibility must not get worse. Earlier baseline runs crashed from memory pressure on this machine: close other programs first.
3. **Screenshots, 390 px and 1280 px, light and dark, of every changed section, and look at them.** `node scripts/verify/shots.js <outDir>` is written but has never been run (its selectors are guesses until run).
4. **Console errors.** `shots.js` reports them; check 18 also covers them.
5. **Accessibility suite rerun** after the last edits: `scripts/a11y` (`npm test`).
6. **Site suites at retries 0 in the changed repos, locally.** CI already ran them (section 3); no local reruns were done.
7. **Number-to-source list for Home and Services.** Not started.
8. **Video checks (booking, video attributes, VTT/poster/video return 200).** These run only after a version is embedded. Test the embed in a temporary copy first (`node scripts/video/embed.js --version A|B`), update check 22's expected JSON-LD types for `VideoObject`.
9. **Housekeeping.** Split the WIP commits (both are single large commits) and add the `Co-Authored-By` trailer; `git diff --check` (CRLF warnings only so far); clean `.playwright-mcp/`; update the memory file `project-growth-pass-2026-12-10.md`.

## 2. Open decisions for you

1. **Video version.**
   - A, captions only: `video/out/intro-captions.mp4`, 110 s, 4.0 MB, no audio.
   - B, AI narrator (Kokoro, voice `af_heart`, third person): `video/out/intro-narrated.mp4`, 97.5 s, 8.4 MB, H.264 + AAC, plus `intro.en.vtt` (generated by `embed.js` from `video/src/timings.generated.json`).
   - Poster: `video/out/poster.jpg`.
   - Recommendation: B, because it also carries a captions track and still works with the sound off. A is the safer choice if you dislike a synthetic voice. Nothing is embedded until you choose.
2. **Employer results and the TODOs.** The three results (Multi-Currency Donation Platform, Management & CRM Platform, Logistics Management Platform) were blank, so Home has three qualitative lines with `TODO(owner)` comments (`index.html`, `#impact` section). `node run.js --release` fails while they remain.
3. **Merging the five test-repo PRs** (section 3): your single approval is pending. Automation Exercise cannot show a green badge honestly (see section 3). Until a badge has a real green run, the "historical result" text stays (`data-ci-historical` markers).
4. **The site:** do not push or merge until Phase 10 passes and you have seen the final summary. The `scripts/a11y` GitHub link and the "Cross-browser config" link need the test-repo and site merges to resolve (the config link points at commit `9ba0488`, which exists).
5. **Deploy:** nothing deployed.

## 3. Repos, branches, latest commits, PRs

All branches are pushed to GitHub except the site. No local uncommitted changes in the test repos.

| Repo (folder under `C:\Users\ASIF\Desktop\`) | Branch | Latest commit | PR | Latest CI on that branch |
|---|---|---|---|---|
| `sayedasif.com` (site) | `content/growth-pass` (based on `seo/audit-fixes`) | 9a22f7a (WIP, made at shutdown); before it `554b1d3` (WIP) | none (not pushed) | none |
| `Razorpay-Payment-Gateway---QA---Automation` | `ci/weekly-schedule-badge` | `735aad8` | #1 open | run 48545898821: success |
| `woocommerce-pilot-qa` | `ci/weekly-schedule-badge` | `f22b085` | #1 open | success |
| `woocommerce-pilot-qa` | `ci/cross-browser-mobile` (stacked on the one above) | `7eb861e` | #2 open | E2E success; Cross-browser run 48566386687 success. Two earlier README-commit runs failed at "Install Chromium, Firefox and WebKit" (apt exit 100, runner infrastructure, not tests). That install step is a known flake risk. Merge #1 before #2. |
| `restful-booker-api-automation` | `fix/real-negative-assertions` | `cfe1b86` | #1 open | run 48545825177: success |
| `automationexercise` | `ci/weekly-schedule-badge` | `6199f98` | #1 open | **failure**, twice (48549778194, original and re-run). Cause both times: the public demo site returned 503 on 2 of 10 UI tests (different tests each run); the 16 API tests pass. Not fixable in the tests without hiding failures. A weekly cron will often be red. |
| `ERPNext-QA-Automation` | `ci/weekly-schedule-badge` | `2bfb7f5` | #1 open | **failure**, expected: the demo instance is gone. No schedule, no live badge, archived note added as you decided. |

The workflow badge URLs on the site point at the default branches (`main`; WooCommerce `master`), so they show nothing useful until the PRs are merged.

## 4. Where things are

- **Verify reports:** `scripts/verify/out/` (git-ignored): `run-after/` (full run before the fixes), `run-fix/` (re-runs after the fixes), `lh-before/` (empty, interrupted). Full console log of the first full run: `C:/Users/ASIF/AppData/Local/Temp/claude/s/306074477376/scratchpad/verify_after_full.log`.
- **Videos and frames:** `video/out/` (git-ignored): both MP4s, `poster.jpg`, `old/` (first renders of both, before the footnote fix), `check/` (frame strips: `A/`, `B/`, `A_sheet1-2.jpg`, `B_sheet1-2.jpg`, `B2_scene4.jpg`). Footage: `video/footage/` and `video/public/footage/`; audio `video/public/audio/`.
- **Baseline copy of the site:** `C:/Users/ASIF/AppData/Local/Temp/baseline-site` is a git worktree. Remove it when done: `git worktree remove --force C:/Users/ASIF/AppData/Local/Temp/baseline-site`.
- **Accessibility before/after:** `C:/Users/ASIF/AppData/Local/Temp/a11y_before.txt`, `a11y_before_clean.txt`, `a11y_after.txt`; summarised in the case study `case-studies/website-accessibility-self-audit/`.
- **Downloaded CI artefacts:** `C:/Users/ASIF/AppData/Local/Temp/tr/` (WooCommerce first cross-browser failure traces).
- **Helper scripts for bulk edits:** `C:/Users/ASIF/AppData/Local/Temp/claude/s/306074477376/scratchpad/` (`rep.js` is a CRLF-safe exact-match replace).
- **Full conversation transcript:** `C:\Users\ASIF\.claude\projects\c--Users-ASIF-Desktop-sayedasif-com\4b371b08-caec-4a0e-9aec-0632b7eec9b6.jsonl`.

## 5. What changed where, in short

- **Prices, reply time, booking link (single source `scripts/site-config.json`, `scripts/sync-booking.js`), new services 06/07/audit, Privacy notice:** in the site; check 23 proves them.
- **Phase 1:** RESTful Booker's three negative tests assert real behaviour, with proof they can fail, in that repo's README. The blog post has a dated Update; the Services caveat is gone.
- **Phase 7 proof:** WooCommerce cross-browser config and separate workflow (repo); accessibility suite `scripts/a11y/` plus `.github/workflows/a11y.yml` and the case study (site). axe found 0 violations; the real finding was 64 links opening a new tab without saying so (fixed); suite 52 passed/4 failed before, 56/0 after (8 skipped by design).
- **A finding from Phase 1:** the RESTful Booker API silently stores an invalid date as `0NaN-aN-aN`.
- **ERPNext:** archived note on Proof of Work and in its README; removed from Home and Services; counts kept (136 across five projects, on Proof of Work only).
