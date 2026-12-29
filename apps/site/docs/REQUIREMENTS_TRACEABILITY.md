# Requirements traceability

## 2026-12-26 · Rose Bowl transportation

The UCLA row in the gameday guide dataset provides the corrected standing route; components/stadium-pages.tsx displays dated event-only advice. The generated dataset and rendered HTML test verify the route and final-aware service details. Existing publisher mirrors remain restricted to the configured allowlist.

## 2026-12-26 · Shared Markdown publisher safety

| Requirement | Implementation | Verification |
|---|---|---|
| Exact scope and immutable approved inputs | `.github/workflows/publish-mirrors.yml`, `scripts/md-mirrors-kv.mjs` | `scripts/test-md-mirrors-kv.mjs` rejects incomplete/foreign/duplicate keys, altered bundles, changed live release and current finals, and checks workflow guard order. |
| Recoverable prior KV state | Production group, protected environment, strict backup and artifact | Backup must cover all 13 expected existing plain-text entries, compare individual GET bytes, reject TTL or metadata, and save approved restore digest before the write. |
| No stale successful publication | Receipt checks after approval, before and after write; every live mirror comparison | Fails closed when current inputs change or live bytes disagree. |

## 2026-12-25 · CFP qualification correction

| Requirement | Implementation | Verification |
|---|---|---|
| Current 2026–27 official CFP selection rules | `lib/aeo-content.ts`, root `aeo.config.json` | `tests/rendered-html.test.mjs` validates home and conferences route statements and official link; AEO gate checks canonical facts. |

## 2026-12-16 — Maryland bike-share map

| Requirement | Implementation | Verification |
|---|---|---|
| Offer the official bike-share map on the Maryland stadium guide | The transit card in `components/stadium-pages.tsx` links to the map after the WMATA and Shuttle-UM guidance | `tests/rendered-html.test.mjs` checks the Maryland guide and a second stadium |

The December 10 Heisman voting release has a section separate from the four confirmed finalists. The Duke team hub links to the released placements, and the Army–Navy matchup lists the ESPN College GameDay window separately from CBS kickoff. Rendered Worker tests cover the ties, Duke history and the two broadcast windows.

Week 13 supports partial results with scored finals and unscored fixtures on one reviewed slate. The source gate checks the two final scores against ESPN and NCAA, checks the four teams' overall records against ESPN, rejects future-dated captures, and requires captures and HTTP responses less than two hours old. GameDay shows the full review date and the separate four-team recheck date. The Week 13 and rendered Worker tests cover both Iowa and Ole Miss finals and the Michigan at Ohio State schedule control.

Affiliate disclosure correction: the disclosure page and each stadium, team and watch ticket/travel module must state the potential commission before sponsored links. Rendered Worker tests check these surfaces and the absence of the unsupported earnings claim. Partner approval and network-side receipts remain separate acceptance gates.

| Requirement group | Implementation | Evidence | Status |
|---|---|---|---|
| Agent operating system | `AGENTS.md`, `.codex/`, `docs/AGENT_ROSTER.md`, `docs/HANDOFF_PROTOCOL.md` | Repository inspection | Complete |
| Scoreboard and schedule | Catch-all routes, `HubApp`, typed fixtures | Unit, link, rendered HTML, desktop/mobile browser journeys | Complete |
| Portal and volatility | Portal route, filters, comparison states, candid fixture model card | Browser journey + model documentation | Complete (fixture) |
| Playoff simulator | Deterministic simulation, URL scenarios, participant validation, two-sided forcing | Six domain tests + API integration + browser journey | Complete (fixture) |
| Coaching and buyout | Coaching routes, timeline, searchable carousel, buyout calculator | Formula and browser checks | Complete (fixture) |
| DFS projections | Disclosure-gated route with inactive-player zeroing | Domain test + browser journey | Complete (fixture) |
| Team/player/conference/stadium | Dynamic templates with conference slug filtering | Route/link tests + visual QA | Complete (fixture) |
| Provenance and fixture labeling | Synthetic status, visible demo/source/time badges | Contract tests + browser evidence | Complete |
| Clean Mode default | Device-local preference with native disclosure dialog | Keyboard/browser journey | Complete |
| Accessibility | Semantic UI, native modal behavior, focus states, reduced motion | Automated assertions + keyboard browser QA | Complete with manual-screen-reader follow-up |
| SEO | Canonical-domain metadata, structured data, noindex robots, empty sitemap, feeds | SEO and rendered HTML tests | Complete for public fixture beta |
| Ads/CRM/affiliate/social | Inert/provider-neutral fixtures and governance documents | Docs and opt-in journeys | Complete as architecture only |
| Security/operations | Worker headers, request validation/caps, health/readiness, identity/allowlist admin, deployment config/runbooks | Zero high npm audit + integration tests + Wrangler dry run | Complete pending live hostname smoke test |
| Independent release review | Product, data licensing, sports-model audit, then red-team re-review | `docs/BUG_AUDIT.md` and agent handoffs | Complete after final re-review |
| Research-report validation | Primary-source correction and claim quarantine | `docs/RESEARCH_REPORT_AUDIT.md` | Complete for July 31 report |
| Live provider procurement | Common rights/coverage/SLA/pricing questionnaire | `docs/PROVIDER_RFP.md`, `docs/DATA_PROVIDER_MATRIX.md` | Blocked: vendor responses/contracts |
| Live ingestion policy | Canonical transitions, documented correction handling, environment isolation, idempotency material | `lib/live-data.ts`, `tests/live-data.test.ts`, `docs/LIVE_DATA_STRATEGY.md` | Foundation complete; adapters/bindings blocked |
| Public activation controls | Deny-by-default evidence gates and staged runbook | `lib/release-readiness.ts`, `/api/readiness`, `/admin`, `docs/PUBLIC_LAUNCH_RUNBOOK.md` | Complete for pre-deployment gating |
| Replay/shadow pilot | Contracted provider replay and live comparison | Future provider adapters, D1/R2/Queue bindings, pilot artifacts | Blocked: contract/credentials |
| Public fixture URL | CFB Apex branding, Cloudflare Worker config, apex/`www` routes, noindex and live kill switches | `wrangler.deploy.jsonc`, Worker redirect, `docs/DEPLOYMENT_EVIDENCE.md` | Complete |
| Public live-data URL | Licensed, tested, staffed, legal-approved, explicitly authorized release | Public launch runbook and final release evidence | Not authorized |

