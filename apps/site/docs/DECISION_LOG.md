# Decision log

## 2026-12-26 · Rose Bowl transportation

Correct the shared UCLA venue transit record and use the existing final-aware bowl notice for temporary parade closures, shuttle hours and Metro fares. Cite [Metro venue guide](https://www.metro.net/destinations/rose-bowl/), [Foothill schedule](https://www.foothilltransit.org/articles/rose-bowl-shuttle-service), [parade organizer](https://tournamentofroses.com/event/rose-parade/) and [Metro fare notice](https://thesource.metro.net/ride-metro-for-free-on-christmas-eve-and-new-years-eve/). Do not change historical scores, AEO key allowlist or production gates.

## 2026-12-26 · Shared Markdown publisher pre-write safety

Pin the exact candidate and protected controller; serialize with the site/data publisher, make writes noncancellable by a newer queued run, require the full 13-key allowlist and hash-bound build receipt. Preserve the exact current values with no unhandled metadata/TTL and verify current live identity and finals bytes after approval, immediately before write, and after. Keep the backup artifact; refuse stale or missing evidence. No Worker traffic or namespace-wide operation is added.

## 2026-12-25 · CFP qualification correction

Use the official 2026–27 four named champion bids, one highest-ranked team from the six other FBS conferences and the Notre Dame automatic-bid qualification. Do not change the published bracket, results or historical Week 3 commentary. [Official format](https://collegefootballplayoff.com/sports/2024/5/29/12-team-format).

## 2026-12-16 — Maryland bike-share map

Add the operator's station map as a standard outbound link in the Maryland transit card after the rail and shuttle guidance. The map handles station search, bikes, and open docks. [Operator station map](https://capitalbikeshare.com/map)

## 2026-12-14 — Patched release tooling

The complete dependency audit found high-severity development-tool advisories despite clean production-only dependency audits. Pin Wrangler 4.173.1, Cloudflare Vite plugin 1.72.2, Miniflare 5.20261208.1 and Vite 8.2.4; raise the Node minimum to 22.19.0. Use compatible patched transitive versions for sharp, fflate, browserslist, fast-uri and terser; preserve Vinext 1.2.0 rather than accept an unrelated framework downgrade. Full dependency audits now gate both build and publisher jobs. Replace regex comment removal and an imprecise URL assertion with parsed HTML checks after CodeQL flagged them.

Use Miniflare's exported v4-options converter in all three existing Worker test harnesses. Keep RSC and SSR chunks beside Vinext's generated server sidecars through per-environment output configuration; the upgraded plugin otherwise placed the wrapper under a static directory with unresolved relative imports. Client asset paths remain hashed and unchanged in structure. The actual Worker passes 40 rendered checks and three player-page checks, and both targets pass package/extract/inventory/version-upload dry runs with unchanged payload bytes. Require structured upload event version 1, the exact target Worker name and a non-null version UUID.

The bounded source review also found that official AP coverage has advanced beyond the retained November 29 edition. Remove claims of automatic/latest AP coverage from metadata, scoreboard, marquee and GameDay copy; retain the actual reviewed data and its dates. This is a labeling correction, not a claim to have refreshed the poll.

## 2026-12-14 — Verified releases and reader trust

Replace the recurring production UUID edit with a SHA-pinned publisher, protected main/environment, one shared production writer group, exact-run owner lease, authenticated provider reads, signed append-only intent and receipt branches, and reviewed bootstrap/reconciliation manifests. Build and test without production credentials; publish the exact hashed output with trusted configuration. The site and data API share the legacy credential, so both move together. Never retry an ambiguous promotion or roll back automatically. See `tools/release/README.md` and ADR 0010.

Improve reader quality without rewriting reviewed sports data: percentage-sorted conference standings with explicit ties; readable and separately labeled record/check dates; statistics cutoff parsing and 80 later finals disclosed; historical ratings and composite methodology; final-game broadcast archive navigation; a correction draft composer with honest delivery language; narrow-screen table containment.

## 2026-12-11 Heisman and Army–Navy coverage

Show the Heisman Trust’s released vote placements alongside the alphabetical finalist list. Link from the Duke football hub. Put College GameDay on the existing Army–Navy matchup page alongside the CBS kickoff reference. The FBS board remains a game schedule.

## D-2026-10-30 — Truthful affiliate disclosure and guarded release

Affiliate URLs being configured does not prove partner approval, tracked transactions, earnings or payout. Replace the earnings claim with conditional commission disclosure, place notices before ticket and travel links on stadium, team and watch surfaces, and label configured links without asserting official-partner status. Keep existing URLs and network settings unchanged. The previous production run for #58 verified Worker version `28d602a4-9150-4f72-87ba-b50e84359637` at 100%; the release guard checks this expected version against the current provider deployment before any publish, and must stop if another deployment has superseded it.

## D-001 — Preserve the Sites Vinext foundation

The empty workspace was initialized with the bundled Cloudflare-compatible Vinext/Next.js starter. This satisfies the preview-hosting constraint without introducing a second framework.

## D-002 — Fixture-first vertical slices

Priority 1–5 experiences will be functional against deterministic typed fixtures before any credentialed adapter is enabled. Live adapters remain typed external dependencies.

## D-003 — Single application with modular domain boundaries

The MVP remains one deployable web app with `lib` and component boundaries rather than a monorepo. This minimizes operational overhead while preserving clean provider, simulation, analytics, and configuration interfaces.

## D-004 — Fictional neutral programs in demo mode

The preview uses clearly invented teams, coaches, players, and destinations. This avoids representing stale synthetic values as facts and avoids unlicensed marks.

## D-005 — Runtime-aligned agent concurrency

Agent concurrency is capped at four because the current environment exposes four slots. Parallel discovery and audit work is read-heavy; write-heavy ownership is sequenced.

## D-006 — Synthetic provenance is a first-class status

Demonstration records use `synthetic`, not `official` or implied-live language. Model cards state exactly which deterministic transforms exist and which validation work does not.

## D-007 — Native disclosure dialog

Odds and DFS remain opt-in. The disclosure uses the browser's native modal semantics for focus containment, Escape handling, and focus restoration while keeping Clean Mode as the default.

## D-008 — Private preview boundary

The release is deployed only through authenticated private Sites hosting. Public launch is a separate decision that requires licensed providers, distributed rate limiting, production load testing, tighter CSP, and legal approval.

## D-009 — Supported dependency baseline

The release uses patched Next/React/Vite/Cloudflare dependencies and Biome for the lint gate. Overrides pin audited transitive packages where upstream ranges otherwise resolve vulnerable versions.

## D-010 — Research report requires primary-source audit

The supplied Gemini report is retained as discovery input only. Material CFP, membership, SportsDataIO, Cloudflare streaming, authentication, cost, and model claims are corrected or quarantined in `docs/RESEARCH_REPORT_AUDIT.md` before they can influence code or public content.

## D-011 — Provider procurement remains competitive

Sportradar is the leading core-feed RFP candidate and SportsDataIO the leading reconciliation candidate, but neither is selected until a signed rights matrix, SLA, coverage response, quote, and replay/live pilot are compared. AP polling rights and NWS weather are separate source decisions.

## D-012 — Cloudflare-first stream pilot

Do not precommit to AWS, Fly.io, or another relay. Test the contracted streaming feed in an isolated Cloudflare Worker or Durable Object, always reconcile through REST, and add a minimal external relay only if measured lifecycle or vendor networking requirements demand it.

## D-013 — Deny-by-default public activation

Production readiness is represented by explicit evidence gates in `lib/release-readiness.ts`, `/api/readiness`, and the protected admin console. Flags record approvals but do not substitute for contracts or tests. Worker-level noindex remains hard-coded until an explicitly authorized public release changes it.

## D-014 — Public fixture beta on CFB Apex

Deploy the verified fixture application to the Cloudflare Worker custom domains `cfbapex.com` and `www.cfbapex.com`, with the latter returning a permanent redirect to the apex. The public URL authorization changes hosting scope only: fixture labels, global noindex, live-provider and commercial kill switches, and the live-launch evidence gates remain enforced. Wrangler deployment uses the reproducible `wrangler.deploy.jsonc` artifact configuration; Cloudflare creates the custom-domain DNS records and certificates.

## D-2026-10-05 — Reviewed Week 6 source snapshot

Use `data/cfb-2026/refresh/verified-refresh.json` for Week 6 (October 5–11). It includes 51 newly confirmed Saturday finals, 56 upcoming FBS-vs-FBS games, October 4 AP/Coaches polls, an editorial composite recomputed from those polls, and NCAA leaders through October 3. Five FBS-vs-FCS games across the queried dates are recorded separately because the current UI supports FBS vs FBS. Retain historical results and archived standings/injuries with their original dates. Builds use this reviewed snapshot deterministically; replace it after source review for the next refresh.

Reconcile with main fb81b49 to preserve the independently published Saturday board, ratings comparison and ingest-first scoreboard. Current ratings are retained with their own cutoff; their Week 6 accuracy has not been independently confirmed. The new `.github/workflows/deploy-site.yml` verifies pull requests and publishes the verified frontend on main using the existing Cloudflare repository secrets. Missing secrets fail explicitly; a post-deploy check confirms the exact snapshot timestamp. Local credentials remain unavailable.

## D-2026-10-05 — Startup CPU remediation

The production publish reached Cloudflare using the repository secrets but failed error 10021 (startup CPU limit). Reuse Eastern calendar ICU formatters and a bounded date cache rather than constructing a formatter in every matchup reconciliation scan. Preserve date and DST behavior and rerun the complete release checks before retrying production.

## D-2026-10-05 — Week 6 verification-audit corrections

An independent audit of the October 5 snapshot found two real FBS games (New Mexico State at FIU, Wed Oct 7; Old Dominion at App State, Sat Oct 10) wrongly excluded as "FBS–FCS": both schools sit in FBS conferences (ESPN conference ids 12/CUSA and 37/Sun Belt), but their ESPN display names ("App State Mountaineers", "Florida International Panthers") did not resolve in the slug map. `scripts/apply-week6-audit.mjs` restores both games with records (FIU 2–2, App State 3–1), fills AP/Coaches others-receiving-votes from the October 4 releases, re-pulls conference standings with a fixed alias layer (Sun Belt divisions flattened; all 138 rows slug-linked), and publishes the verified additions (College GameDay badge, AP movers, poll gaps, ranked-vs-ranked set, NDSU storyline). The board is 58 FBS-vs-FBS games. `scripts/build-dataset.mjs` now carries the ESPN-name aliases, a two-layer coverage check (hermetic exclusion evidence + live week-board coverage, enforced in CI), and the post-deploy probe extends to /rankings and a game page. Runner pinned to ubuntu-24.04 with checkout/setup-node v5 ahead of the October 19 Ubuntu 26 rollover.

## D-2026-10-09 — Week 6 midweek finals refresh

`scripts/apply-week6-midweek-finals.mjs` moves the seven Tue–Thu Week 6 games (Troy–Southern Miss Oct 6; Jacksonville State–Kennesaw State and New Mexico State–FIU Oct 7; Liberty–Sam Houston, WKU–Missouri State, UTSA–South Florida, South Alabama–Arkansas State Oct 8) from `scheduledGames` to `playedGames` only after ESPN's game summary reports them completed. Each move asserts home/away orientation, line-score totals and an unchanged Eastern game date, and keeps the scheduled row's ids. Records for the 14 teams are advanced by result and must equal ESPN's post-game records. The remaining 51 rows are re-checked against ESPN and stamped with their own `verified_at`; the only accepted difference, Hawai'i at Arizona State, moves to 02:30Z (7:30 PM MST) because the Arizona State schedule agrees with ESPN.

Conference standings are re-read using ESPN's "vs. Conf." split. The October 5 re-pull wrote overall wins into W and a hard-coded 0 into L for every league (live /rankings showed, for example, South Florida "4–0" alongside a .500 league percentage); tests now require W/L to fit inside each team's overall record. Freshness stays per source: the base snapshot time (`retrieved_at`), poll release (Oct 4), NCAA leaders (through Oct 3) and injuries (Oct 5) keep their own cutoffs; `results_verified_at` and a `refresh_log` entry with per-source evidence record the Oct 9 verification. Finals render with "Final details" instead of "Preview". Evidence for the hand checks is in `data/cfb-2026/refresh/evidence/2026-10-09-midweek.json`.

## D-2026-10-10 — Saturday pregame information refresh

Rechecked all 58 Week 6 FBS-vs-FBS games: seven prior finals, five Friday finals and 46 Saturday assignments. Reviewed evidence is committed under `data/cfb-2026/refresh/evidence/2026-10-10-*.json`; `scripts/apply-oct10-pregame.mjs` validates and applies it without network access or deployment. Friday scores, line totals, orientation and records reconcile to ESPN and school sources; all 138 standings records match. Rice–ECU moves to 1 PM ET; Kansas–Utah moves to 8 PM ET with ESPN App and the linear network TBD. Preserve Eastern dates and ids across UTC midnight. The BYU actual start is recorded separately from its original scheduled start.

The source snapshot stays dated October 5, polls October 4 and NCAA metrics through October 3. Results and schedule checks have distinct October 10 timestamps. Injury research retains its October 5 baseline; Dante Moore's reported absence and Raiola's reported start are attributed to AP October 8, with an explicit partial-review caveat. Official conference availability filings were not fully accessible; never infer an empty report. GameDay venue and broadcast details use official Alabama/ESPN releases. Weather notes are sourced advisories, not fabricated quantitative forecasts. No live provider is added and no deployment is performed by the refresh script.

## D-2026-10-10 — Pregame accuracy containment (14:31 UTC)

Publish a limited official-availability snapshot for 87 players on 19 teams: the 39 previously tracked identities and 48 newly changed game-day designations. Official public reports retain exact team, player, game date, matchup, report ID/stage, publication time, retrieval time and portal URL. A Friday Update 2 stays Friday Update 2. Available, Exempt and Game Time Decision are literal participation designations, not injury inference; a missing row is unknown. Correct four verified identity errors (Gibson to South Carolina, Mathis to Maryland, Jamarion Morrow, Trell Harris). Preserve historical injury narratives, but official Available removes stale absence from the current long-term display. IR remains an explicitly editorial long-term category.

Quarantine ESPN rows with missing/invalid/future dates or older than 14 days in both build and runtime paths. Unknown provider observation time stays null; fetched-at and build-snapshot dates cannot impersonate source dates. Empty, failed and stale-only feeds retain only still-valid prior rows and never clear availability by omission. The historical editorial banner uses the current calendar, not the October 5 snapshot comparing itself with October 5.

The existing supplemental scoreboard remains partial and fetches once on page load. Match only unique reviewed Week 6 identities, retaining canonical timing, venue, status and final scores. The provider's unknown observation time cannot validate new scores, so those are withheld. Map AOT to final, never parse blank score strings as zero, drop unmatched/FCS/ambiguous rows, and remove live-scoreboard wording. Continuous in-game scoring still requires validated provider observation timestamps, coverage and operational review; this patch does not deliver it. Preserve ingest retrieval metadata when supplied, without interpreting it as an observation time.

NDSU–UNLV retains the advertised 23:00 UTC broadcast slot and adds the separately labeled 23:10 school-announced kickoff supported by both schools. Weather remains incompletely reviewed; no universal all-clear is added. Historical Week 1 fantasy, SP+, SOS, poll and metrics cutoffs are not restamped. Historical fantasy availability is explicitly labeled on board and player pages, with dated official context when tracked.

## D-2026-10-11 — Week 7 Gameday Command Center release (native port)

Port the reviewed Gameday Command Center Week 7 release (`week7-90552f488b59c2cd`, source revision `deb4f64ea413c91c38e4e5062ceadd2326753861` of the Lovable preview repository) into the native verified snapshot through `scripts/apply-week7-release.mjs` and its committed evidence. Production keeps its own data authority: nothing reads the preview database, and hosting, domain and the Vinext/Cloudflare lane are unchanged.

The snapshot now covers two board weeks (`board_weeks`): Week 6 as the archive with its original October 5–10 source dates, and Week 7 (59 FBS-vs-FBS games, Oct 13–17) as the current release. The homepage, scoreboard, ticker and watch board pick the week from the request's server clock: Week 7 replaces Week 6 at 06:00 America/Los_Angeles on October 11 (13:00 UTC), never 06:00 UTC and never the browser clock. `?week=6|7` selects a reviewed week explicitly. Clock-dependent pages render with `force-dynamic` (`Cache-Control: no-store`), and an open page reloads once after the cutover, measuring elapsed time from the server's render time.

Official TBD kickoffs (Charlotte–Temple, Louisiana Tech–ULM, Nebraska–Oregon) keep `kickoff_utc: null` and a date-only game date; every surface says "Kickoff TBA" and none shows a placeholder time. ESPN's 12:20 UTC provider listing of times for two of them is recorded in the evidence, not adopted. Wisconsin–UCLA keeps the primary-source 7:30 PM ET/NBC correction; Washington–Purdue is Friday. The release's editorial marquee (Ohio State at Indiana) is carried as `marquee_game_id` rather than replaced by the rank-sum default.

Records: 102 Week 7 participants carry school and provider agreement (October 11). The review withheld 16 only because school pages failed to load; any team without a verified record keeps its October 10 ESPN-reconciled record only when it has not played since (a verified Tue–Fri Week 6 final or an explicit October 10 bye row). A missing schedule row is not a bye. The other 26 teams show "Not published" rather than a stale record. The October 10 standings tables keep their date and their own overall column.

Week 6 adds the two Saturday finals the release verified (Indiana 20–17 Nebraska, Ohio State 45–16 Maryland), rechecked against ESPN completed-game summaries. The other 44 October 10 games are not promoted to final; they say their result is not yet verified. Ranked teams absent from an FBS-vs-FBS board are no longer labelled byes (several face FCS opponents). AP and Coaches stay the October 4 editions; SP+/FPI keep their own dates.

## D-2026-10-11 — October 10 Saturday finals verified (Week 6 complete)

The 44 October 10 games the Week 7 release left unverified are now finals, applied offline by `scripts/apply-oct10-saturday-finals.mjs` from committed evidence. Each final needs a completed ESPN game summary whose quarter scores sum to the final, plus the same score and winner in NCAA.com's 2026 FBS week 6 scoreboard. Week 6 is now 58 of 58 verified finals; no game was promoted to final because its kickoff had passed.

Records are derived, not assumed: each team's October 10 ESPN-reconciled record plus its verified Saturday result must equal both its ESPN game-summary record and ESPN's standings after Saturday. All 138 overall and conference records agree, and so do the 112 records the site already showed. This resolves the 26 records the Week 7 release had withheld. The conference tables move to October 11. Polls keep their October 4 editions and metrics their October 3 cutoff. The College GameDay badge now also finds its game once the game is final, and an archived week's marquee shows its final score instead of a kickoff time.

## D-2026-10-11 — School sources for the October 10 finals and Week 7 kickoff recheck

`scripts/apply-oct11-school-recheck.mjs` runs after `scripts/apply-oct10-saturday-finals.mjs`. It applies `data/cfb-2026/refresh/evidence/2026-10-11-school-sources-week7-recheck.json`, offline and with no deploy. It changes no score or record. For each of the 44 Saturday October 10 finals, an official school page must agree with the published score and winner and with ESPN's completed-game summary. Quarter scores must sum, and every ESPN post-game overall and conference record must equal the site's records and standings; school-published records must agree. Each school source must come from that school's own official athletics host, listed in `data/cfb-2026/refresh/official-school-hosts.json` (exact hostname match). The school URLs and result text are added to each final (`meta.school_sources`). The log entry keeps the evidence time (`evidence_checked_at`) apart from `applied_at`, which never sorts before the previous entry. Most school schedules sit behind Incapsula bot protection, so those pages were rendered through Cloudflare Browser Rendering; direct-fetch quotes are checked against the saved page text. Recorded, not adopted: Western Michigan's stale school conference record (1–0 against 2–0), Nevada's recap slug, South Carolina's unposted result, and Utah's network wording for Kansas–Utah.

Week 7 recheck: the host school's schedule settles its own home game, and a visiting school's listing counts only when ESPN shows the same value with a valid time. Charlotte–Temple (1 PM ET, from Charlotte) and Louisiana Tech–ULM (8 PM ET, from Louisiana Tech's 7 PM CT) are adopted because ESPN agrees; both hosts still list TBA. Penn State–Michigan is on CBS, from Michigan's own schedule. Nebraska–Oregon stays officially TBA with no published network, as confirmed by the owner: only Nebraska lists a time (10 PM CDT) and a FOX logo, Oregon lists TBD, and ESPN's time is a `timeValid: false` placeholder. Rows carry `rechecked_at`. Board stamps, records, standings and the October 4 polls are asserted unchanged.

## D-2026-10-11 — Week 7 afternoon recheck: every kickoff and network published

`scripts/apply-week7-kickoff-updates.mjs` runs after `scripts/apply-oct11-school-recheck.mjs` and applies `data/cfb-2026/refresh/evidence/2026-10-11-week7-kickoffs.json` offline, under the same rule. Nebraska–Oregon was kept officially TBA at 13:14 UTC only because ESPN showed a `timeValid: false` placeholder (Oct 17 04:00Z, no network). By 14:32 UTC ESPN listed 2026-10-18 03:00Z with `timeValid: true` on Fox, matching Nebraska's own "10:00 PM CDT" and FOX listing, so the visiting-school-plus-ESPN rule now adopts it: 11 PM ET / 8 PM PT on FOX, still Saturday's game. Oregon still listed TBD; that is recorded. Alabama–Tennessee moves from "ABC or ESPN" to ABC, from Tennessee's own schedule. Florida–Texas moves to ABC, from Florida's schedule and its October 10 announcement, with ESPN agreeing; Texas's "ABC or ESPN" includes ABC, so it is not a conflict. The three morning adoptions are reconfirmed unchanged against the same sources. All 59 Week 7 games now show one published kickoff and network. Scores, records, polls and board stamps are asserted unchanged. Only the Week 7 note, hold and schedule story change wording. The date-only "Kickoff TBA" path stays supported and tested for future weeks.

## D-2026-10-20 — Independently verified Week 8 release

Promote Week 8 only after a fresh provider pull and school schedule checks. Preserve Week 6 and Week 7 as archives. All 59 Week 7 FBS finals match ESPN and NCAA; the three FBS–FCS finals also match and remain outside the display count. All 138 October 11 records plus Week 7 results equal current ESPN standings. October 18 AP/Coaches polls and NCAA leaders through October 17 have separate source cutoffs. Preserve the documented composite mean-rank/AP tie-break rule and include the full union of poll-listed teams.

Publish all 56 school-confirmed kickoffs and 55 school-corroborated networks. Sacramento State–Ball State has no network on either school schedule; ESPN+ stays provider-only and the display says pending. Liberty–Kennesaw State is Thursday; Northwestern confirms Peacock; Arkansas State confirms Jonesboro. Utah confirms College GameDay and Houston’s kickoff. Source URLs, hashes, times, score/quarter evidence and all amendments are in the committed release evidence.

Iamaleava is out for the season, superseding the supplied indefinite absence. Availability is explicitly partial. Retained October 5 long-term entries keep their own dates and historical wording; old weekly watch items are archived, never treated as current clearance. Publish a sourced Week 7 highlight, a new Week 8 panel and a factual pre-CFP resume audit. Current Heisman and upset research is pending; omit stale market prices. The official CFP release establishes the 2026 qualification format and November 3 first rankings.

This PR implements the verified weekly data release. The supplied broader SEO, legal/privacy/affiliate, scheduling-automation and live-feed recommendations are not represented as completed. No production deploy or merge is performed by this change.
Security/review follow-up: rendered assertions use the parse5 HTML parser (test-only dependency) and retain the full stale-copy guard list. Poll movement uses the established to-minus-from convention (negative means a rise), ordered by magnitude. Offline application additionally validates source team, both opponents, date and unique game IDs.

## D-2026-10-20 — Travelpayouts connection and final Week 8 TV assignment

The existing Drive loader runs from `https://tpembars.com`, but `connect-src` omitted that origin. Its runtime requests `/entrypoint_config`; a missing configuration produces `config is not valid`. A direct provider check returned HTTP 200 with marker 775855, project 572310 and domain cfbapex.com. All four configured Drive services remain disabled. Permit that exact origin in `connect-src` so the installed integration can load its configuration and send its existing collection requests. Keep the project, features, script and all other policy directives unchanged; do not suppress console errors.

The host school's October 19 game-week announcement explicitly names ESPN+ for Sacramento State at Ball State, October 24 at 3:30 PM ET. A fresh ESPN scoreboard agrees with a valid kickoff. Adopt it through `scripts/apply-oct20-tv-followup.mjs` and separate immutable evidence. Both schedule grids still omit TV; the explicit school announcement resolves that omission. All 56 Week 8 networks are now school-confirmed. Preserve scores, records, polls, other games and source cutoffs. See `docs/TRAVELPAYOUTS_TV_FOLLOWUP.md` for the production handoff.

## D-2026-10-20 — Complete Week 8 research and protect current reporting

Publish the reviewed injury/quarterback items as dated reports with explicit unknowns. Add Donte Lee Jr. and James Laubstein to the long-term ledger, correct Hank Brown's current health/starting context, and distinguish the Oregon competition from injury status. Keep the October 10 official snapshot in a separate historical section; older designations cannot overwrite newer reporting. Preserve all original historical cutoffs.

Publish seven selected Heisman candidates and three eligible upset cases with linked evidence, source dates and honest sourcing confidence. Use Week 7 box-score facts and editorial cases/counterweights, not unsupported scoring weights or an invented independent-engine process. Preserve signed American prices when ordering; malformed prices stay unpriced. The October 20 Betfirm compilation is one reporting chain despite multiple sportsbook labels. ESPN supplies literal provider lines and observation times for upset eligibility. No verified crowd data means no market-trap claim.

Both populated pages use the existing Clean Mode and deliberate Analysis Mode disclosure. Default output hides market prices; clean Heisman ordering remains editorial. Keep previously accepted scores, polls, records, schedules, TV and Travelpayouts configuration unchanged. See `docs/WEEK8_RESEARCH_COMPLETION.md` for scope, exact deliverables, limitations and handoff.

## D-2026-10-20 — Official follow-up and shared GameDay Command Center

Adopt the Sun Belt's literal Singleton Questionable designation for October 22, preserving its source update timestamp and separately attributed injury description. Leave other statuses unconfirmed while official reports are pending. Validate the new official row collection and keep October 10 history separate.

Keep CFB Apex's reviewed generated release as the single authority. Add a versioned, read-only, odds-free public projection and native Command Center; adapt the user's Lovable GameDay Command project to the same feed. This provides concurrent weekly data updates without duplicate manual data entry, preview-database authority, new credentials, iframe permissions or per-refresh Lovable AI credit spend. Use content revision plus independent module dates, dynamic reviewed weeks, honest errors and server-time cutovers. Preserve Clean Mode and the existing domain/deploy process. Sequence follow-up writers with an atomic token lock and exact-head merge checks. See `docs/WEEK8_OFFICIAL_FOLLOWUP.md` for the bounded publication runbook and acceptance.

Live browser follow-up: the existing display-family token resolves empty on production, invalidating a whole font shorthand. Use separate font-size/weight/line-height declarations with a monospace family fallback for Command Center headings so typography remains legible independently of the font token.

Review follow-up: the same official-row validator gates ingestion and the earliest stage of every build, including direct edits. Require canonical reviewed game ID/date/team/matchup/research-week agreement and a parsed HTTPS URL. Add owner-verified interrupted-lock recovery with exact token/owner matching and an archived recovery reason; do not expire locks based on age. These safeguards protect subsequent automatic releases; they do not alter Singleton's source status or source dates.

## D-2026-10-22 — Six official Week 8 designations and honest publication precision

Publish Singleton Available for October 22 and Denegal, Smothers, Taylor and Bowman Questionable plus Moore Out for October 24 from matching public conference reports. Preserve the prior Singleton observation and all historical official/ledger rows. Do not promote an omitted Indiana name, empty Mountain West embed, pending MAC report or Ohio State bye to clearance. Other module and row source cutoffs remain unchanged.

Permit a real calendar publication date only when `publication_precision: "date"` explicitly records the Big Ten public board's missing clock time. Require full UTC retrieval timestamps and preserve canonical game/source validation in ingestion and every build. Date-only evidence must not become an invented midnight timestamp. The existing published Lovable schema accepts the unchanged string fields; an additive precision marker needs no companion build, credits or republication. The user-approved remaining schedule is Saturday October 24 at 3 a.m. Pacific, then stop.

PR review follow-up: reject timezone-less publication timestamps and require `Z` for UTC retrievals. Verify browser-captured rows against the hashed report block, both matchup teams, player/position/jersey, literal status group and displayed publication date/time, alongside the existing JSON-source assertions.

2026-10-24 UTC / October 23 Pacific results refresh: Publish seven completed October 20–22 Week 8 games only after fresh ESPN/NCAA final, identity and score agreement. Preserve kickoff instants, original game IDs, quarters and overtime. Reconcile every one of 138 overall/conference records against fresh ESPN standings and the prior snapshot plus those finals. Friday in-progress games are held as non-final. Schedule, polls, leaders, injury and editorial cutoffs remain independently dated. Evidence: data/cfb-2026/refresh/evidence/2026-10-23-week8-results.json. Release through the existing serialized main workflow; no production database changes.

2026-10-24 GameDay follow-through: refresh the shared reviewed snapshot from main 156c893 with five ESPN/official-school Friday finals (Duke 19–Virginia 16, UConn 35–UMass 16, Army 38–Tulsa 35, Wyoming 28–Air Force 14, Stanford 31–NC State 28). All 138 overall/conference records reconcile; 12 of 56 Week 8 games are final and 44 remain non-final at the actual source checks. Retain NCAA pregame/null discrepancies, original IDs/kickoffs/quarters, old archive results and unrelated module dates. Native /gameday and the existing Lovable homepage read /api/gameday. Expose the reviewed season and separate previous-results verification date; render elapsed scheduled kickoffs as unconfirmed. PR52 remains untouched; zero/null/mixed statistics-week labels are covered without inferring stats week from the watch week. Dependency versions and lockfiles remain unchanged. Current audit still blocks release; companion Week 0/previous-results label code changes require a separate supported source sync/publication. See GAMEDAY_REFRESH_2026-10-24.md.

Finalization update 2026-10-24T22:06:03.165Z: direct user approval cleared the five scoped dependency/lockfile updates (Next 16.4.3, sharp 0.35.5, nanoid 3.3.18, source-map-js 1.2.2, baseline-browser-mapping 2.11.0). npm install/ci succeeded and production audit reports zero vulnerabilities. Fresh ESPN/NCAA observations reconcile 24 Week 8 finals, 32 without an accepted final, 397 season games played, and all 138 overall/conference records. Results checked 2026-10-24T22:00:46.668Z; records 2026-10-24T22:00:46.603Z. NCAA now confirms Friday finals as well. Earlier audit/source/browser status below is historical; current full checks and live acceptance remain required. No source dates were advanced for unrelated modules. Lovable compatibility turn umsg_01m5qz475ee268q8whpa1a65wq is in progress; no companion publication yet.

DRAFT HOLD: final native checks completed 2026-10-24T22:16:09.6851261Z: npm run verify, cf:types and deploy:dry-run all exit 0. 112 unit, 19 rendered, 2 accessibility, 2 SEO and 2 link tests passed with zero failures/skips. The 17-image visual artifact check only validates existing captures/dimensions; it does not establish fresh browser acceptance. Candidate production dependency audit: zero findings. Source gate 2026-10-24T22:17:35.991Z: FAIL because new completed event 401858495 (Oregon Ducks at Illinois Fighting Illini) appeared after the 24-final cutoff; genuinely refresh/reconcile before release. Native browser acceptance remains incomplete due to kernel-assets startup failure; hosted browser could not run because credits are exhausted. Companion protected startup auth-file diff and absent standalone build/typecheck exits remain separate blockers. No new merge/deployment/rollback.

October 25 continuation: current main remains 156c893; PR53 stays on its existing branch. Fresh results 2026-10-25T09:30:41.132Z and all 138 records 2026-10-25T09:24:06.178Z: all 56 Week 8 games are final, 429 season games played, no reviewed Week 8 games remain scheduled. NCAA retains in-progress partial values for Utah/Houston and NDSU/New Mexico; fresh official school final reports plus ESPN corroborate 21–13 and 21–16 respectively. Preserve NCAA discrepancies and the uncorroborated ESPN NDSU/New Mexico listed kickoff change (retain original school-verified 02:00Z). No blanket timestamp changes. Browser tool is recovered; final-candidate acceptance and fresh security/full checks will run. Five dependency approvals remain fulfilled. PR52 unchanged; Week 0/null-copy overlap is covered by PR53.


October 25 Week 9 pivot: complete source-derived Week 8 archive and separate upcoming Week 9 cutover. Full NCAA/daily ESPN inventories match 56/56 in each week; all 138 records reread; October 25 published AP/Coaches editions retain date precision and prior editions. Eight kickoff fields and 15 TV fields remain held, not invented. Native/API/Lovable share one feed and content revision; preserve explicit archives, valid Week 0, source dates, correction history and last-good refresh behavior. Prior status entries above are historical. Current contract and acceptance gates: WEEK9_GAMEDAY_RELEASE.md. DukeFantasy, authentication and unrelated dependency versions unchanged.


## PR53 review follow-through — October 26, 2026

Reconcile main a5935c90 into PR53 with both parents retained. Keep PR53's nullish Week 0 and source-derived statistics-week implementations of PR52's week-label changes. Use the existing parse5 dependency for NCAA script extraction and school text, escape literal fallback TV labels, preserve delayed statuses and provisional scores, and reject duplicate logical inputs. Smoke-test HTML comment stripping is assertion-only, so its injection finding is a documented false positive. This review repair does not authorize deployment or companion changes.


### Assertion-only HTML comment parsing follow-through

The smoke comment-filter alert is a contextual false positive: normalized HTML feeds only string assertions, with no rendering or execution sink. Use the existing parse5 parser to remove actual comment nodes, including template comments, while preserving literal comment-like text inside scripts. A focused regression pins this distinction. No security query, scanner, gate or authentication control is suppressed or disabled.


## October 28 native weekly refresh

Owner-approved native-only release from main 50afe3d5. Reconcile 56 Week 8 finals, two October 27 Week 9 finals, 54 upcoming games and 138 whole-team records. Four displayed national leader categories are independently updated through October 27. Keep all other module dates; explicitly label historical coverage and withhold unsupported current NIL and playoff output. Null recruiting stars are unknown, not unrated. Preserve companion applications, unrelated PR54 and existing gates. Exact source/field mapping, indexed-source limitation, cutoff, deployment target and rollback: [WEEKLY_REFRESH_2026-10-28.md](WEEKLY_REFRESH_2026-10-28.md). Candidate, synthetic-merge, merged-main, deployment and live verdicts must remain separate.

Full-season final accuracy amendment: all 568 completed FBS-involving games reconciled, including 122 FCS opponents. Restore 17 omitted September finals, consolidate two duplicates with stable URL aliases, and correct Eastern dates without renaming original IDs. All 138 official records are independently corroborated and also reproduced by the complete inventory. See the linked release evidence for retrieval times, source fields and browser-runtime limitations.

Browser follow-through: the planner footer now uses the actual `/stadiums/<slug>` route only where a venue guide exists; neutral venue guides remain unavailable. Result provenance uses each game’s Eastern playing date as its through-games date and displays the later verification time separately. Recovered September results cannot inherit the old September 5 fallback date.

The current four Power Four conferences contain 67 programs. The rebuilt Pac-12 is outside that group; public cards/filters say Other FBS rather than the obsolete Group of Five count. The legacy internal G5 enum is retained for compatibility and is not a CFP qualification rule.

PR55 review follow-through: reject duplicate published provider rows before Map conversion and assert the full NCAA array count plus unique contest identities. Regressions cover an appended duplicate and a replaced provider ID. Align the No Names interface/header with unknown rather than asserting an unrated/qualifying status. The planner-footer finding is addressed by the supported-route and neutral-unavailable changes.

Final ratings inspection: replace the directory’s unlabeled derived/fallback strength values with published AP rank. Withhold the unverified derived SOS index, preserve the historical inputs and exact AP/Coaches composite formula, date conference SP+/reported-odds cards to September 27, and exclude completed games from upcoming-TV lists. No new rating or probability is invented.

Production concurrency guard: immediately before deployment, read Wrangler’s actual deployment history and require the reviewed prior version 980dc3cc-1034-4da5-a7a1-73a3d0c9ad84 at 100% traffic. Refuse a newer or split deployment. After publication, parse Wrangler’s returned version ID and require that exact version at 100% traffic from provider evidence. Tests cover oldest-first history, newer work, split traffic and missing/invalid evidence. A future release must deliberately review and advance the expected prior version; automatic reruns cannot overwrite newer production work.

## PR54 dependency security release

Dependency-only release of `apps/site`: React, React DOM and `react-server-dom-webpack` 19.2.9 and `@vitejs/plugin-rsc` 0.5.38, with `check:security-floor` asserting those floors. No source, data or route change. The production concurrency guard is advanced deliberately to the reviewed prior version e68bf76c-9dbe-4d89-aac8-ea82bf2a5f7b, which the October 28 refresh (main `bac60635`, Actions run 40775743317) published and which provider deployment history shows at 100% traffic with no later deployment. Rollback target for this release is that version.

## Security-floor check follow-through

The PR54 review found that `check:security-floor` skipped the react and react-dom checks unless react-server-dom-webpack was on 19.2.x, accepted react and react-dom 19.3.0, and stopped searching six directory levels deep. react and react-dom are now checked whatever react-server-dom-webpack version is installed, both the copies the application resolves (top level) and the copies each react-server-dom-* copy resolves; 19.3.0 and pre-release builds are refused for react, react-dom and every react-server-dom-* copy; the installed-tree walk has no depth limit, follows symlinked directories (listing each real directory once), records a directory under every install name that links to it, lists every node_modules directory Node would search from each package's real path (reaching dependencies stored as siblings by npm's linked install strategy, and those hoisted above a package linked with npm link or file:; directories above the inspected root are not searched for packages inside it), matches copies installed under an npm alias by their manifest name, and fails on a directory or manifest it cannot read, or a checked package directory without package.json. The checks moved to `scripts/security-floor.mjs` so tests can import them; `scripts/check-security-floor.mjs` is now an unguarded command line that also runs when started through a linked path, rejects unknown arguments and names the inspected tree. Fixture tests cover each case and run in `npm test`. The check itself is still not a CI or deploy gate.

## GameDay freshness gate scoped to data-publishing builds — October 29, 2026

Owner-approved. `check:security-floor` now runs in the site deploy workflow right after install. The PR54 security release never reached production: main run 100 stopped at `gameday:source-gate` because the October 28 evidence was more than two hours old, so production kept `react-server-dom-webpack` 19.2.8. The gate cannot pass without a new data release, because four Week 9 games (October 28–29) are now final. The deploy workflow now compares the committed `sharedDataRevision` with the revision `https://cfbapex.com/api/gameday` serves. The gate is skipped only when the two are identical, which means the build publishes no GameDay data. Any difference, an unreadable value or an unreachable endpoint runs the gate, so it fails closed. Every data release still needs fresh evidence within two hours. The post-deploy snapshot, revision and archive checks are unchanged, and the reviewed-version guard still requires e68bf76c-9dbe-4d89-aac8-ea82bf2a5f7b at 100% traffic. The Week 9 midweek finals stay unpublished until the next data release.

October 30 vinext 1.2.0 security upgrade: vinext moves from 0.0.50 to 1.2.0 for GHSA-8969-277p-8rrm (high) and GHSA-2956-r8mj-w5c4 (medium), both fixed in 1.2.0. 1.2.0 is the newest release whose peer range accepts React 19.2.x; 1.2.1 and later require React ^19.3.1. CI now runs `check:security-floor -- --require-vinext`. Four 1.2.0 behaviour changes are handled so the site serves what 0.0.50 served. The built Worker imports `cloudflare:workers`, so the rendered-HTML suite runs it in workerd through Miniflare 5.20260730.0-alpha (a devDependency, at the version Wrangler 4.118.0 already installs), answers outbound requests with a deterministic 503 and forwards the production host. Metadata was streamed after `</head>` to user agents outside Next's HTML-limited bot list, Googlebot included, so `htmlLimitedBots: /.*/` keeps title, description and canonical in the head; a request with no User-Agent still gets streamed metadata, because vinext treats an empty User-Agent as a streaming client. The root `app/loading.tsx` is removed. Under 0.0.50 only the homepage streamed behind it; every other page rendered inline, and the site has no client-side navigation. 1.2.0 streams every page behind it, which flashed the skeleton before the content, left the content hidden without JavaScript, and sent unknown paths their not-found page with status 200. Without it, every page, the homepage included, renders inline and unknown paths get 404 again. vinext 1.2.0 also answers `/_next/image` itself with a redirect that dot segments in `url` can aim at another origin (fixed upstream in 1.2.1, with no advisory), so the Worker serves `/_next/image` through the same asset-only optimizer as `/_vinext/image`; no page links either endpoint today. Client assets move from `/assets/*` to `/_next/static/*` with a generated immutable cache rule, and `scripts/fix-font-urls.mjs` now has nothing to rewrite. The reviewed production version is 847cb462-c7e7-473c-9974-dc59a0167584, deployed October 30 at 04:00Z.

## D-2026-11-03 — Transfer portal answer-led explainer

Extend the existing root transfer board rather than create a competing URL. Add definition, current-dataset window dates, inclusion rules, board-use guidance, coverage limits, and FAQs in `transfer-portal-guide.tsx`. Change root metadata and hero copy to answer `cfb transfers` and `transfer portal`; leave team ledgers and all transfer records untouched.

Use only the existing 2026-cycle dataset’s January 2–16, 2026 winter window and its stated compilation context. Explicitly disclose that the championship extra window and 2027 cycle have no supplied dates. Do not turn a content request into an unsupported NCAA rules update.

## D-2026-11-08 — Weekly refresh: Week 9 completion, Week 10 finals, Week 11 slate

Single reviewed release advances the GameDay board to weeks 6–11 at cutoff 2026-11-08T13:54:26.690Z. Week 9's two published October 27 finals keep their original verification stamps; 54 new finals complete it. Week 10 contributes 62 FBS-vs-FBS finals plus one FCS result that stays outside the interface. Week 11 arrives as the full 67-game slate with 13 official TBD kickoffs and 14 unpublished networks. Full-season audit advances to 685 completed finals (562 interface / 123 FCS) across ten NCAA weeks; `full-season-validation.mjs` reads counts from the audit's committed counts block so each future audit advances them deliberately.

Five late Saturday finals carry literal school-page corroboration while the NCAA scoreboard remained in-progress. All 138 whole-team records equal their official NCAA standings rows; the poll editions advance to November 1 with the poll-gap rows keeping the UI field contract (`ap`/`coaches`/`ap_points`/`coaches_points`). Draft PR 57 is closed as superseded by this release, not merged. The reviewed production target advances deliberately to `cb5df1f4-74b9-4d75-9fa6-150cad85e8be` (PR60 deployment, verified from provider history before this release).

## D-2026-11-15 — Weekly refresh: Week 11 finals, Week 12 slate

Single reviewed release advances the GameDay board to weeks 6–12. It was due Sunday, November 15 and was captured Monday, November 16, after the 14:00 UTC Week 12 cutover, under the owner's standing approval. All 67 Week 11 games are verified finals (ESPN completed with quarter sums, NCAA scoreboard F with the same score); Week 12 arrives as 66 FBS-vs-FBS fixtures with every kickoff and network announced, and four FBS-vs-FCS fixtures stay outside the board with ESPN conference-id evidence. Full-season audit advances to 752 completed finals (629 interface / 123 FCS) across eleven NCAA weeks and 86 provider days. Exact sources, counts and the two-hour receipt window: [WEEKLY_REFRESH_2026-11-15.md](WEEKLY_REFRESH_2026-11-15.md).

Ole Miss at Oklahoma moved from Saturday to Sunday, November 15. It keeps its published id `2026-11-14-ole-miss-at-oklahoma`, carries the Eastern playing date November 15 and has a host-school receipt. Game ids never change, so the builder now takes a final's id from its published scheduled row.

Polls keep their own dates. The November 15 AFCA Coaches edition is published; no November 15 AP edition existed on ESPN or NCAA, so the November 8 AP edition is kept unrelabeled and the gate fails when a newer one appears. The editorial composite stays the November 8 average rather than mixing editions of two dates; the composite test now pairs editions of the composite's own date.

Three ESPN/NCAA kickoff disagreements are settled only by the host school's official schedule (Western Michigan, Buffalo, Air Force), each agreeing with ESPN; the NCAA instant stays a recorded observation. Air Force's host (`goairforcefalcons.com`) was added to `official-school-hosts.json` after confirming the official site; the other three hosts were already listed.

Records: all 138 equal ESPN standings and reproduce from the finals. NCAA standings rows are now resolved by exact school name. Four rows there had not yet counted a verified Week 11 final (Clemson, California, Oklahoma, Ole Miss); they are recorded as lagging observations with separate corroboration (ACC standings page, host-school receipt), not trusted. The November 8 builder's nine-conference-page corroboration never ran (its conference ids did not match), so this release states only the corroboration it actually asserts. The conference tables' date label now follows their reconciliation instead of staying on October 28.

The reviewed production target advances deliberately to `57cd109c-5604-4d04-9d2b-7dbccc093b28` (PR 63 deployment, verified from provider history before this release). The builder and source gate retry a non-200 source answer twice; a receipt is still only a fresh 200.


## 2026-11-20: Production target follows the live postseason release

The PR 65 main deploy (run 44538961824) stopped at the production-target guard: it still expected `57cd109c` (PR 63), but PR 64's main deploy had already moved production to `78b3ff21` on November 16. The postseason release then went live through a manual `wrangler deploy` from the owner account on November 19 at 14:08 UTC as `c96e0422-7e5b-4416-a4f0-1d263fa1cebb` (deployment `04c5ddd0`). The reviewed target advances to that version, read from provider deployment history on November 20. The Watch page fixes Copilot flagged on PR 65 (`environment.siteUrl`, Week 14 championship rows) were already in main and are unchanged here.

After PR 66 merged (with `[skip ci]`), the site was redeployed from main through `deploy-site.yml` by manual dispatch (run 44712436235). The guard passed against `c96e0422`, production moved to `b7061c1a-b145-4777-951e-8ba5be03b151` (deployment `f7bea3df`, 2026-11-20T09:39:53Z), and the post-deploy acceptance checks passed. The reviewed target advances to that version so the next release starts from the live one.

## 2026-11-22: Dated JV Gibson profile on the existing Javonnie URL

The owner approved the bounded SUPERDESK page correction and draft PR, with merge conditional on passing checks. The official Cincinnati roster uses JV Gibson while the existing page exposes only an older transfer event. A single page-specific profile supplies the alias, title, description and dated roster facts. Existing player cards and the self-canonical URL are retained; the transfer event keeps its original facts and source. The Cincinnati team link supplies the existing schedule/roster path. No GameDay data, current player statistics, other player profile, advertising or deployment setting is changed.

Production deployment remains separately gated by owner approval. `.github/workflows/deploy-site.yml` deploys pushes to main, so a merge would publish and must remain held unless that production action is approved. The saved GSC record is a pre-release baseline, not a ship-time or outcome claim.

### November 22: approved release and social metadata completion

The owner subsequently approved the recommendations, pushes, merges, production deployment and live verification. PR 68 released as main `0d99ab9eeacf6ed142eee3f3b35dbd883c1f62a9`; run 45040762387 verified deployment `5ca1a26d-6558-4487-ab1a-690c607295aa` and version `13f3393b-41af-4896-95fa-d7aab17d2c86` at 100% traffic. The GameDay data revision was identical before and after release.

The live player page had the intended title and description, but Open Graph and Twitter inherited generic site text. The follow-up explicitly sets only this reviewed player's social title, description and canonical Open Graph URL, retaining the parent images and brand. The production guard advances to the observed PR 68 version without weakening its strict traffic/version checks. Other players, generated datasets, recipes, APIs and provider settings are outside this correction.

### November 23: production target follows the PR 69 deploy

PR 69 merged as main `4404b9c` and its main deploy (run 45041725857) moved production to `961d3545-84d0-4c69-8177-7e2387d5eec1` (deployment `f55fd6b6-e919-4c96-b241-172c4790a5d4`, 2026-11-22T16:06:11Z) while the guard still expected `13f3393b`. The reviewed target advances to that version, read from provider deployment history on November 23 at 100% traffic, so the Week 13 weekly refresh starts from what is live. Merged with `[skip ci]` so this bookkeeping change does not itself redeploy.

## D-2026-11-22 — Weekly refresh: Week 12 finals, Week 13 slate, November 22 polls

Single reviewed release advances the GameDay board to weeks 6–13. It was due Sunday, November 22 and was captured Monday, November 23, after the 14:00 UTC Week 13 cutover, under the owner's standing approval. All 66 Week 12 board games are verified finals (ESPN completed with quarter sums, NCAA scoreboard F with the same score) and four FBS-vs-FCS finals stay outside the board; Week 13 arrives as 69 FBS-vs-FBS fixtures with every kickoff and network announced. Full-season audit advances to 822 completed finals (695 interface / 127 FCS) across twelve NCAA weeks. Exact sources, counts and the two-hour receipt window: [WEEKLY_REFRESH_2026-11-22.md](WEEKLY_REFRESH_2026-11-22.md).

Polls: ESPN publishes both November 22 editions, so AP, Coaches and the composite all advance to November 22. The November 16 AP edition (never carried by the site) supplies the Week 12 pregame ranks and is archived with its own date.

Kickoffs: every Week 13 kickoff is the same instant on ESPN and the NCAA scoreboard, so none is settled by a school page. A first capture earlier the same morning needed sixteen host-school receipts and one hold because the NCAA scoreboard had not yet filled in its times; it was discarded unpublished once the scoreboard caught up. The builder now ignores a reviewed host rule when the NCAA scoreboard states the provider instant itself, so a scoreboard that catches up between captures no longer stops the build.

`tests/week12.test.ts` becomes the archive of the November 15 release and reads that release's evidence; `tests/week13.test.ts` covers this one.

The reviewed production target was advanced to `961d3545-84d0-4c69-8177-7e2387d5eec1` by PR 70 before this release and advances again by its own pull request after this release deploys.

### November 23: production target follows the PR 71 deploy

PR 71 (the November 22 weekly refresh) merged as main `a803db1` and its main deploy (run 45243476952) moved production to `21117e75-ce9a-4c4f-8a6d-dc8a54fb188e` (deployment `efb0d7f7-7f9e-42fd-a60c-bab63542bcfa`, 2026-11-23T18:57:51Z). The reviewed target advances to that version, read from provider deployment history on November 23 as the newest deployment at 100% traffic. This change touches the guard and this log only and merges with `[skip ci]` so it starts no deploy.

### November 24: production target follows the PR 73 deploy


### November 24: production target follows the PR 75 deploy
PR 75 (the First Round intro on /stadiums, copy only with no data change) merged as main `c9a81ce` and its main deploy (run 45457690523) moved production to `e1c1527b-247f-4bd7-993a-617c1738e4e1` (deployment `b0b2638e-3fe9-414c-8cb5-16ab23deaa6c`, 2026-11-24T18:19:00Z). The reviewed target advances to that version, read from provider deployment history on November 24 as the newest deployment at 100% traffic. This change touches the guard and this log only and merges with `[skip ci]` so it starts no deploy.
PR 73 (Pacific time beside Eastern on kickoff times, a display formatter with no data change) merged as main `b039a68` and its main deploy (run 45404734052) moved production to `6760d426-1d5f-4fcc-8bcc-de90a6189f31` (deployment `d2d416ae-a3c7-49b8-a87f-b60aaed88973`, 2026-11-24T13:36:20Z). The reviewed target advances to that version, read from provider deployment history on November 24 as the newest deployment at 100% traffic. This change touches the guard and this log only and merges with `[skip ci]` so it starts no deploy.

### November 24: production target follows the PR 77 deploy
PR 77 (the CFP Selection Committee rankings of November 24 as a fourth table on /rankings; the GameDay snapshot and its data revision unchanged) merged as main `da025cd` and its main deploy (run 45526600363) moved production to `0187f6f4-1bc0-429a-8660-d0ca95686571` (deployment `8c3612fd-c0af-4236-9653-338411eda716`, 2026-11-25T01:35:33Z). The reviewed target advances to that version, read from provider deployment history on November 24 (Pacific) as the newest deployment at 100% traffic. This change touches the guard and this log only and merges with `[skip ci]` so it starts no deploy.

## D-2026-11-28 — Scoped Week 13 results

The reviewed snapshot publishes the Iowa and Ole Miss Friday finals after the school recaps, NCAA scoreboard and ESPN agree. Its Week 13 results date covers these two games. The schedule and full records review dates retain their earlier captures. The Friday capture also verifies the four teams' overall records. Preserve the 69-game slate and stable game IDs. Iowa's announced 12:00 p.m. ET kickoff stays as listed by the NCAA while the later ESPN timestamp remains in source observations.

### November 28: production target follows the November 25 manual deploy
The PR 79 main deploy (run 46167189791) stopped at the production-target guard: it still expected `0187f6f4` (PR 77), but a manual `wrangler deploy` from the owner account had moved production to `ff8d95b9-073d-4a8d-8794-440c196d27ae` (deployment `7eacf0e4-fa8d-4a54-a23e-54390e5362a4`, 2026-11-25T21:38:47Z) with no workflow run. That version serves the same GameDay data revision as main before PR 79 (`a1ef2127…`) and the same bindings, and no unmerged branch matches it. The reviewed target advances to that version, read from provider deployment history on November 28 as the newest deployment at 100% traffic. Unlike earlier guard-only changes, this one merges without `[skip ci]` so its main deploy publishes the PR 79 Friday finals before the Week 13 Saturday slate.

### November 28: production target follows the PR 80 deploy
PR 80 (the guard advance past the November 25 manual deploy, which also published the PR 79 Week 13 Friday finals, data revision `4ec4ab93…`) merged as main `f68c68d` and its main deploy (run 46168172551) moved production to `81459983-11b4-4d3f-b939-ffe823209a13` (deployment `3b128d9a-c1a2-4537-ac50-a020f8a9cbd7`, 2026-11-28T17:03:06Z). The provider receipt, the cross-surface production check and the GameDay revision and archive parity smoke all passed. The reviewed target advances to that version, read from provider deployment history on November 28 as the newest deployment at 100% traffic. This change touches the guard and this log only and merges with `[skip ci]` so it starts no deploy.

## D-2026-11-28b — All Tuesday–Friday Week 13 finals

The reviewed snapshot now publishes all 16 Tuesday–Friday Week 13 games as finals: the two MAC games of November 24, TCU at Texas Tech on November 26 and all 13 Friday games, including the Iowa and Ole Miss finals already on the board. Each final lists the same final state and score on the ESPN scoreboard for its date and on the official NCAA Week 13 FBS scoreboard, and its quarter scores sum to the final; every NCAA final in that inventory is on the board. New rows cite the NCAA game page as their source; Iowa and Ole Miss keep their school recaps. All 16 were re-verified in one capture (`evidence/2026-11-28-week13-finals.json`), which is the results date. The 32 teams' overall records come from the same ESPN captures and each equals its prior reviewed record plus this result. Game IDs, kickoffs, venues and networks are unchanged from the reviewed schedule; NCAA start times match the reviewed kickoffs and ESPN lists every published network. The 53 Saturday fixtures keep the November 23 schedule review. Conference tables keep their own dated reconciliation. `scripts/check-week13-finals.mjs` re-fetches every source in the deploy gate.

### November 28: production target follows the PR 82 deploy
PR 82 (all 16 verified Tuesday–Friday Week 13 finals and the 32 teams' records, data revision `923ab936…`) merged as main `dd7406e` and its main deploy (run 46171346887) moved production to `cd8821af-2f85-4163-b89a-682ae25a4795` (deployment `773febc3-8ffa-459e-ad29-cf56f748d164`, 2026-11-28T17:38:02Z). The reviewed target advances to that version, read from provider deployment history on November 28 as the newest deployment at 100% traffic. This change touches the guard and this log only and merges with `[skip ci]` so it starts no deploy.

## D-2026-11-29 — Week 13 archived: all 69 finals

Every Week 13 game is now a verified final: the 16 Tuesday–Friday games already on the board and all 53 Saturday games. A fresh capture (2026-11-29T17:41:10Z; the 13:44Z capture behind PR 84 lapsed past the two-hour source gate before its deploy reached the gate, so that run stopped before publishing) of the ESPN scoreboard for November 24, 26, 27 and 28 and the official NCAA Week 13 FBS scoreboard lists all 69 games final with identical scores; every line score sums to its final, every game keeps its reviewed kickoff and stable game id, and every published network appears in ESPN's broadcasts. With no game open, Week 13 follows the reviewed archive contract (results date, no `results_partial`), as Week 12 did. All 138 teams played once in Week 13; each team's overall record is ESPN's after that final and equals its November 23 reviewed record plus the verified result (0 exceptions). Conference standings tables keep their November 22 date. `build-week13-finals-2026-11-29.mjs` records any game not final on both sources as pending and keeps the week partial instead; this pass had none. Only Army–Navy (December 12) remains scheduled, so the playoff simulation's forced-outcome test now exercises the mechanism on a temporary contender game when no remaining fixture has one.

### November 29: production target follows the PR 85 deploy
PR 84 (Week 13 archived: all 69 verified finals and the 138 teams' records) merged as main `f25ef24`; its main deploy (run 46290773763) stopped at the GameDay source gate because the 13:44Z capture had passed two hours, so it published nothing. PR 85 re-captured the same sources at 17:41Z (unchanged results) and merged as main `feb1162`; its main deploy (run 46291039229) moved production to `49d9984e-e242-4933-8559-69a2c8880144` (deployment `e26b0c25-5862-4137-ac42-b20b30b4caa6`, 2026-11-29T17:43:49Z). The provider receipt, the cross-surface production check and the GameDay revision and archive parity smoke all passed. The reviewed target advances to that version, read from provider deployment history on November 29 as the newest deployment at 100% traffic. This change touches the guard and this log only and merges with `[skip ci]` so it starts no deploy.

### December 1, championship schedule and AP ballot

The December 1 capture completed at 10:14:14 UTC and remains eligible for two hours. The protected deployment checks the serving version and performs a public smoke test. Production remains on version `49d9984e-e242-4933-8559-69a2c8880144` until that deployment succeeds. Added ten unplayed championship fixtures and the November 29 AP ballot. The rankings page and Week 14 boards read the new AP edition independently so archived matchup badges and the coaches, composite and committee tables keep their own dates. The source gate checks the schedule against live official listings and the unchanged archive against its previous digest.

## December 1, 2026 stadium release

Cloudflare run 46635998972 deployed 350e65a at 100% on Worker version cfdbd9cb-b74f-4a90-91b6-917aebb53932 (deployment 5c7a041b-98d0-49eb-afe3-2c24ab8f9a05). Both stadium guides returned their corrected entry rules on the public domain. Record this version as the next release guard target. The current AP top-five check verifies ranks and team links against the poll selected for the active week.

## December 3, 2026, championship designation

ESPN event 401869534 and the stadium ticket listing designate Indiana as home and UCLA as away at neutral-site Lucas Oil Stadium. The verified snapshot keys the existing public game ID to ESPN’s event ID so scheduled and final views resolve to the same canonical.

## December 3, 2026, corrected Big Ten URL

ESPN event 401869534 lists UCLA as away and Indiana as home, so the game now uses its corrected public ID, `2026-12-05-ucla-at-indiana`. The earlier ID moves to `lib/retired-game-ids.ts`. The Worker answers `/games/2026-12-05-indiana-at-ucla` with a 301 to the corrected game and keeps the query string. The scheduled view and the final now share one ID, so `publicGameIds` is no longer needed. Removing it changes the data revision, so the release must pass the two-hour source gate. `npm run gameday:recapture-week14` re-fetches the fifteen sources, writes nothing unless every one answers 200, then rebuilds the dataset and runs the gate.

## December 6, 2026, CFP Selection Day

Use the dated committee table for the CFP rankings and the committee's published bracket for the playoff route. Keep the forecast model withheld. The pre-deployment check requires 100% traffic on Worker v154 (`10e57f93-d1f7-47b3-9438-b4dd07ddd9e3`). Cloudflare deployment `db5c3357-0a64-4884-ba7e-b3180fe93812` served that rollback version before release.

## 2026-12-09 Week 15 rollover

The Week 15 board selects Navy at Army and preserves all championship results. Source evidence is recorded in `data/cfb-2026/refresh/evidence/2026-12-09-week15-army-navy.json`. The production gate checks the serving Heisman-release Worker version `08975dd1-d17b-4461-87b4-44dc5647bcc4` before publishing the Week 15 update.

## 2026-12-12 · Heisman finalists and Saturday broadcasts

Use the existing Army–Navy URL and two explicitly listed FCS guide IDs. Keep FBS data independent. Each page has a responsive original GPT illustration and a separate sharing image. School roster portraits informed the editorial brief. No roster photography is bundled. The trophy and finalists have equal treatment pending an official announcement. Release run 48904599188 recorded the previous Worker version 081671f2-358b-4a93-9d93-c4b1626f2973 at full traffic. The production guard still requires an exact match.

- 2026-12-13. Published the Heisman victory and voting, the Army–Navy FBS final, the Celebration Bowl and FCS guide results, and the first-round campus slate. The South Dakota–Tarleton State result appears as context in the existing South Dakota State guide.

- 2026-12-13. List team transfer ledgers with at least one recorded move. Omit a modification date because per-ledger update timestamps are unavailable.

## 2026-12-14 — Independent Watch broadcast archives

Validate explicit Watch weeks against the retained broadcast editions independently of the reviewed GameDay weeks. Pass the valid Watch selection separately so early-season archives remain reachable. Final-game links derive their edition from the matching broadcast row rather than the game's historical week number; a missing archive stays unavailable. The rendered regression covers early and current editions, invalid and repeated query values, and the Hawaii–Stanford final's exact matchup in the Week 0 destination. This navigation correction preserves data and source dates; production acceptance remains a separate release check.

## 2026-12-14 — Week 15 Associated Press ballot

Use the December 6 AP Top 25 for Week 15, including matchup ranks. Keep championship-week and earlier editions, the November 22 composite and all result dates intact. Show the AP movement summary only with its own ballot. GameDay displays civil release dates and links back to the previous top tens.

## 2026-12-14 — Wave 3B4 Master AEO CITABLE DOM, WebMCP & Native `cfb-apex` Worker AX

Adopt the Oak & Main Master AEO Contract (`.agent/rules/aeo-contract.md`, referenced via `AGENTS.md` addendum and `CLAUDE.md`) while keeping existing `AGENTS.md` / `apps/site/AGENTS.md` code-review, search-traffic, and release-safety rules strictly authoritative. Keep `apps/site` (`cfb-apex`) and `apps/data-api` (`cfb-apex-data`) strictly separated. Bind `AEO_MD_KV` and `AEO_DB` in `wrangler.jsonc` and `wrangler.deploy.jsonc`; serve Markdown mirrors and `/llms.txt` with `X-Robots-Tag: noindex`, `X-Content-Type-Options: nosniff`, and `Vary: Accept`; emit `Link: rel="alternate"; type="text/markdown"` strictly on the six compiled mirror routes (`/`, `/playoff-bracket`, `/methodology`, `/data-sources`, `/conferences`, `/about`) so no advertised alternate links 404. Annotate only strictly non-PII public lookup forms (`/search`, `/stadiums`) with WebMCP (`SubmitEvent.agentInvoked` + deterministic `respondWith()` matching visible DOM filters, zero `toolautosubmit`), leaving `/newsletter` and `/corrections` unannotated. Compile static SSR snapshots via Miniflare in `.github/workflows/aeo-gate.yml` and publish `kv_upload.json` via the central Oak & Main KV bulk-put workflow rather than mutating the sealed `production-publisher.yml` release flow.

## 2026-12-16 — Markdown index routing

Serve the former public index through the Worker so Cloudflare's static asset routing cannot take precedence over the generated Markdown response. Use the generated index when present and retain the original content as the Worker fallback.

### 2026-12-16 · Separate confirmed results from projections
Use the same event IDs on TV, results, bracket, teams and venue guides. Preserve explicit week routes, verified GameDay data, broadcaster archives and affiliate placements. Use the December CFP bracket and ABC grid for TBS. Keep eligibility and Elo diagnostics offline until new, unseen results validate them. Record the 2027 format separately. The protected site publisher remains the only release path.

## 2026-12-18 · IMP-07 search follow-up

Use direct policy sources for stadium answers and the reviewed player registry for player sitemap entries. Use Organization and WebSite for shared publisher and site identity. The software app rich result requires pricing and rating or review evidence. [Google's software app requirements](https://developers.google.com/search/docs/appearance/structured-data/software-app)

## 2026-12-19 — IMP-11 structured stadium-entry facts

Store postseason venue entry facts as per-field values with their official source address and read date. An absent member means the reviewed venue, host-school, bowl, or CFP page did not state that field; it is not a zero or a negative answer. Stadium capacity is nullable because some venues do not publish an official capacity. Event-specific host information may override a venue's usual gate or parking rule when the organizer publishes a different playoff or bowl rule. Existing legacy prose remains only as descriptive guide copy and does not supply a missing structured fact.

## 2026-12-19 — IMP-11 neutral venues and hosted-game cross-links

Neutral postseason venues join the existing stadium guide dataset as rows with a null team and an explicit slug, rendered through the existing stadium template rather than a new page type. One venue page serves every game at that venue: a postseason row names the stadium guide slug for its venue, game listings on /watch link to that venue page, and the venue page lists each hosted playoff or bowl game with its date, time, and network. The venue's own published capacity supersedes the legacy imported figure when they conflict (Rose Bowl: venue-published 90,888 replaces the imported 89,702, with the venue source recorded). Capacities and gate-opening rules stay empty where reviewed official pages do not state them (AT&T Stadium and Mercedes-Benz Stadium capacity; Rose Bowl, Cotton Bowl, Peach Bowl, and Sugar Bowl gate times).

## 2026-12-19 · IMP-11 bowl venue sourcing decisions

- Bowl-org pages are used as the entry-policy source where they state one (Boca Raton, Frisco, Independence, Sun, Salute to Veterans), per the task rule that a neutral-site or bowl event may differ from the venue's usual policy; the source URL beside each value records exactly which page was used.
- Completed December bowls (Salute to Veterans at Cramton Bowl, Frisco Football Classic at Ford Center) are attached to venue pages through `completedVenueGuides` and render with final results, since they do not appear in the upcoming schedule slots.
- The Frisco Bowl's own domain (friscobowl.com) is parked; the operating organization publishes at thefriscobowl.com, which is used instead. The Hawaii Bowl's hawaiibowl.com is likewise parked and the Sheraton Hawai'i Bowl page at espnevents.com publishes no entry policies, so Hawaii's school venue page is the policy source.

## 2026-12-19 · First-round handoff

Link the organizer's official game-center IDs 51–54 for the first round and 56 for the Peach Bowl. On a first-round game day, the homepage and Watch retain the earliest kickoff pending official editorial confirmation. Record a checked kickoff in `kickoffReviews` with the exact game center and UTC review time. A reviewed final also advances the lead and establishes the bracket result. See the [official CFP schedule](https://collegefootballplayoff.com/sports/football/schedule/) for fixture identities.

Tennessee's official host game center 30512 reported LIVE at 17:13 UTC on December 19. ESPN fixture 401874296 independently reported first-quarter play while the organizer's center 52 still reported pregame. Retain the CFP fixture ID and cite the specific host center for the reviewed start. [Tennessee game center](https://utsports.com/game-center/30512) · [ESPN game summary](https://www.espn.com/college-football/game/_/gameId/401874296)

December 19 at 20:42 UTC. Tennessee game center 30512 reported FULLTIME, Iowa 25 and Tennessee 24, matching ESPN's completed fixture 401874296. CFP's published first-round path sends Iowa to Notre Dame at the Cotton Bowl. Separately, Texas game center 24055 reported LIVE at 20:41 UTC, matching ESPN fixture 401874297's first-quarter status. [Official CFP path](https://collegefootballplayoff.com/sports/2026/12/12/R1-iowa-at-tenn) · [Texas game center](https://texaslonghorns.com/game-center/24055) · [ESPN Texas game](https://www.espn.com/college-football/game/_/gameId/401874297)

December 19 Pacific at 4:19 p.m. Texas's official game center 24055 reported a 44–18 final versus Boise State, also confirmed by ESPN and CFP center 53. CFP's published path sends Texas to Wake Forest in the Rose Bowl. At 4:42 p.m. Texas Tech's official game center 22124 reported LIVE at Miami, corroborated by ESPN fixture 401874298 while CFP center 54 still reported pregame. The exact visiting team's official center can establish kickoff alongside independent confirmation, with the organizer's fixture ID and bracket path retained. [Texas final](https://texaslonghorns.com/game-center/24055) · [CFP Rose Bowl path](https://collegefootballplayoff.com/sports/2026/12/12/R1-bsu-at-ut) · [Texas Tech game center](https://texastech.com/game-center/22124?path=football) · [ESPN Miami fixture](https://www.espn.com/college-football/game/_/gameId/401874298)


## 2026-12-21 · San Juan Bowl and ticker

Opened the [ESPN final game page (401932016)](https://www.espn.com/college-football/game/_/gameId/401932016) and the [NCAA FBS week 16 scoreboard](https://www.ncaa.com/scoreboard/football/fbs/2026/16/all-conf) (contest 6679717, start date 12/16/2026); both returned HTTP 200 and reported Fresno State 38, South Alabama 7, final. Store the result with the early December bowls. The ticker derives cards from the same existing editorial result strings and links to actual Watch anchors or the Celebration Bowl guide instead of manufacturing FBS fixture IDs. Preserve archive week behavior and do not add other scores.


## 2026-12-22 · December 21 bowl results

App State 45, Middle Tennessee 10: [App State](https://appstatesports.com/news/2026/12/21/app-state-football-rolls-to-victory-at-myrtle-beach-bowl.aspx) and [Sun Belt](https://sunbeltsports.org/news/2026/12/21/football-app-state-becomes-first-repeat-victor-in-myrtle-beach-bowl-history-runs-bowl-record-to-8-2.aspx). Texas State 65, Western Michigan 17: [Texas State](https://txst.com/news/2026/12/21/football-texas-state-bobcats-are-famous-idaho-potato-bowl-champions.aspx) and [Western Michigan](https://wmubroncos.com/news/2026/12/22/football-broncos-fall-to-bobcats-in-famous-idaho-potato-bowl.aspx). The existing editorial finals map supplies Watch and ticker; December 22 ESPN kickoffs are unchanged. Preserve San Juan and archived FBS data.


## 2026-12-22 · Tuesday bowl results

Miami (Ohio) 28, Delaware 9: [Miami](https://miamiredhawks.com/news/2026/12/22/football-redhawks-take-down-delaware-28-9-in-puerto-rico), [Delaware](https://bluehens.com/news/2026/12/22/football-falls-to-miami-ohio-in-sanders-grossman-law-puerto-rico-bowl) and [AP](https://apnews.com/article/puerto-rico-bowl-miami-of-ohio-delaware-score-5bb56c1e9118b503b1d161ea81990e00). Georgia Southern 21, Toledo 13: [Georgia Southern](https://gseagles.com/news/2026/12/22/football-eagles-cap-10-win-season-with-cure-bowl-win), [Toledo](https://utrockets.com/news/2026/12/22/football-rockets-fall-to-georgia-southern-in-staffdna-cure-bowl) and [AP](https://apnews.com/article/toledo-georgia-southern-cure-bowl-score-8af14e7133125e10bbf04712e1b0c4a5). Washington 41, Arizona State 23: final on [ESPN](https://www.espn.com/college-football/game/_/gameId/401874411) and [NCAA.com](https://www.ncaa.com/game/6679723). The existing editorial finals map supplies Watch and the ticker.


## 2026-12-22 · Postseason finals file

Publish later bowl and playoff finals from `data/postseason-finals.json` on protected `main`, reread by the Worker, instead of a production release for each game day. The merged pull request is the editorial review. The protected publisher, its approval and its lease are unchanged and still govern every code release. The file can only add a score to a scheduled event; names and paths stay in code, and compiled finals win. The Watch page's visible update date and its existing `dateModified` value follow the file's review date when it adds a final.


## 2026-12-23 · Poinsettia Bowl trolley service

Add the [MTS event service](https://www.sdmts.com/rider-info/events/sdccu-poinsettia-bowl) times to the Poinsettia Bowl line on the Snapdragon Stadium guide. Drop the notice once the game has a final. MTS also lists a 3:30 PM gate time; it is left out because the bowl's own parking page does not confirm it.


## 2026-12-23 · Markdown mirrors after each release

Publish `/*.md` and `/llms.txt` to the shared `AEO_MD_KV` namespace from a separate `publish-mirrors.yml` run, because a Worker release never writes KV. Keep it out of `deploy-site.yml`: a receipt needs its whole run to succeed, so a KV failure there would block the next release. Build from the commit `/api/release` reports, plus the finals file on `main`, and keep the protected environment's approval.


## 2026-12-24 · Finished bowls on stadium guides

Once a hosted bowl has a verified final, its line on the stadium guide shows the date and the score, linked to the reviewed source. The kickoff time, channel, entry link and any transit notice drop off. Games without a final are unchanged.


## 2026-12-24 · Coaching changes, depth charts and ticker

- Head coaching changes live in `data/cfb-2026/coaching-changes-2026.json` and need two independent sources each. The build fails when a change does not match the coach it replaces. A former coach keeps a labeled contract page; a new coach never inherits contract figures.
- The 16 charts from the September 6 SEC research export and the James Madison projection are withheld (`depth-charts-withheld.json`). They named players who had transferred or been drafted. The build now fails when a published chart lists a player from the outgoing transfer ledger or the 2026 draft.
- Postseason ticker cards use the December 6 AP poll. Replace that edition when the final poll is reviewed after the national championship.
- `lib/team-codes.ts` gives each school one unique scoreboard code.


## 2026-12-24 · Pages follow the bowls and the playoff

- After the December 13 cutover the homepage and Command Center lead with the current playoff round, the next kickoffs and the latest finals from the Watch schedule. Every board week becomes an archive under `?week=`.
- Team records add reviewed postseason finals to the regular-season record, so the finals file updates them without a release. Conference tables include the last regular-season week. The Pac-12 keeps its November 23 table, because its last conference games were scheduled separately.
- Team ranks use the December 6 AP poll. Replace it when the final poll is reviewed after the national championship.
- The transfer portal page leads with the January 4–13, 2027 window and its exceptions. The 2026 ledger is labeled as an archive and shows 50 rows at a time.
- The injuries page lists report deadlines for the playoff round in progress. Preseason playoff odds no longer appear as current figures.
- The scoreboard feed includes postseason games and reports itself as degraded when every provider game was withheld.


## 2026-12-24 · Release check on the postseason homepage

The production check looks for the snapshot dates and the last board week on the homepage. The postseason homepage did not show them, so run 51632090613 published correctly and then failed its public check. The homepage now states the regular-season snapshot's week and dates, and a rendered test requires them. `site-reconcile-20261224-bowl-season.json` closes that run's promotion.

## 2026-12-25 · Holiday Bowl game-day transit

The Snapdragon Stadium upcoming Holiday Bowl notice links the [official MTS Holiday Bowl transit guide](https://www.sdmts.com/rider-info/events/onion-holiday-bowl), identifying the Green Line to Stadium station without inferring gate times. Existing parking and entry guidance stays intact. The notice retires from the pending event card after a verified final.

## 2026-12-29 · Rose Bowl ticket options

The upcoming Rose Bowl venue and bracket matchup panels share a dated, direct organizer ticket-options notice. It retires after a reviewed final. The UCLA venue hides the generic resident-team ticket panel for the pending Rose Bowl and restores it after the final. The bracket link is included in the existing Markdown mirror, with no change to the reviewed mirror key set.