## October 5 Week 6 refresh

| Requirement | Implementation | Evidence |
|---|---|---|
| Consistent current week | `lib/homepage-data.ts`, verified scoreboard snapshot | `tests/refresh.test.ts`: 56 scheduled and completed Week 5 results, shared ticker |
| Eastern rollover and DST | `lib/game-calendar.ts`, `lib/homepage.ts`, `lib/scoreboard.ts` | Friday UTC rollover and November offset regressions |
| No scheduled duplicate of a final | matchup/week reconciliation in `lib/cfb-dataset.ts` | Penn State–Northwestern and Fresno–Washington State regressions |
| Poll date and Miami entity mapping | reviewed AP/Coaches source boards, ranking copy | October 4 release + Miami ACC test |
| Confirmed cumulative metrics | `components/broadcast/current-metrics.tsx` | NCAA through October 3; 1,851 Atkinson yards |
| Rebuild preserves reviewed results | `scripts/build-dataset.mjs` + verified JSON | Deterministic snapshot build; no provider outage rollback |
| Source honesty | module-specific dates, unpublished records, snapshot labels | Retained portal date and null pregame scores tests |
| Production update | `npm run deploy:production` in `apps/site` | Pending Cloudflare owner credentials and release verification |

| Requirement | Implementation | Evidence |
|---|---|---|
| Full FBS board coverage | audit patch + coverage check in `scripts/build-dataset.mjs` | `tests/refresh.test.ts`: 58 scheduled, both restored games; live check fetched 7/7 days |
| No free-text FCS exclusions | `espn_conference_ids` evidence on every excludedGames row | hermetic build check throws otherwise |
| Poll completeness | others_receiving_votes filled from Oct 4 releases | `tests/refresh.test.ts`: AP 10 / Coaches 15, movers, debuts, gaps, dropouts |
| No stale copy on production pages | forbidden-strings test | `tests/rendered-html.test.mjs` audit test across 6 routes |
| Verified additions render | GameDay badge, storyline, byes names, neutral label | rendered assertions on `/`, game page, `/rankings` |
| Post-deploy multi-surface freshness | `deploy-site.yml` check across home, /rankings, game page | workflow step "Check production Week 6 snapshot across surfaces" |

## October 10 pregame refresh

| Requirement | Implementation | Evidence |
|---|---|---|
| No Friday finals left upcoming | reviewed pregame snapshot + deterministic apply script | refresh tests: five finals, scores, stable Eastern ids, team links |
| Official kickoff changes appear across surfaces | schedule and broadcast snapshot overrides | Rice–ECU 17:00Z; Kansas–Utah 00:00Z next UTC day; rendered game tests |
| Do not imply full data freshness | distinct results/schedule timestamps, retained poll/stat/research cutoffs | source-date tests and visible partial injury-review banner |
| Complete week coverage | all 58 provider ids reviewed, 138 records reconcile | normalized evidence + apply assertions + existing live coverage build check |

## October 10 accuracy containment

| Requirement | Implementation | Evidence |
|---|---|---|
| Dated, limited official designations | `data/injury-research/official-availability.json`, `lib/injury-report.ts`, injury page | 87 exact source rows; report IDs, stages, publication/retrieval dates; `tests/injury-accuracy.test.ts` |
| Identity and availability separation | Four corrected roster identities; explicit Available/Exempt/GTD and editorial long-term label | source URLs plus runtime and rendered regressions |
| Stale ESPN containment | `lib/injury-freshness.mjs`, build filter and `lib/espn-injuries.ts`, API fallback | old/undated/future/invalid rows, last-known-good merge and empty feed tests |
| Canonical supplemental scoreboard | `reconcileNcaafEvents`, server adapter and honest widget labels | incorrect Kansas/Hawai'i dates, AOT, blank score, false 0–0 final, protected final and ambiguous identity tests |
| Historical category honesty | dated fantasy labels and source context; unchanged baseline dates | preserved fantasy/poll/metric cutoffs and rendered player context |
| Dual kickoff meaning | NDSU–UNLV timing note plus separate announced kickoff field | retained 23:00 slot, explicit 23:10 kickoff regression |

## October 11 Week 7 release

| Requirement | Implementation | Evidence |
|---|---|---|
| Reviewed Week 7 release, Week 6 history retained | `scripts/apply-week7-release.mjs`, `data/cfb-2026/refresh/evidence/2026-10-11-week7-release.json`, `board_weeks` | apply assertions (59 games, per-day counts, unique pairs, 138-team identities); `tests/week7.test.ts`; live ESPN coverage build check for Oct 12–18 |
| Official TBD kickoffs without placeholders | nullable `kickoff_utc`/`time_et`, date-only game date, "Kickoff TBA" labels, Saturday-board TBA group, team-feed timing | build-time guard; `tests/week7.test.ts`; rendered `/?week=7` |
| Server-clock week selection | `lib/week-cutover.ts`, `app/page.tsx`, `app/[...slug]/page.tsx`, `components/broadcast/week-switch.tsx` | 12:59:59.999Z → 6, 13:00:00.000Z/.001Z → 7; `no-store` header and rendered default-week tests |
| Week navigation | `WeekSwitch` links with `aria-current`, scoreboard rail and source labels per board week | rendered `/scores?week=6|7`, keyboard focus and 390px browser check |
| Honest records and byes | `team_records_review`, retained October 10 overall records, "Ranked, not on this FBS board" | `tests/week7.test.ts`, refresh/rendered regressions |

## October 11 Saturday finals

| Requirement | Implementation | Evidence |
|---|---|---|
| Every Week 6 game verified, none promoted by time | `scripts/apply-oct10-saturday-finals.mjs`, `data/cfb-2026/refresh/evidence/2026-10-11-saturday-finals.json` | ESPN summary + NCAA.com score/winner per game; line-score sums; `tests/refresh.test.ts` (58/58 finals) |
| Records reconcile, none stale or withheld | derived Oct 10 + result = ESPN summary = ESPN standings = existing site records | builder fails on any disagreement; `tests/week7.test.ts` |
| Archive marquee and GameDay badge stay correct | `broadcastEventForGame` reads played games; marquee shows FINAL score | rendered `/?week=6` assertions |

## October 11 school-source and Week 7 recheck

| Requirement | Implementation | Evidence |
|---|---|---|
| Official school source for every October 10 final | `scripts/apply-oct11-school-recheck.mjs`, `meta.school_sources`, `data/cfb-2026/refresh/official-school-hosts.json` (per-school official host), `data/cfb-2026/refresh/evidence/2026-10-11-school-sources-week7-recheck.json` | apply assertions (school score and winner, ESPN agreement, line-score sums, records unchanged, evidence hash); `tests/refresh.test.ts` school-source regression |
| Week 7 TBD recheck with primary sources | `week7_recheck` evidence, row `timing_note`/`tv_note`/`rechecked_at` | `tests/week7.test.ts` TBD, adopted-kickoff and network tests; rendered `/?week=7` TBA group |

## October 11 Week 7 afternoon recheck

| Requirement | Implementation | Evidence |
|---|---|---|
| No TBA filled without a school source and a valid ESPN time | `scripts/apply-week7-kickoff-updates.mjs`, `data/cfb-2026/refresh/evidence/2026-10-11-week7-kickoffs.json` | school time in its own zone = ESPN instant with `timeValid: true`; official-host check; `tests/week7.test.ts` |
| Every Week 7 game shows one published kickoff and network | all 59 rows `confirmed` with a single `tv` | apply assertions; rendered `/?week=7` board assertions |

## October 20 Week 8 release

| Requirement | Implementation | Verification |
|---|---|---|
| Week 7 finals and archived board | refresh/verified-refresh.json, scripts/apply-week8-release.mjs | All 59 ESPN finals/quarter sums equal NCAA; 3 excluded FCS finals also match; stable game IDs |
| Complete Week 8 board and marquee | 56 rows, school source evidence, Houston–Utah marquee, Utah GameDay badge | Daily counts 3/1/3/5/44; 56 school-supported kickoffs, 55 networks; one explicit pending network |
| Polls, movement, records and leaders | October 18 polls, October 11 AP archive, 138 records, October 17 NCAA totals | Prior records plus Week 7 results equal ESPN standings; composite mean/AP tie-break regression |
| Current editorial and partial availability | Week 7 highlight; Week 8 panel/resume; Iamaleava amendment; Heisman/upset pending | tests/week8.test.ts, rendered-page tests; historical availability dates retained |
| Historical consistency | Week 6 metadata and played-game data preserved; Week 7 final archive | Existing archive/source/score regressions and explicit week 6/7/8 render checks |

Detailed accepted claims, amendments, withheld items and owner handoff: docs/WEEK8_RELEASE_VERIFICATION.md.

## October 20 Travelpayouts and TV follow-up

| Requirement | Implementation | Verification |
|---|---|---|
| Installed Drive loader can obtain its project configuration | Exact `https://tpembars.com` origin added to Worker `connect-src`; no feature or project changes | Rendered-response CSP regression; public configuration identifies cfbapex.com; post-deploy browser console check |
| Resolve the last Week 8 TV assignment from a school source | `scripts/apply-oct20-tv-followup.mjs`, `refresh/evidence/2026-10-20-tv-followup.json`; ESPN+ on game 401866447 | Host school announcement and fresh ESPN valid time/network; all 56 networks published; rendered homepage and game-page checks |
| Keep the scope limited to one network and one connection permission | Prior release evidence retained; other source timestamps and data preserved | Offline dry-run/replay/idempotence and untouched-data assertions; full `npm run verify` |

## October 20 Week 8 research completion

| Requirement | Implementation | Verification |
|---|---|---|
| Resolve all 13 supplied availability items without guessing returns | Dated current ledger/watch and separate quarterback context; historical official table retained | Evidence `refresh/evidence/2026-10-20-week8-research.json`; unknown/practice-null/identity and rendered separation checks |
| Current sourced Heisman watch | Seven selected candidates, Week 7 box scores, October 20 named-book reports, confidence cap | Source links, signed American-price ordering and invalid-format regressions |
| Eligible sourced upset cases | Three underdogs with literal six-plus-point provider lines, reasons and counterweights | Snapshot hash/time evidence, team/week/line eligibility checks; USC–Wisconsin excluded |
| Default Clean Mode and deliberate disclosure | Existing mode state and dialog shared by both research pages | Rendered prices-hidden assertions and production browser disclosure verification |

Detailed source decisions, exact paths and ownership: `docs/WEEK8_RESEARCH_COMPLETION.md`.

## October 20 official follow-up and Command Center integration

| Requirement | Implementation | Verification |
|---|---|---|
| Publish newly verified official designations | Singleton Questionable for October 22; separately dated official rows and immutable source evidence | Source/game/identity/timestamp regression; invalid ingestion rejection |
| One approved weekly release for native and Lovable Command Centers | Versioned odds-free `/api/gameday`, native `/gameday`, dynamic reviewed archives and separate source dates | Revision/data/identity/cutover tests; API methods/CORS/errors; rendered archive checks and both live browsers |
| Safely follow pending official reports | Bounded Week 8 follow-up runbook and shared atomic owner lock | Competing/wrong-owner lock regression; exact-head PR checks and production comparison |

Scope, source portals, integration contract and future ownership: `docs/WEEK8_OFFICIAL_FOLLOWUP.md`.

Review safeguards: `lib/official-availability-validation.mjs` gates direct builds and ingestion with canonical game/week/source checks; `tests/gameday.test.ts` exercises wrong-team/week/matchup/URL rejection and an actual malformed-input build. Owner-verified lock recovery is tested for exact identity/token matching and preservation of the recovered audit record.

## October 22 official amendments

| Requirement | Implementation | Verification |
|---|---|---|
| Publish six matching official statuses without clearance inference | Current official rows/watch notes plus immutable October 22 source observations; previous Singleton report retained | Source/game/status/timestamp regressions and current/archive rendered labels |
| Preserve date-only source precision | Explicit `publication_precision: date`, real calendar date validation and unknown-clock wording | Valid date-only ingestion; missing/invalid precision, impossible/future dates and undated retrieval rejection |
| Update both published experiences without routine Lovable builds | Existing shared schema version 1 string fields and additive precision metadata | Published companion contract inspected; live API/current/archive comparison required after deployment |

2026-10-24 UTC / October 23 Pacific results refresh: Publish seven completed October 20–22 Week 8 games only after fresh ESPN/NCAA final, identity and score agreement. Preserve kickoff instants, original game IDs, quarters and overtime. Reconcile every one of 138 overall/conference records against fresh ESPN standings and the prior snapshot plus those finals. Friday in-progress games are held as non-final. Schedule, polls, leaders, injury and editorial cutoffs remain independently dated. Evidence: data/cfb-2026/refresh/evidence/2026-10-23-week8-results.json. Release through the existing serialized main workflow; no production database changes.

2026-10-24 GameDay follow-through: refresh the shared reviewed snapshot from main 156c893 with five ESPN/official-school Friday finals (Duke 19–Virginia 16, UConn 35–UMass 16, Army 38–Tulsa 35, Wyoming 28–Air Force 14, Stanford 31–NC State 28). All 138 overall/conference records reconcile; 12 of 56 Week 8 games are final and 44 remain non-final at the actual source checks. Retain NCAA pregame/null discrepancies, original IDs/kickoffs/quarters, old archive results and unrelated module dates. Native /gameday and the existing Lovable homepage read /api/gameday. Expose the reviewed season and separate previous-results verification date; render elapsed scheduled kickoffs as unconfirmed. PR52 remains untouched; zero/null/mixed statistics-week labels are covered without inferring stats week from the watch week. Dependency versions and lockfiles remain unchanged. Current audit still blocks release; companion Week 0/previous-results label code changes require a separate supported source sync/publication. See GAMEDAY_REFRESH_2026-10-24.md.

Finalization update 2026-10-24T22:06:03.165Z: direct user approval cleared the five scoped dependency/lockfile updates (Next 16.4.3, sharp 0.35.5, nanoid 3.3.18, source-map-js 1.2.2, baseline-browser-mapping 2.11.0). npm install/ci succeeded and production audit reports zero vulnerabilities. Fresh ESPN/NCAA observations reconcile 24 Week 8 finals, 32 without an accepted final, 397 season games played, and all 138 overall/conference records. Results checked 2026-10-24T22:00:46.668Z; records 2026-10-24T22:00:46.603Z. NCAA now confirms Friday finals as well. Earlier audit/source/browser status below is historical; current full checks and live acceptance remain required. No source dates were advanced for unrelated modules. Lovable compatibility turn umsg_01m5qz475ee268q8whpa1a65wq is in progress; no companion publication yet.

DRAFT HOLD: final native checks completed 2026-10-24T22:16:09.6851261Z: npm run verify, cf:types and deploy:dry-run all exit 0. 112 unit, 19 rendered, 2 accessibility, 2 SEO and 2 link tests passed with zero failures/skips. The 17-image visual artifact check only validates existing captures/dimensions; it does not establish fresh browser acceptance. Candidate production dependency audit: zero findings. Source gate 2026-10-24T22:17:35.991Z: FAIL because new completed event 401858495 (Oregon Ducks at Illinois Fighting Illini) appeared after the 24-final cutoff; genuinely refresh/reconcile before release. Native browser acceptance remains incomplete due to kernel-assets startup failure; hosted browser could not run because credits are exhausted. Companion protected startup auth-file diff and absent standalone build/typecheck exits remain separate blockers. No new merge/deployment/rollback.

October 25 continuation: current main remains 156c893; PR53 stays on its existing branch. Fresh results 2026-10-25T09:30:41.132Z and all 138 records 2026-10-25T09:24:06.178Z: all 56 Week 8 games are final, 429 season games played, no reviewed Week 8 games remain scheduled. NCAA retains in-progress partial values for Utah/Houston and NDSU/New Mexico; fresh official school final reports plus ESPN corroborate 21–13 and 21–16 respectively. Preserve NCAA discrepancies and the uncorroborated ESPN NDSU/New Mexico listed kickoff change (retain original school-verified 02:00Z). No blanket timestamp changes. Browser tool is recovered; final-candidate acceptance and fresh security/full checks will run. Five dependency approvals remain fulfilled. PR52 unchanged; Week 0/null-copy overlap is covered by PR53.


October 25 Week 9 pivot: complete source-derived Week 8 archive and separate upcoming Week 9 cutover. Full NCAA/daily ESPN inventories match 56/56 in each week; all 138 records reread; October 25 published AP/Coaches editions retain date precision and prior editions. Eight kickoff fields and 15 TV fields remain held, not invented. Native/API/Lovable share one feed and content revision; preserve explicit archives, valid Week 0, source dates, correction history and last-good refresh behavior. Prior status entries above are historical. Current contract and acceptance gates: WEEK9_GAMEDAY_RELEASE.md. DukeFantasy, authentication and unrelated dependency versions unchanged.


## PR53 review follow-through — October 26, 2026

PR53 review regressions in `tests/week9.test.ts` cover unsupported refresh statuses, integer final scores, retained provisional scores, delayed provider mapping, duplicate logical finals/fixtures, provider-ID replacement, case-insensitive HTML script parsing and literal TV labels. Existing Week 0/statistics-week regressions and Week 9/default plus Week 8/archive coverage remain required.


## October 28 native weekly refresh

Owner-approved native-only release from main 50afe3d5. Reconcile 56 Week 8 finals, two October 27 Week 9 finals, 54 upcoming games and 138 whole-team records. Four displayed national leader categories are independently updated through October 27. Keep all other module dates; explicitly label historical coverage and withhold unsupported current NIL and playoff output. Null recruiting stars are unknown, not unrated. Preserve companion applications, unrelated PR54 and existing gates. Exact source/field mapping, indexed-source limitation, cutoff, deployment target and rollback: [WEEKLY_REFRESH_2026-10-28.md](WEEKLY_REFRESH_2026-10-28.md). Candidate, synthetic-merge, merged-main, deployment and live verdicts must remain separate.

Full-season final accuracy amendment: all 568 completed FBS-involving games reconciled, including 122 FCS opponents. Restore 17 omitted September finals, consolidate two duplicates with stable URL aliases, and correct Eastern dates without renaming original IDs. All 138 official records are independently corroborated and also reproduced by the complete inventory. See the linked release evidence for retrieval times, source fields and browser-runtime limitations.

Browser follow-through: the planner footer now uses the actual `/stadiums/<slug>` route only where a venue guide exists; neutral venue guides remain unavailable. Result provenance uses each game’s Eastern playing date as its through-games date and displays the later verification time separately. Recovered September results cannot inherit the old September 5 fallback date.

The current four Power Four conferences contain 67 programs. The rebuilt Pac-12 is outside that group; public cards/filters say Other FBS rather than the obsolete Group of Five count. The legacy internal G5 enum is retained for compatibility and is not a CFP qualification rule.

PR55 review follow-through: reject duplicate published provider rows before Map conversion and assert the full NCAA array count plus unique contest identities. Regressions cover an appended duplicate and a replaced provider ID. Align the No Names interface/header with unknown rather than asserting an unrated/qualifying status. The planner-footer finding is addressed by the supported-route and neutral-unavailable changes.

Final ratings inspection: replace the directory’s unlabeled derived/fallback strength values with published AP rank. Withhold the unverified derived SOS index, preserve the historical inputs and exact AP/Coaches composite formula, date conference SP+/reported-odds cards to September 27, and exclude completed games from upcoming-TV lists. No new rating or probability is invented.

Production concurrency guard: immediately before deployment, read Wrangler’s actual deployment history and require the reviewed prior version 980dc3cc-1034-4da5-a7a1-73a3d0c9ad84 at 100% traffic. Refuse a newer or split deployment. After publication, parse Wrangler’s returned version ID and require that exact version at 100% traffic from provider evidence. Tests cover oldest-first history, newer work, split traffic and missing/invalid evidence. A future release must deliberately review and advance the expected prior version; automatic reruns cannot overwrite newer production work.

## November 3 transfer portal content depth

| Requirement | Implementation | Verification |
|---|---|---|
| Explain CFB transfers and the transfer portal on the existing board | `components/transfer-portal-guide.tsx`, rendered only on the root `/transfer-portal` board | Typecheck, lint, rendered route inspection, and site build |
| Publish current dataset window dates without inventing a future cycle | Existing January 2–16, 2026 winter window, championship-window limitation, September 5 season context, and September 7 compilation date | Copy checked against `data/cfb-2026/portal/transfers-2026.json` metadata |
| Keep program ledgers and transfer records unchanged | Guide inserted only in the unscoped board branch; no event, team, or provider data edits | Diff scope and existing transfer/domain tests |

| Requirement | Implementation | Verification |
|---|---|---|
| Reconcile Week 9 completion, Week 10 finals and the Week 11 slate from official sources | `scripts/build-weekly-refresh-2026-11-08.mjs` → evidence JSONs → `verified-refresh.json` → generated bundle | `npm run gameday:source-gate` (`check-nov08-sources.mjs`), `npm test`, integration/a11y/SEO/links suites |
| Keep finals final, live games live, unknowns unknown | Five school corroborations for NCAA in-progress rows; 13 official TBD kickoffs; 14 unpublished networks; no inferred results | Gate asserts per-row states, TBD holds and school receipts |
| Verify whole-team records against official pages | NCAA standings page row-for-row plus nine conference pages | Gate asserts all 138 rows; full-season audit reproduces records from 685 finals |
| Publish honest board freshness | Board weeks 6–11 with separate schedule/results/records stamps; Week 11 carries no results date | Homepage renders WEEK 10 (pre-cutover) / WEEK 11 (post-cutover) from the server clock; smoke covers weeks 9–11 |

| Requirement | Implementation | Verification |
|---|---|---|
| Publish Week 11 finals and the Week 12 slate from official sources | `scripts/build-weekly-refresh-2026-11-15.mjs` → evidence JSONs → `verified-refresh.json` → generated bundle | `npm run gameday:source-gate` (`check-nov15-sources.mjs`), `npm test` (`tests/week12.test.ts`), integration/a11y/SEO/links suites |
| Never promote a game because its kickoff passed | Builder requires ESPN completed/post, period-score sums and NCAA F with the same score for all 67 | Gate re-asserts each final against both live boards |
| Game ids never change | Finals take their id from the published scheduled row; the Sunday Ole Miss at Oklahoma final keeps its Saturday id | Before the merge, the gate requires every Week 11 final's scheduled row on `origin/main` and the same id; after it, every published final must be unchanged against `origin/main`; `tests/week12.test.ts` |
| Each poll keeps its own release date | Coaches November 15; AP and composite November 8 while no newer AP edition is published | Gate fails on a newer AP edition; tests assert both dates and the archived Coaches edition |
| A source disagreement never becomes a guess | Three kickoff disagreements settled by host-school schedules; four lagging NCAA standings rows recorded with separate corroboration | Gate re-asserts the literal school text, the settlements and the lagging rows |
| Publish honest board freshness | Board weeks 6–12; Week 12 carries no results date; conference tables carry their reconciliation date | Rendered tests pin `?week=11` and `?week=12`; smoke covers weeks 10–12 |

## November 22 Javonnie Gibson page scope

| Requirement | Implementation | Verification |
|---|---|---|
| Recognize the official JV Gibson name on the existing canonical player URL | Page-specific dated profile in `lib/player-records.ts`; shared metadata and player rendering read the same profile | Type check, existing site verification, and rendered `/players/javonnie-gibson` inspection |
| Keep a roster observation distinct from historical transfer and current availability | Official 2026 Cincinnati roster, checked November 22; January 16 event retained with historical label; no current statistics or participation assertion | Compare official roster facts and rendered history/source/date |
| Preserve approval and baseline boundaries | `docs/seo/superdesk-javonnie-2026-11-22.json`; no GameDay or deployment configuration changes | Git diff, unchanged generated dataset, and required CI |

### November 22 production follow-up

| Requirement | Implementation | Verification |
|---|---|---|
| Match the reviewed player's social preview to document metadata | Page-specific Open Graph/Twitter fields, original parent images and self-canonical URL | Built HTML metadata parity; hosted checks; actual live-page recheck |
| Preserve guarded deployment from the observed production version | Pin `13f3393b-41af-4896-95fa-d7aab17d2c86` from run 45040762387; no guard bypass | Existing production-target tests and pre/post-deployment provider receipts |

| Requirement | Implementation | Verification |
|---|---|---|
| Publish Week 12 finals and the Week 13 slate from official sources | `scripts/build-weekly-refresh-2026-11-22.mjs` → evidence JSONs → `verified-refresh.json` → generated bundle | `npm run gameday:source-gate` (`check-nov22-sources.mjs`), `npm test` (`tests/week13.test.ts`), integration/a11y/SEO/links suites |
| Never promote a game because its kickoff passed | Builder requires ESPN completed/post, period-score sums and NCAA F with the same score for all 66 board finals and the four FCS finals | Gate re-asserts each final against both live boards |
| Game ids never change | Finals take their id from the published scheduled row; Oklahoma State at Arizona State keeps its id and published kickoff after starting 15 minutes later | Gate requires every published final unchanged against `origin/main`; `tests/week13.test.ts` |
| Each poll keeps its own release date | AP, Coaches and composite November 22; the November 8, 15 and 16 editions archived under their own dates | Gate compares both tables with the live provider and NCAA/USA Today tables; tests assert the dates and the archive |
| A Week 13 kickoff needs two boards or the host school | All 69 kickoffs equal on ESPN and the NCAA scoreboard; no host-school settlement or hold | Gate re-asserts each kickoff against both live listings and fails on any difference |
| Publish honest board freshness | Board weeks 6-13. The initial Week 13 preview preceded the partial results review for the two Friday finals. | Rendered tests pin `?week=12` and `?week=13`. Smoke verifies the public metadata for weeks 11-13. |
| Week 14 title games and November 29 AP ballot | Ten reviewed fixtures and both FOX controls. AP, coaches and committee carry their own dates. | Week 14 source gate, rendered rankings, archived-results and schedule tests |

## December 3, 2026, Week 14 release

| Requirement | Implementation | Evidence |
|---|---|---|
| Correct designated sides and preserve the indexed Big Ten game link | Reviewed Week 14 fixture and public ID by provider event | Live source gate, Week 14 board and canonical route tests |
| Publish the November 29 AFCA Coaches ballot | Dated AFCA source feeds Rankings and Week 14 GameDay | Ballot, archive and rendered GameDay tests |
| Move the Big Ten game to its corrected URL and redirect the earlier one | Public ID from the reviewed designation; retired ID answered by the Worker with a 301 | Week 14 board, retired-ID and rendered 301 tests |

## December 6, 2026, CFP Selection Day

The acceptance criteria for the CFP tab are the committee's 25 ranked teams, records and berth markers through December 5. The bracket shows the 12 seeds, first-round hosts, quarterfinal opponents and semifinal paths. The rankings tests check the dated source and berth markers. The rendered Worker test checks all four bracket paths. Bowl dates on the bracket come from the [December 6 release](https://collegefootballplayoff.com/news/2026/12/6/rankings). Before merge, all 25 candidate rows matched the numbered table. Production acceptance requires signed-out readback of both routes against that release and the [official bracket](https://x.com/CFBPlayoff/status/2129630574021399025/photo/1), plus the serving Worker ID in the existing #4 Station receipt.

## Week 15 schedule and poll

GameDay, Scores, Watch, and the homepage use the same reviewed Army-Navy fixture. The Week 14 archive retains all ten verified finals. The source gate checks all 25 rows and the receiving-votes list in the [Dec. 6 AFCA ballot](https://www.afca.com/georgia-rolls-into-cfp-at-no-1/). See the [source gate](../scripts/check-week15-army-navy.mjs), [receipt](../data/cfb-2026/refresh/evidence/2026-12-09-week15-army-navy.json), and [GameDay tests](../tests/gameday.test.ts).

## 2026-12-12 · Heisman finalists and Saturday broadcasts

The Heisman page pairs the four unranked finalists with the Trust’s December 7 stats, the December 10 placements and separately sourced December 11 awards. The dated Watch links lead to three national broadcasts. Rendered tests cover each guide’s canonical URL, image candidates, event time and venue, and check that FCS games stay off the FBS board.

- 2026-12-13. The verified Week 15 result drives the Army–Navy matchup, ticker, scoreboard and GameDay. The October Heisman archive and Week 14 results are retained. CFP links resolve to the existing campus guides.

- 2026-12-13. The sitemap includes populated transfer ledgers and leaves empty teams out. See app/sitemap.ts and tests/seo.test.mjs.


## 2026-12-14 release and reader quality

| Requirement | Implementation | Verification |
|---|---|---|
| Reject newer/manual/split/concurrent production | `tools/release/policy.mjs`, `promotion-guard.mjs`, `github.mjs`, `cloudflare.mjs` | Deterministic provider, exact attempt, CAS, delayed request and expiry tests |
| Reviewed artifact with independent credential boundary | `production-publisher.yml`, `pack.mjs`, `bundle.mjs`, `unzip.py` | Inventory/digest/archive tests; real credential-free dry runs; immutable caller reference |
| Durable signed release evidence and conservative recovery | Git `release-state/*`, `validate-transitions.mjs` | Numeric signer/repository/attempt checks, intent-parent linkage, typed recovery fixtures |
| Exact public source and data acceptance | `/api/release`, `smoke.mjs`, `freshness.mjs` | Uncached identity and rendered/API comparisons; strict evidence expiry at promotion |
| Conference order/ties and honest source dates | `standings.ts`, `source-display.ts`, `SourceMeta.tsx` | Reader utility tests and rendered conference/source-date checks |
| Honest statistics freshness and correction reporting | `current-metrics.tsx`, `correction-composer.tsx` | Actual 775-game fixture produces 80 later finals; draft encoding/error tests; no delivery claim |
| Mobile and keyboard usability | `broadcast.css`, bounded conference regions, accessible draft focus | Rendered semantics and post-release cold browser checks |

## 2026-12-14 broadcast archive selection

| Requirement | Implementation | Verification |
|---|---|---|
| Honor retained Watch editions independently of GameDay weeks | `app/[...slug]/page.tsx` validates the Watch query against `tvWeeks()`; `HubApp.tsx` passes the explicit selection to Watch | `tests/rendered-html.test.mjs`: weeks 0, 1, 5, 6, 14 and 15; invalid/unavailable values; repeated query selects its first value; exactly one selected week |
| Final-game archive links reach the matching broadcast | `HubApp.tsx` derives the edition from `broadcastFor()` using the Eastern game date and team identities; missing archives are labeled unavailable | Rendered Hawaii–Stanford final links to Week 0 and its destination contains the exact matchup; Army–Navy retains its Week 15 archive |

| Week 15 AP edition | Dated ballot in polls/2026-12-06-ap.json, week14-ap.ts selectors and build revision | week15-ap.test.mjs, gameday.test.ts, rendered-html.test.mjs and gameday:source-gate verify 25 ranks, 11 other teams, provenance and archive separation. |

## 2026-12-14 Wave 3B4 Master AEO, CITABLE DOM & Native Worker AX

| Requirement | Implementation | Verification |
|---|---|---|
| CITABLE `<main><article>` landmarks, 12-team CFP format table, and synchronized JSON-LD under strict layout freeze | `lib/aeo-content.ts`, `components/AeoReferenceGuide.tsx`, `components/HubApp.tsx`, `components/broadcast/homepage.tsx`, `app/layout.tsx`, `app/page.tsx`, `app/[...slug]/page.tsx`, `app/broadcast.css` | `scripts/compile_md_mirrors.py`, `scripts/aeo_build_linter.py --mode master`, `tests/aeo-integration.test.mjs`, `tests/rendered-html.test.mjs` |
| Native `cfb-apex` Worker AX serving `/llms.txt`, `/*.md`, `/aeo/*.md`, `Accept: text/markdown`, `Link` alternates on mirrored routes, and query-stripped AI telemetry | `worker/aeo.ts`, `worker/index.ts`, `wrangler.jsonc`, `wrangler.deploy.jsonc` (`AEO_MD_KV` + `AEO_DB`) | `tests/aeo-worker.test.ts`, `tests/aeo-integration.test.mjs`, `npm run cf:types`, `npm run deploy:dry-run` |
| Safe non-PII WebMCP instrumentation on public directory lookup forms only (zero `toolautosubmit`, zero PII forms) | `components/site-search-page.tsx`, `components/stadium-pages.tsx`, `types/webmcp.d.ts` | `scripts/aeo_build_linter.py --mode master`, `tests/aeo-integration.test.mjs` |
| Automated AEO CI gate producing `kv_upload.json` for central KV bulk upload | `.github/workflows/aeo-gate.yml`, `aeo.config.json`, `apps/site/scripts/render-aeo-html.mjs`, vendored `scripts/*.py` | GitHub Actions `Oak & Main AEO Gate` uploading `aeo-kv-upload` artifact (`llms.txt < 4096` bytes, zero UTM params) |

## 2026-12-16 — Markdown index routing

The Worker serves the Markdown index with text/markdown and noindex. The compiled Worker regression checks the fallback, KV priority, and the absence of a competing public asset.

### 2026-12-16 · Postseason
The calendar, playoff paths, site and team entry points, first-round reports, event markup and archive behavior are exercised in tests/rendered-html.test.mjs. tests/postseason.test.ts checks the reviewed 44-game slate, paths, cutoff order and 24-team reference. tests/domain.test.ts checks the locked field and forced winners. See docs/MODEL_CARD_PLAYOFF.md for private evaluation.

## 2026-12-18 · IMP-07 search follow-up

| Requirement | Implementation | Verification |
|---|---|---|
| Search snippets reflect published coaching and stadium data | `lib/search-metadata.ts`, `lib/stadium-entry.ts` | `tests/domain.test.ts` checks coach salary claims and title uniqueness and lengths. `tests/rendered-html.test.mjs` checks the stadium snippet and first-column entry block. |
| The sitemap lists the canonical reviewed player profile | `app/sitemap.ts`, `lib/player-records.ts` | `tests/rendered-html.test.mjs` checks `/players/javonnie-gibson` in the rendered sitemap. |
| Site identity markup represents the publisher and website | `lib/aeo-content.ts` | `tests/rendered-html.test.mjs` checks the publisher reference and the graph's types on home, predictor and game pages. |

## 2026-12-19 · IMP-11 first-round venue-entry data

| Requirement | Implementation | Verification |
|---|---|---|
| Keep each official entry fact beside its source address and read date | Nullable `Stadium.entry` data in `data/cfb-2026/stadiums/gameday-guides-2026.json`, preserved by `scripts/build-dataset.mjs` and mapped in `lib/cfb-dataset.ts` | `npm run typecheck`; `node --test --experimental-strip-types tests/domain.test.ts tests/postseason.test.ts`; rendered BYU assertions in `tests/rendered-html.test.mjs` |
| Fill first-round host fields only when official pages state them | BYU, Tennessee, Texas, and Miami/Hard Rock Stadium entry records read on 2026-12-19; Hard Rock capacity remains empty; official street addresses are recorded with their sources | Rendered stadium-entry test checks no unsupported clear-bag size for BYU and the official BYU clutch, capacity, gate, prohibited-items, policy, and parking links |
| Show new entry facts without inventing missing values | `lib/stadium-entry.ts` and `components/stadium-pages.tsx` render small bag, official capacity, and official parking labels only when populated | `docs/approval/IMP-07-words.md` row for the new labels; rendered HTML regression |

## 2026-12-19 · IMP-11 quarterfinal and semifinal venue-entry data

| Requirement | Implementation | Verification |
|---|---|---|
| Add neutral venues through the existing stadium data and template | Null-team rows with explicit slugs for State Farm, AT&T, Mercedes-Benz, and Caesars Superdome in `data/cfb-2026/stadiums/gameday-guides-2026.json` | `npm run typecheck`; neutral-slug assertions in `tests/domain.test.ts`; rendered pages in `tests/rendered-html.test.mjs` |
| Link each playoff game to its venue page and list hosted games with dates on venue pages | `venueGuides` map in `lib/watch-postseason.ts`; generic hosted-games section in `components/stadium-pages.tsx` | Rendered HTML regression checks venue links on /watch and game names with dates on each venue page |
| Fill quarterfinal and semifinal venue fields only when official pages state them | Entry records read on 2026-12-19 for the four neutral venues, the Rose Bowl (ucla), and Hard Rock Stadium's Orange Bowl review; empty fields for unpublished capacity and gate facts | Rendered assertions cover present and absent fields per venue |

## 2026-12-19 · IMP-11 championship venue-entry data

| Requirement | Implementation | Verification |
|---|---|---|
| Fill championship venue fields from official pages only | Allegiant Stadium neutral row read on 2026-12-19: bag policy, both bag sizes, prohibited items, championship-specific door time (3 hours before kickoff), capacity 65,000, parking page, and address | Rendered assertions in `tests/rendered-html.test.mjs` cover the championship and Las Vegas Bowl listings, capacity, clutch size, gate line, and watch links |

## 2026-12-19 · IMP-11 bowl venue-entry data

| Requirement | Implementation | Verification |
|---|---|---|
| Fill every 2026–27 bowl venue's fields from official pages only | 18 school-home rows updated and 11 neutral venue rows added (Nissan, Reliant, EverBank, Bank of America, Camping World, Independence, Cramton, Ford Center, Yankee, Fenway, Juan Ramón Loubriel), each field carrying its source URL and 2026-12-19 read date | Rendered assertions in `tests/rendered-html.test.mjs` for venue-hosted game listings, capacities, bag sizes, gate lines, completed-game results, and deliberately empty fields; domain test requires every neutral slug |
| Link each bowl game to its venue page and list hosted games with dates | `venueGuides` in `lib/watch-postseason.ts` maps all 33 non-playoff bowl ids and the completed December bowls to venue slugs; `/watch` rows link to `/stadiums/[slug]#cfp-host-entry` and venue pages list every hosted game with date, time, network, or final result | Rendered assertions iterate all bowl id → venue slug pairs and check `href="/watch#...` backlinks |
| Use the bowl's own page where it states an event-specific policy | Boca Raton Bowl (bocaratonbowl.com game-day guide), Frisco Bowl (thefriscobowl.com stadium-policies), Independence Bowl (independencebowl.org stadium-rules), Sun Bowl (sunbowl.org stadium-policies), Salute to Veterans Bowl (salutetoveteransbowl.com stadium-info) | Per-field `source_url` values in the data rows name the exact page used |

## 2026-12-19 · CFP kickoff handoff

| Requirement | Implementation | Verification |
|---|---|---|
| Feature the Saturday first-round kickoff in reviewed order and link official fixture IDs | `lib/watch-postseason.ts`, `components/postseason.tsx` | `tests/postseason.test.ts` covers pending, confirmed and final states, Pacific date rollover and mismatched game centers. `tests/rendered-html.test.mjs` verifies official fixture links on Watch and Scores. |
| Accept an independently corroborated start from an exact official participating school's game center if the organizer's state is stale | `lib/watch-postseason.ts` records the approved fixture-specific source and dated kickoff review | `tests/postseason.test.ts` accepts Tennessee game center 30512, Texas game center 24055 and visiting Texas Tech game center 22124 for their respective fixtures, advances the lead, and rejects cross-fixture sources. |


## 2026-12-21 · December finals and ticker

| Requirement | Implementation | Verification |
|---|---|---|
| Record the dual-verified San Juan Bowl final and lead the current ticker with the existing reviewed December bowl and CFP finals, newest first | `lib/watch-postseason.ts`, `lib/homepage-data.ts`, `components/postseason.tsx`, `components/broadcast/score-ticker.tsx` | `tests/postseason.test.ts` checks score orientation, order, sources and archive isolation; `tests/rendered-html.test.mjs` checks ticker cards and working Watch anchors. |


## 2026-12-22 · Monday bowl results

The two reviewed finals in `lib/watch-postseason.ts` feed Watch and the existing ticker. `tests/postseason.test.ts` checks their scores, orientations, chronological order, San Juan preservation and Tuesday rollover; `tests/rendered-html.test.mjs` checks visible Watch rows and ticker links.


## 2026-12-22 · Tuesday bowl results

The three reviewed finals in `lib/watch-postseason.ts` feed Watch and the existing ticker. `tests/postseason.test.ts` checks scores, orientation, order and the Wednesday rollover; `tests/rendered-html.test.mjs` checks visible Watch rows and ticker cards.


## 2026-12-22 · Postseason finals file

| Requirement | Implementation | Verification |
|---|---|---|
| Publish a reviewed final on every postseason surface by merging one data row | `lib/postseason-finals.ts` validates, `lib/published-finals.ts` loads, `components/postseason-schedule.tsx` supplies one schedule to the server HTML and hydration | `tests/postseason-finals.test.ts`, `tests/published-finals-rendered.test.mjs` |
| Stop an invalid row before merge | `tools/release/tests/postseason-finals.test.mjs` | Runs in the required `release-validation` check |
| Refresh the Markdown mirrors after a release or a published final | `.github/workflows/publish-mirrors.yml`, `scripts/md-mirrors-kv.mjs`, `apps/site/scripts/render-aeo-html.mjs` | `scripts/test-md-mirrors-kv.mjs` in the AEO gate; the run fails if any live mirror differs |


## 2026-12-23 · Poinsettia Bowl trolley service

`bowlTransit` in `components/stadium-pages.tsx` supplies the notice. `tests/rendered-html.test.mjs` checks that it shows until the bowl has a final.

## 2026-12-24 · Finished bowls on stadium guides

`StadiumDetail` in `components/stadium-pages.tsx` renders the final. `tests/rendered-html.test.mjs` checks a finished and an upcoming bowl on the Raymond James Stadium guide.

## 2026-12-25 · Holiday Bowl game-day transit

| Requirement | Implementation | Verification |
|---|---|---|
| Link to the official Holiday Bowl transit guide before kickoff | `bowlTransit` in `components/stadium-pages.tsx` | `tests/rendered-html.test.mjs` checks the link while the bowl is pending and absent for an unrelated stadium. |

## 2026-12-29 · Rose Bowl ticket options

| Requirement | Implementation | Verification |
|---|---|---|
| Identify the organizer's ticket options for the pending January 1 Rose Bowl and hide generic resident-team ticket searches during the playoff event | `RoseBowlTicketNotice` in `components/postseason.tsx`, its ticket-link rule in `app/postseason.css`, and `StadiumDetail` in `components/stadium-pages.tsx` | Rendered tests check the December 29 notice, shared ticket-link class, venue scope, retirement after a reviewed final and restoration of the existing resident-team ticket panel. The bracket article carries the same source in the existing Markdown compilation. |
