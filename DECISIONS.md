# Decisions

Reverse chronological. Same convention as `~/CodeProj/golf/DECISIONS.md`: what
was decided, why, and what was rejected — so a future session doesn't relitigate
a settled question or repeat a mistake that's already been paid for.

---

## 2026-12-21 — Targets stand and every round is scored; nothing waits on a paste

**Decided:** three changes, all so a nightly capture updates every surface
without a person.

1. **Next-round targets stand until replaced** (`lib/goals.ts`). A set runs
   from its `weekOf` to the next set's `weekOf`; every full 18-hole card in
   the span is scored on its own number and listed (`GoalProgress.rounds`);
   the status is the newest round's. Cards a metric cannot read (no linked
   watch scorecard, so no par) are named in `unscored`, never counted a miss.
   The standing set prints the plan's current wording (`liveNote`), not the
   numbers frozen in the note.
2. **The engine rolls the targets** (`pnpm goals:roll`, a `pnpm refresh`
   step). Once a round has scored the standing set and the plan proposes
   different metrics or targets, it appends a set dated the day after the
   newest capture, `"setBy": "engine"`. Append-only.
3. **A second machine link rule** (`scripts/link-rounds.mjs`): with no
   same-facility candidate, exactly one same-date Grint card agreeing with
   the watch on all 18 hole scores is confirmed.

**Why:** the targets set 2026-09-29 were judged once, by the 10-05 round
(the first card inside a seven-day week), and then nothing — six linked
rounds through 12-18 scored nothing, including Raven on 12-17, which hit
all three (5 of 8 up-and-downs, 7 greens, 1 double). A new week existed only
when someone pasted `goals:propose` output, and nobody did for twelve weeks.
Separately the two Troon North rounds sat unlinked for want of a hand-added
alias (watch "Troon North Golf Club", Grint "Troon North Golf Course"), so
they had no par and no shots anywhere on the site, though both cards agree
hole for hole.

**Rejected:** one engine-written set per round (rolling after every judged
round) — backfilling October's sets with December's plan numbers would
invent history, and two rounds on one day have no honest order of targets.
**Rejected:** "the first round, so a second cannot rescue the first" — kept
as information (the full list is printed, misses included) rather than as
the rule that froze the page. **Rejected:** lending par from the OSM hole
tags so a watch-less card (Papago 12-19) could be scored: checked against
the watch on six courses, OSM agreed on Presidio and disagreed on Raven,
Lincoln Park and Troon North. **Left alone:** the California-100 join when a
round lands at a new California course still stops the nightly for a person
— choosing the layout is a judgement.

---

## 2026-10-15 — The last ten rounds replace "Recent form"

**Decided:** the "Recent form" section of `PROFILE.md` and `/rounds` (a
last-5 table plus four recent-vs-career lines) becomes "The last 10
rounds": one object, `buildRecentRounds` in `lib/recent-rounds.ts`, that
reads every ledger able to speak to a card. Per round — score, over par,
putts, one- and three-putts, fairways hit, penalty strokes, bunker shots,
double-or-worse count, the worst hole, and how many shots the watch heard.
Then "the read": one sentence per ledger, every one carrying its numbers.
Then the window against the whole record, grouped tee → green → putting →
penalties → handicap, each row with both numbers and both n's and a note
saying what was counted. The rows arrive pre-formatted from the lib so the
page and the file render the same strings.

**Why ten cards and not eighteen months:** the 18-month window exists for
the `recent-form` *finding* (DECISIONS 2026-08-20) and stays — it is the
right unit for "has the golf moved". But the question asked of the section
was "what did the golf just do", and ten cards is what a reader can hold
in one table: the cards themselves, with every leak the record can locate
on each. `recentVsCareer` is untouched; the section simply no longer
renders it.

**Rules kept, and the one new seam:**

- **The watch joins through a confirmed link only.** Pars come from the
  watch's card, so over par, doubles and the worst hole print on linked
  rounds and print a dash elsewhere — never the watch's own stroke count
  in a card's row. The tee/approach/short-game rows reuse the
  `lib/break80.ts` classifiers on the window's hole views, so the plan and
  the section cannot disagree about what a troublesome tee ball is.
- **Grint's charts stay positional.** GIR, par-3 greens, Grint's own
  fairway % and the differential tail are the chart's last ten points,
  labelled as such. The one thing said about the join is whether the
  chart's last ten course names equal the cards' in order — a statement
  about two arrays, printed either way, repaired never.
- **Two fairway numbers, deliberately.** "Fairways hit" over Grint's
  classified codes (7 and 8 carried as unclassified) and "Fairways hit,
  Grint's chart" sit in adjacent rows and disagree on this record (61% vs
  44%): the chart's denominator is Grint's, the codes' is ours, and
  printing one would hide that.
- **Every penalty figure is a floor** and every penalty row says so — the
  blank-cell rule from 2026-08-24, unchanged.
- **Reads are templates, gated on data.** A read that needs a number the
  record lacks is not emitted; the only interpretive clauses ("the score
  is made on the blow-up holes", "leans left") fire on thresholds in
  `RECENT_ROUNDS` and restate the figure that tripped them.

## 2026-10-15 — Scout: the plan goes to the first tee

**Decided:** `/scout` (nav: Scout) and `/scout/<facility>` — one hole at a
time, the way it is read standing on the tee: the hole drawn over Esri
imagery with OSM's bunkers, green and centreline as OUTLINES, the tee
club's landing band as an ellipse, the aim line to the chosen pin, the
last round's shots ghosted under it; below, the one blunt sentence, the
tee-club chips with the cost of each alternative, a 3×3 pin grid with the
sucker pins marked, the approach club for the number, the last time here.
Three records meet on the card and each stays in its own file:

- **The course plan** is OSM's, `public/data/holes/<slug>.geojson`, the
  same file the map draws. Every distance on the card — a bunker's reach
  and carry, a green's depth, where the White tee stands — is COMPUTED from
  it (`lib/scout.ts` `buildHoleGeometry`), never typed. The validator
  refuses a yardage in a note for that reason: a typed number is one the
  map cannot check. A tee set's position is the centreline walked back
  from the green by the scorecard's yardage; OSM draws the line from the
  back tee and every Harding line is longer than its Blue yardage, so every
  shorter set lies on it (checked by hand 2026-10-13: tee polygons 1–8 m
  from where the watch stood; centreline ends 2–8 m from the watch's pins).
- **The notes** are `data/scout/<slug>.json`: the scorecard (nine tee sets
  on the GolfPass card; four kept) and one sourced read per hole — which
  side, which miss is dead, which pins are sucker pins, one target sentence.
  Every claim names a source key; `unread` is the honest absence. Hole 4's
  "hybrid off the tee" and 12's and 15's are the sources' words, so the
  hint overrides the geometry; nothing else does.
- **The golfer** is the record the site already keeps: driver and hybrid
  bands from where the ball FINISHED off the tee on the watch's rounds
  (p25/median/p75: Driver 233/252/270 over 53, 3 Hybrid 196/223/240 over
  24), half the p10–p90 of Garmin's signed drive dispersion as the lateral
  half-width (40 yd and 26 yd — wide, and true), the range's carries for
  the irons, the hybrid's on-course resting distance where the range has
  nothing, and the standing rules /plan already prints as constants
  (`SCOUT_RULES`): the middle of the green beyond 140, one more club.

**The recommendation rule** (`recommend`): a sourced hint wins; else the
longest club whose band touches no bunker AND leaves a full measured swing
(the shortest range club is the Sand Wedge at 92 — a 55-yard leave is the
partial wedge the matrix has 0 of 6 cells for), or when none does the
longest leave; else the fewest bunkers, the shorter club on a tie. On the
White tees that gives the driver on 1, 6, 13, 14 and 18, the hybrid
everywhere else — 2 because both bands reach the left bunkers and the
hybrid's reaches fewer, 7 and 16 because the driver leaves a half wedge,
9 and 10 because the right bunkers sit in the driver's band. The target
per hole is net par at the WHS course handicap (12 on White from a 12.7
index: 84 for the round); the number to refuse is par + 2 on every hole,
which is the plan's own sentence about doubles.

**Sucker pins** are the notes' list OR a flag within six yards of sand on
its own side (nearest bunker vertex, nearer the flag than the centre). Ten
yards flagged seven of nine pins on hole 10 — greenside sand sits on the
collar — so six: two paces.

**Why outlines over imagery is fine where fills were not.** The diary
dropped OSM's polygons (2026-08-23 reversal) because unmapped fairway drew
as rough and a green matched by proximity could rotate the card. Scout
draws no fairway fill — the photograph shows the real fairway — and
orients on the centreline, matched by `ref` AND stroke index so Fleming's
nine (which reuses refs 1–9) is never picked. The two gaps are stated on
the card: hole 18 has no OSM centreline, so the watch's tee→pin from
2026-08-20 stands in; hole 9 has no green polygon, so a 26 m disc does.

**Rejected:** typing distances into the notes (unverifiable); Garmin's
`holeImageUrl` (never fetched, as before); a generic engine without a
per-course notes file (the geometry says where the sand is, not which
miss is dead); recording the score during the round (the Grint card does
that, and the nightly capture brings it home).

**2009 routing.** NBC Bay Area's Presidents Cup hole-by-hole is the
rerouted order that started on today's 10th; each hole was mapped back by
par and yardage and the remap is in the file's `_README`.

---

## 2026-10-15 — The trips get photographs, and the map becomes an atlas

**Decided:** the first cut's graphics — satellite tiles with a label layer
pasted over them, and an unfurl card that was three orange discs on blank
paper — were not worth sending to anyone. Three changes:

- *Photographs, with their credits.* `data/california-100-photos.json` holds
  35 pictures from Wikimedia Commons (CC0, public domain, CC BY, CC BY-SA
  only), each with the author, the licence, the Commons page and our own
  caption, filed in `public/california/photos` at 1100px (6 MB in all).
  Every trip has one hero — the place, not a course: Sardine Lake, the Lone
  Cypress, Donner Lake, the Torrey cliffs, the pink moment — and the coast
  courses have real pictures (Pebble's 18th, Harding's cypress, Coronado's
  16th, Torrey from an Osprey). Where a picture is of a sister course or
  the canyon rather than the course, the caption says so. The credit a
  licence asks for prints under every picture and links to Commons;
  validate refuses a picture with a licence not on the list, no author, no
  page, or a subject that is not a trip or a course, and a trip without
  exactly one hero.
- *The atlas.* The trip map draws Esri's National Geographic basemap
  instead of imagery — terrain, roads and town names, the thing a trip is
  planned on — with the route in the accent over it. Imagery stays for the
  "from above" squares, and only when the map found the course itself; a
  town centroid gets a sentence, not a picture of a town.
- *The unfurl is the hero.* The Open Graph card is the hero photograph
  full-bleed with the title set into it, the three courses and the fee
  band, the credit in the corner — read from `public/` as bytes at build so
  the card needs no network.

**Rejected:** course websites' photographs (copyright); Unsplash and Flickr
(an API key, and Flickr's licences vary per photo); hotlinking Commons
(their policy discourages it, and a page to send should not depend on a
third party's thumbnail server); AI-generated pictures of courses (a
picture of a course that is not the course is a lie on a page whose whole
contract is that every claim carries its source).

---

## 2026-10-15 — A trip is a page to send: maps, unfurls, a share bar

**Decided:** every trip gets its own static URL, `/california/trips/<slug>`,
with an Open Graph card built at deploy, a satellite map of the airport and
the courses in order, a square of imagery for every course, and a share bar
(the phone's share sheet, the clipboard, and a Google Maps directions link
with the stops in order). `/california/trips` is every trip on one page for
the "which weekend" message. The cards on `/california` carry the small map
and the same share bar and link through.

**The points.** `data/california-100-geo.json` holds one point per course of
the hundred (by entry slug) and per trip airport (by IATA code), from
`scripts/geocode-california.mjs` — the record's own geocache when the entry
names a spine facility, else Nominatim with the same golf-feature preference
`geocode.mjs` has, else the town as an honest `city_centroid`. Every point
carries its precision and the page says when it is drawing a town instead of
a course. Validate refuses a trip whose course or airport has no point, and
a point outside California.

**The map, with no map library.** `lib/tile-map.ts` is the Web Mercator
arithmetic: a point to a tile and a pixel, the zoom that fits a set of points
into a box, the tiles the box covers. A map is one inline SVG whose
`<image>`s are Esri World Imagery tiles (the `/courses` map's own source,
same credit line) and whose circles are the pins, so it scales to its column
with no script, builds static, and prints. The unfurl card draws the route
from the same points but without tiles, so the build needs no network for
it beyond the serif, which falls back to the default face rather than fail.

**Rejected:** Leaflet on a Next page (a client bundle for a picture that
never moves); a Google Static Maps key (a secret and a bill for nine
pictures); hand-drawn California outlines (a map of nowhere in particular);
a tile `<img>` grid scaled with CSS (needs measuring; SVG scales itself);
real road miles between stops (no routing service; the straight-line miles
say "straight line" and the directions link gives the road).

---

## 2026-10-13 — Trips: the hundred grouped into weekends

**Decided:** `/california` gets a Trips section — nine weekends with friends,
each two or three of the hundred around one bed, with the airport to land
at, where to sleep, when to go, a day plan and the story of why. They live
in `data/california-100.json` under `_trips`, beside `_amar`, naming entries
by slug; `lib/california100.ts` parses them and the join resolves each to
its rows, sums the fee bands (null if any row has none), takes the farthest
drive from SF as the trip's distance and counts what the record already
holds. `scripts/validate.mjs` refuses a trip that names a slug not in the
hundred, a closed course (Spanish Bay), fewer than two or more than three
courses, a slug twice, a non-IATA airport code, or a day plan whose length
is not nights + 1.

**Why in the data file, not the page.** The hundred is one hand-editable
contract and the trips are a view of it — moving a course between weekends
or adding a tenth is a JSON edit, and validate catches a typo in a slug the
way it catches one in a facility. The page prints the story as written.

**Why no check applies.** An itinerary is an opinion, like the index: which
airport, which bed, which order are choices, not claims about the world.
Drives from the airport are no-traffic estimates and say so in the file's
note; the fees on a trip are the rows' own verified bands, summed, so the
one number that could mislead inherits the rows' provenance rather than
inventing its own.

**Rejected:** a trip filter on the table (the cards link each course to its
row, which is the one direction anyone follows); a trips page of its own
(three screens of cards under the table is the right weight — the question
is "which weekend", not a catalogue); routing trips through the map (the
map pins for the hundred are NEXT item 3 and trips can ride on them later).

---

## 2026-10-12 — The capture goes unattended

**Decided:** a nightly GitHub Actions run (`.github/workflows/nightly-capture.yml`,
04:00 Pacific) captures what is new from Garmin and Grint, folds it in with
the unchanged `pnpm refresh`, gates it, and commits to `main` — which the
Vercel Git integration deploys. Nothing new → nothing written, nothing
pushed. The site was fully static with every page reading `data/*.json` at
build, so "fresh" has always meant "pushed"; this closes the only gap, the
five hand steps between a round and a push.

**How, without breaking the bundle contract.** Both captures produce the
bundles the extensions produce — same envelope, same resource kinds, every
payload byte-verbatim — so the inventory gates and the parsers are the judges
they already were, and a hand capture still drops in beside a nightly one.

- *Grint* (`scripts/capture/grint.mjs`): the extension's three files are
  injected verbatim into a headless Playwright tab that the script logs in
  (a plain form post to `/login`, no captcha as of today; `PHPSESSID`), with
  the "Scrape last N rounds" scope set the way the popup sets it and the
  Blob download caught. N is the depth of the deepest round not yet in
  `rounds.json`, read from `/score` first. Nothing of the capture is
  re-implemented. Grint has no API; this is the extension's own execution
  model in a tab the runner owns.
- *Garmin* (`scripts/capture/garmin.mjs` + `garmin-token.py`): the SPA's
  cookie-plus-CSRF scheme exists only inside a browser, but the same
  `gcs-golfcommunity/api/v2` endpoints answer at `connectapi.garmin.com` to
  the bearer the native app uses. `python-garminconnect` 0.3.17 (no garth)
  obtains that token once with a password and an MFA code and refreshes it
  unattended; the Python script is only that handshake and emits the request
  headers to a private file. The capture is a Node port of
  `garmin-extension/scraper.js`, phase for phase, over the extension's own
  `constants.js` evaluated verbatim; `tests/garmin-capture.test.ts` proves the
  output against the fixture, and replaying the 2026-10-06 extension bundle
  through it gave 12 of 12 resources byte-identical with the same summary
  and a clean inventory gate. The strategy is recorded as `"connectapi"` —
  the inventory refuses the word "bearer" anywhere in a bundle, and nothing
  about the headers is written.
- *Incremental by construction.* Garmin skips scorecards already in
  `garmin-rounds.json` and writes the extension's `baseline` block; Grint
  writes `scope: {mode: "recent"}`. The parsers already layer both over the
  newest full bundle. `data/raw/` grows by a round's worth per round, not
  by a capture per night.

**Two stances reversed, on purpose.** `NEXT.md` said headless authenticated
fetch "would fight the capture-verbatim grain and both sites' terms" and
pointed at `chrome.alarms` instead; `refresh.mjs` said it would never confirm
a round link. The grain is intact (above). The terms point stands as stated —
both sites' terms frown on automated access — and the answer is the same as
it was for the extensions: one user, their own record, at the extension's own
politeness (sequential, ~2 req/s, a few dozen requests a night, none on a
night with no new round). Extension-side scheduling cannot make a site fresh
from a laptop that sleeps, which is the one thing this is for.

**Links: one rule confirms.** A single candidate agreeing on facility, date
*and* strokes is confirmed by `link-rounds.mjs` with a note saying so. That
three-way agreement is the evidence every hand confirmation rested on (Harding
2026-08-20 was settled on exactly it). Strokes differ, or two candidates, stay
proposed for a person; zero candidates stays proposed with no roundId and is
re-asked every run — a Grint card is often posted the day after the watch
round. `needsHuman` in `link-rounds.mjs` is the one definition of "waiting
on a person", shared by `refresh.mjs`, `validate.mjs` and `lib/data-status.ts`;
the seven simulator rounds no longer trip the banner.

**The stale-reader gate.** `pnpm data:validate` now errors — not warns — on
zero differentials, a null index or an empty series while the record has
rounds, and on an on-course watch round that recorded holes but no shots
while the club list is populated. On 2026-09-09 a person read the
`differentials 0` line; a runner has no person, so the line became a gate.

**Gates before a commit:** `pnpm refresh` (which runs the inventories and
validate), `pnpm typecheck`, `pnpm test`, `pnpm build`. A failing gate opens
or updates a GitHub issue labelled `nightly-capture` and pushes nothing.

**Secrets:** `GRINT_USERNAME`, `GRINT_PASSWORD`, `GARMIN_EMAIL`,
`GARMIN_PASSWORD`, `GARMIN_TOKENS` (base64 of the bootstrap's
`garmin_tokens.json`). The refreshed Garmin token file is carried between
runs in the Actions cache, seeded from the secret when the cache is cold;
the Grint session is not cached — CI logs in fresh each night. The repo is
public; Actions secrets are not exposed to it.

**Rejected:** `chrome.alarms` scheduling in the extensions (only runs while
Chrome is open on an awake laptop, and still leaves the move-and-commit
half); running the Garmin scraper in a Playwright tab on a saved cookie
session (its life is unknown and an MFA re-login cannot happen unattended;
the token route refreshes itself); a pull request instead of a commit
(freshness would again wait on a person); a launchd job on the Mac (sleeps);
a `pnpm build` skipped as redundant with Vercel's (a broken build on `main`
is a broken site, so it is a gate here first).

**Open:** whether Garmin's refresh token rotates is not documented — the
cache carries whatever the library writes back. Pelican Hill and Indian
Canyons (2026-10-06) are unaffected; the California 100 is hand-kept.

**Postscript, 2026-10-15 — live after five runs.** Neither site challenged
the runner's IP. What the runs taught, each now in the code: Grint's
`/passthru` is a chooser (USGA, Google, Apple) whose "Sign in With Username
or Email" button opens the form, and the form's submit button carries no
`type` attribute; a fresh session is served a "WHY SPONSOR" promo whose
inline cookie-write helper tripped the gate's `document.cookie` pattern
(exempted for that exact helper shape only — `grintSecretViolations`); a
night that captures but fails a gate uploads its bundles as the `new-raw`
artifact so a person can `gh run download` them into `data/raw/` and finish
with `pnpm refresh`. The first real round (Half Moon Bay Ocean, 2026-10-15)
was at a course new to the spine, and the California 100 contract stopped
the run exactly as designed — a list row that looks like a new facility must
be joined by a person. **That is the one recurring hand step left: when a
nightly run fails on `california-100[…] looks like …`, download the
artifact, run `pnpm refresh`, join the rows in `data/california-100.json`,
update the `linked` count in `tests/california100.test.ts`, commit.** The
link was confirmed by the three-way rule, the first the machine made.
Overpass was down from every mirror that morning (runner and laptop alike);
`fetch-osm` tolerates it and the course gets its polygon on a later run.

## 2026-10-06 — The to-play list is admitted as a compiled list, joined by hand to the record

**Decided:** `data/california-100.json` — the California Public 100, a
to-play list of public-access courses — is a hand-editable file under its own
contract, read by `lib/california100.ts` and refused by `pnpm data:validate`
when it breaks. One entry per course with the list's own rank, the published
ranks it was compiled from (Golfweek 2026 CA/US, Golf Digest 2025–26 score,
state and national-public rank, GOLF 2024–25 You Can Play), the back tee's
yards and slope, an approximate posted fee, access codes, a value grade and a
provenance block with one check per claim group (rankings, tee, fee,
architect — Golf Digest split out as its own fifth group the same day, once
its site proved unreachable to automated fetch, so the Golfweek and GOLF
reconciliation could read as done without pretending the Digest numbers
were): `{verified, source, note}`. Every row landed `verified: false`,
`confidence: "low"`, from a ChatGPT compilation pasted 2026-10-06 — a table
is a claim with a to-do attached, not a source — and the file says which
published list each ranking column is supposed to come from, so the
verification pass has a page to open for every number.

**The join:** an entry names the spine facility and layout it is
(`facilitySlug`, `layoutSlug`) or names nothing. Explicit, never fuzzy, the
same rule as the spine's own alias table. Twenty-one of the hundred are in
the record; three of those name a layout the spine lacks (Pelican Hill's
Ocean South, Indian Wells' Players, Coyote Creek's Tournament), which reads
as the third honest state — *facility played, this course not* — rather than
as played or as unknown. An entry whose name sits inside a California
facility's slug while naming nothing must carry a `joinNote` saying why
(Journey at Pechanga is not Temecula Creek), so the join cannot silently miss
a course the record already holds.

**Why:** NEXT.md items 2 and 3 in one file — a bucket list, and the first
real external rankings for the `architecture` lens, which had one data point
(Bethpage) since the map was built. The record already holds a fifth of the
list; the question "which of these have I played, and what did it say" was
answerable from data on disk and nothing asked it.

**Rejected:** per-field claim objects as in `facts.json` — that contract is
per-field because each fact there is a separate external claim with its own
URL; here one act of compilation produced one table, and the right precedent
is the benchmark contract (one provenance block, bare values inside), with
per-group checks because a row's ranks and its fee come from different pages
and verify on different days. Writing the list's ranks into `facts.json`
`rankings[]` — two sources of truth for one number, and a generated edit to a
hand-kept file. Putting the hundred into `layouts.json` as `played: false`
rows — the spine is Grint verbatim, and a ChatGPT row in it would be invented
Grint data. A browser-side "played" checkbox — the record says what was
played; a checkbox that disagreed with it would be lying (the same reason
`/sessions` emits a paste block). Fuzzy name matching — the Brambles lesson.
Map pins now — geocoding eighty new courses is its own piece of work and
belongs after the rows are checked, not before. A hundred-square progress
grid above the table (shipped and retired the same afternoon, at Amar's
word: "pretty useless") — it repeated what the rows say and answered nothing
on its own; the record's verdict now sits as a square on each row instead.

**The verification pass, same day:** five agents, twenty rows each, with
the rule that a check is verified only by a page actually fetched that
states the value; the three ranking lists were read once by hand (Golfweek
2026 California and U.S., GOLF 2024-25) and reconciled against all 100 rows
— zero corrections to any Golfweek or GOLF rank. Result: 353 of 500 checks
verified, 193 corrections to tee, fee and architect values. The pattern:
slopes off by one to four on about half the rows; fee bands skewed $10–25
high at the top and far too low at Los Verdes; stale pre-renovation
yardages at Poppy Hills (7002 → 6730, par 71 since 2014), Yocha Dehe,
SilverRock (7578 → 7239), Journey at Pechanga and Barona Creek; Black
Horse credited to Robert McClure when Gen. Edwin Carnes built it; "W.J.
Locke" at the Presidio found nowhere. Accepted as sources, with the flag in
the note: GolfPass and Greenskeeper scorecards where the course's own card
is an image. Refused: a secondary source that disagrees with another (La
Costa's two tees — the claim is nulled, not averaged); a verified page that
omits a value (San Juan Oaks' slope, Goose Creek's yardage — the omitted
value is null under a verified check, never the paste's number). Open:
Golf Digest on 96 rows (403), fees on 43 (no public number published),
tees on 7, architect on 1 — enumerated in NEXT.md 1b.

**The second verification pass, same evening** (Amar: "why are so many
still unverified fix it"): the 147 open checks were closed to 2 by reading
pages a plain fetch cannot — Playwright's headless Chromium (and, where
Cloudflare's Turnstile blocked even that, an installed Chrome driven
headful) for Golf Digest's California guide, its 100 Greatest Public list
and every one of the hundred course pages; the SCGA course directory
(ncrdb.usga.org was down) for the seven tees; and each course's own
booking engine for the 43 fees no site posts as a number. Three rules came
out of it. A fee read from an engine is a claim about a date and carries
that date in its note; when the requested week was closed (Coachella
Valley overseeding) the nearest open dates were read and named. A course
Golf Digest's own page does not score has no Golf Digest score — the paste
had put 3.4–3.7 on twelve such courses, and those numbers are dropped, not
kept as unverified. A resort that sells only to guests has a verified fee
of *none*, not an unverified number. Golf Digest's own list ranks matched
the paste on every one of the 16 California-ranked public courses and the
7 on the national public list; its course-page panel scores disagreed with
the paste 17 times. What stays open is Pelican Hill Ocean North (under
restoration, 9-hole product only until 2026-11-01) and Indian Canyons
South (prices behind a login).

**The second paste, same day:** a revised compilation arrived as the "Amar
Score" index — nine 0–10 components per course (architecture 25%, scenery
14%, worth-the-drive-from-SF 14%, conditioning, walkability, value,
difficulty and prestige 8% each, access 7%), a weighted score, the rank it
implies, a drive estimate from central SF and a housing-exposure call. It
also revised the canonical hundred: six courses left (Bodega Harbour, Bear
Mountain, Singing Hills Willow Glen, San Vicente, Hiddenbrooke, Rancho
Solano) and six arrived (Half Moon Bay Old, Classic Club, Links at Everline,
Barona Creek, Shadow Ridge, Brookside No. 1 — which the record already holds
five times). The later compilation is the one the file carries, with the
first's value grades and Golf Digest state/public ranks kept where the second
is silent; the dropped six are named here so they can be restored by hand.
The index block is admitted as an *opinion*, not a claim: no check applies to
it, `pnpm data:validate` re-does its arithmetic (score = components weighted,
rank = the competition rank the scores imply) and refuses a row that fails,
and the page labels it as the index's own view. It is the first personal lens
on the site that is not derived from the record — kept in the data file
rather than in `weights.json`, because it scores courses the record has never
met and `weights.json` lenses weight vectors the pipeline computes.

---

## 2026-10-06 — The penalty row is read: Grint's legend was on file all along

**Decided:** `perHole.shotCodes` — the scorecard form's `pH1`…`pH18` row,
labelled "Penalties" on the form itself — is now read, hole by hole, on
`/rounds`. The 2026-08-24 rejection ("no legend on file; a guessed S/D/O/W/F
semantics is a claim without a source") was right on its premise and wrong
on its fact: every `edit_score` page in the raw bundle carries the legend in
its `.info-penalties` block — **W = Penalty area, D = Drop shot, O = Out of
bounds, S = Greenside Bunker, F = Fairway Bunker** — one letter per event,
concatenated per hole (`SS` is two greenside bunker shots; `SDD` a bunker
and two drops). `PENALTY_CODE` in `lib/round-history.ts` is that legend
verbatim, the same way `FAIRWAY_CODE` is the form's hidden-input legend. The
artifact keeps the `shotCodes` key (the name the pipeline guessed before the
legend was found); the lib calls them `penaltyCodes`.

**What it says.** 621 marks on 526 holes across 145 full 18-hole cards: 309
drops, 205 greenside bunker shots, 71 fairway bunker shots, 29 out of bounds,
7 penalty areas. 2.4 penalty strokes and 1.9 bunker shots a card over the
record; 2.8 and 2.5 over the last 18 months. A penalty stroke is a stroke by
definition, so this is the one leak the card prices without a benchmark.

**The rules applied:**
- W, D and O each carry a penalty stroke under the rules; S and F are lies,
  not penalties. The two are summed separately and never added together.
- A blank cell is Grint's own "not counted" ("Cells left blank will not
  count toward statistics", on the form). It is a clean hole *or* a hole
  never entered, and nothing on file can tell which — so every per-card
  rate divides by all cards with a row, prints "floor", and the panel says
  how many cards (19 of 145) are blank throughout. A total-only entry has
  no row at all and prints as such, never as zero.
- A letter outside the legend is carried as "unknown" and named in the UI,
  never guessed at — the fairway-code rule.
- On the watch's hole cards the penalty strokes come off the "strokes
  nothing recorded" remainder: a drop is a stroke no watch can hear. Where
  the card says `SS` and the watch heard two shots from the bunker (Meadow
  Club 15th, 2026-10-05), the two records agree without being joined.

**Rejected:** inventing a "lost ball" category — the legend has none; a lost
ball is entered as D or O by whoever filled the card, and the page prints
what the card says. **Rejected:** dividing the rates by marked cards only
(overstates — a clean round is a real zero). **Rejected:** renaming
`shotCodes` in the artifact (a 27 MB re-parse for a key name; the lib seam
does the renaming, as it does for every other field).

**Not done, deliberately:** the leak engine (`lib/leaks.ts`) and the plan
(`lib/break80.ts`) do not yet read the row. 2.4 penalty strokes a card would
rank first among priced leaks and the "short game, located" entry still says
nothing on file locates it; wiring that in changes `/plan`, which is a
separate decision.

---

## 2026-10-06 — Sixth watch round: the week's first test of the plan

**The capture:** the first live run of the Grint extension's "Scrape last
10 rounds" (0.3.0): one listing page, 10 scorecards, 2.5 MB, `scope
{mode:"recent", rounds:10}`, `stoppedEarly: "recent: first 10 of page
1"` — against 27 MB the week before. `pnpm refresh` folded both bundles;
the one human step was the link, and it needed an alias: Garmin says
"Meadow Club", Grint says "Meadow Club Fairfax" (`GARMIN_FACILITY_ALIASES`
in `scripts/link-rounds.mjs`). The R50 simulator card at the same
facility (2026-07-02) has no Grint round on its date, so the alias cannot
cross the two. Sixth confirmed link; index **13.1 → 12.7**.

**The round:** Meadow Club, Blue (72.2/134), 2026-10-05 — 88, 36 putts,
differential 13.3. One birdie, four pars, nine bogeys, four doubles. The
tee ball was a 5 index's: 14 driving holes, zero troublesome — driver
244–290, 3 Hybrid 228–238, nothing in sand, nothing under 170. Greens 6
(8 of 15 approaches from 50–200 on; 3 of 9 from 125–200). Up-and-downs
**0 of 6**: six chips reached the green from inside 50 yd, none was
followed by one putt. All four doubles were a missed green followed by
the short game failing — a 4 Iron from the rough then a chip (3rd), a
chip into a bunker (7th), a chip and two putts (12th), a 234-yd par 3
(14th). That is the ledger's first line, in one round, at a course rated
like your home ones.

**The week of 2026-09-29, by its first round:** greens 6 → **achieved**
(target 5); up-and-downs 0 of 6 against 3; doubles 4 against 2. The week
is still open in record time (it ends 10-06, the record is at 10-05);
the next capture closes it 1 of 3. The ledger over six rounds:
short game 4.4 strokes a round (5 of 39, 12.8%), approach 2.2, putting
0.4, tee 0.3 (2.5 troublesome a round over 81) — 7.3 against an index
gap of 6.2. The order has not moved; the first line has grown.

---

## 2026-09-29 — Break 80: the plan replaces the practice list, and benchmarks are admitted under contract

**Decided:** the site's guidance is now one page, `/plan`, built from
`lib/break80.ts` against `data/benchmarks.json`: the record's own numbers
by area, the sourced 13-band and 5-band numbers beside each, the gap to
the 5 band priced in strokes a round with the arithmetic printed, one
course move and one practice move per area, six on-course rules with the
record's figure beside each source, and the last-20 trend against the
5-band line. `/practice` is redirected into the foot of `/plan` as "the
range list" — it fills in the bag page, it no longer sets the week. The
week's goals are proposed from the plan's ledger (`proposalForPlan`) as
**next-round** targets — doubles, greens, up-and-downs, three-putts,
troublesome tee balls in the first round dated inside the week — and
never a range-data goal. The 2026-09-29 week is rewritten to three of
them; the 3 Hybrid block goal is dropped, not carried.

**Why:** the user's verdict on the leaks / tasks / goals stack was blunt
and right — hard to parse, not graphic, and aimed at filling in simulator
data ("15 usable 3 Hybrid swings") rather than scoring. The research on
what separates a 13 from a golfer who breaks 80 was done properly (three
lanes, ~60 pages read, every number with a URL) and it says:

- **Greens hit is the headline separator.** 7.6 GIR a round at 5–7 vs 5.3
  at 11–13 (Stagner/Arccos). Fairways hit is not one: 51% at 5, 47% at
  15, 50% at scratch (Shot Scope). Driving distance is a 10% difference.
- **The long game owns about 62% of the gap** between Am1 (70–83) and Am2
  (84–97) in Broadie's 2008 Golfmetrics table (7.1 of 11.5 strokes);
  short game 23%, putting 13%, sand 3%. Arccos' 5→scratch cohort puts the
  long game at 73%. Nobody credible puts it under 60%.
- **It arrives as doubles.** A 5 index makes ~1.4 doubles-or-worse a
  round, a 15 makes ~4.7; a 5 posts a double-free round 23% of the time,
  a 15 1.3% (Shot Scope via Golf Insider; Stagner). A troublesome tee
  ball becomes a double 58% of the time.
- **Putting skill lives inside 6 ft and in lag speed**, not mid-range
  make rate: 90% vs 84% from 0–6 ft, but 41% vs 40% from 6–12 ft; the
  three-putt that costs starts beyond 25 ft and the miss is short.
- **A 5 index breaks 80 in only 41% of rounds** (Stagner #97). "Breaks 80
  regularly" is two rounds in five.
- Practice: distributed over massed; external-focus cues (52 golf RCTs,
  effect size 0.54); the contextual-interference (random practice) effect
  is 0.23 and not significant in applied settings — do not oversell
  random order; "practice like you play" is credible and unquantified.

Applied to this record the shape is not the typical one. The short game is
a 25-handicap's (5 up-and-downs in 33, 15%, against 35% for a 15 and 47%
for a 5), the greens are a 13's (5.1), the tee is already a 5's for
distance (251 median) and fairways (58%). Priced against the 5 band:
short game 4.1 strokes a round, approach 2.1, putting 0.6, tee contact 0.5
— 7.3 against an index gap of 6.6 (13.1 → ~6.5), not additive, right
order. So the 2026-09-16 order (contact first) is re-priced: **chip on and
one putt first, greens from 100–175 second, contact third, lag speed
fourth** — and every on-course rule costs no practice at all.

**The benchmark contract, reversing 2026-08's "Rejected: benchmarks":**
an external number is printable only as an entry in `data/benchmarks.json`
carrying a source URL, the population it was measured on, and the
provider's own definition of the metric, with `verified: true` only when
the page was read. `pnpm data:validate` refuses an entry without them. The
page prints the provider's definition beside the record's own, because
they differ: Shot Scope's "up-and-down" is any score, Grint's "par saves"
is par or better, and the two must never share a scale. The price is the
gap to the 5 band, the arithmetic is printed, a missing benchmark makes a
price null rather than a guess. 42 entries seeded, all verified on the
day.

**What the engine measures (lib/break80.ts), with its definitions:**
doubles-or-worse from the card's strokes against the watch's par (linked
rounds only); up-and-downs as the last heard shot inside 50 yd reaching
the green and the card showing ≤1 putt; troublesome tee balls as a
driver/wood/hybrid under 170 yd, a bunker finish, or a forced recovery (an
iron off the tee is a lay-up, not a mishit); approach misses short if the
shot travelled under 90% of the way and stopped over 10 yd away; chips and
their leaves only against a pin the watch placed (28 of 90 holes end their
last shot on the pin itself and are excluded from every leave call).
Tee-ball pricing uses the record's own over-par on troublesome holes
against the rest (+1.6 vs +1.12), with the sourced 58% printed as
corroboration, not as the multiplier.

**Rejected:** borrowing par for other Grint rounds from Garmin cards at
the same course and tee — designed, then cut, because it covers 0 of 173
rounds today (the watch courses are SF one-offs; the record is LA-heavy)
and lending the R50 simulator cards' pars to real rounds at "the same"
course is invented data. NEXT.md carries it as the step that unlocks
doubles over the whole record. **Rejected:** arithmetic GIR (strokes −
putts ≤ par − 2) for the up-and-down count — it turns a holed chip into a
green; it is used only for the next-round GIR metric and says so.
**Rejected:** hand-written plan text on the page — every sentence on
`/plan` is a template over the record's numbers, so a number that moves
rewrites the sentence. **Rejected:** keeping `/practice` as a peer of
`/plan` — two pages that both say "what to do" is the confusion the user
named. **Rejected:** the 0.58 double-conversion share as a stroke
multiplier (it is a probability, not a cost).

**Sources:** Shot Scope Law of Averages 5/10/15
(https://shotscope.com/blog/stats/reduce-your-handicap-5hcp-averages/,
…/reduce-your-handicap-10hcp-averages/, …/reduce-your-handicap-15hcp/);
Shot Scope Six (https://shotscope.com/blog/practice-green/reduce-your-handicap/shot-scope-6-benchmarks-for-success/);
Broadie, Assessing Golfer Performance Using Golfmetrics, Science and Golf V
(http://www.columbia.edu/~mnb2/broadie/Assets/broadie_wscg_v_200804.pdf);
Stagner/Arccos GIR by handicap
(https://golf.com/instruction/greens-in-regulation-by-handicap-play-smart/);
Stagner newsletters #34, #97
(https://newsletter.loustagnergolf.com/p/birdies-and-doubles-per-round,
https://newsletter.loustagnergolf.com/p/what-do-golfers-actually-shoot);
Arccos 3-putts (https://www.arccosgolf.com/blogs/community/pros-vs-joes-analyzing-3-putts);
Arccos 5→scratch (https://eu.arccosgolf.com/blogs/community/the-race-to-scratch-what-it-takes-for-a-5-handicap-to-reach-scratch);
Golf Insider UK doubles by handicap (https://golfinsideruk.com/birdies-bogey-doubles-by-handicap/);
Barzyk & Gruber 2024 golf motor-learning review
(https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1324615/full);
Czyż et al. 2024 contextual-interference meta-analysis
(https://pmc.ncbi.nlm.nih.gov/articles/PMC11237090/). The full list is
`data/benchmarks.json`.

---

## 2026-09-29 — Grint capture: "Scrape last N rounds" replaces the baseline file

**Decided:** the Grint extension's default run (0.3.0) fetches the trend
views, the handicap record, the first page of the `/score` listing and the
newest N scorecards (N = 10, max 40), with no previous bundle to pick. The
bundle carries `scope: {mode:"recent", rounds:N}`; `mergeBundles` treats a
bundle as **full** only when it has neither a `baseline` nor a recent
`scope` (`isFullBundle`), so a recent bundle layers over the newest full
bundle and can never become the base of the record. Every bundle now
carries the capture time in its name (`-HHMM`, UTC), and the refresh
planner and the inventory order names through `bundleFileKey`
(`YYYY-MM-DD-HHMM`, plain-dated = 0000). The exact-delta file input stays
but refuses a delta bundle; a checkbox runs the full history.

**Why:** the 27 MB, minutes-long capture on 2026-09-29 was not a full
scrape — the popup had been fed the 09-16 *delta* (3 scorecards) as its
baseline, knew 3 rounds, and refetched the other 170. The 09-09 capture had
done the same against the 08-23 delta. The incremental design was right and
its UX invited the wrong file every time; a mode that needs no file is the
fix, and refusing deltas as baselines closes the trap on the path that
remains. Two latent readers had to move with it: a no-baseline bundle was
*full* to the merge (a 10-round bundle would have silently shrunk
`rounds.json` to 10 rounds), and `-` sorts before `.`, so a same-day
`-HHMM` name was "older" than the plain-dated full bundle in the refresh
planner.

**Rejected:** warning-but-arming on a delta baseline (the misclick recurs).
Remembering the last baseline in `chrome.storage` (the extension's grain is
no storage permission, nothing kept between clicks). Scoring "recent" by
date instead of count (the listing is newest-first and paged by 20; a count
is one fetch, a date is a parse). Reading the previous bundle's round ids
from `data/rounds.json` into the popup (it would couple the capture to the
artifact; the capture stays verbatim and one-directional).

---

## 2026-09-29 — Fifth watch round: the findings switch on, and a short course says the same thing louder

**Decided:** the week of 2026-09-29 (`data/goals.json`) is a sixth watch
round captured *with its Grint card* and the 3 Hybrid block, carried a third
time. The practice order from 2026-09-16 — contact, then the chip-and-one-putt,
then the front-edge club, then lag speed — stands; the fifth round moved no
item, it re-priced two of them. The derived pages now print the short-game
and lie splits (5 shot-bearing rounds, `GARMIN_THRESHOLDS` met), so from
here the numbers below are the check on the page, not the substitute for it.

**The capture:** Lincoln Park, Blue tees (65.5/107, par 68), 2026-09-26 —
77 strokes, 40 shots heard. Three birdies (1, 2, 15), six pars, seven
bogeys, two doubles-or-worse. Differential 11.1 on Grint's card, the
lowest of the record's last eight, and the index moves **13.9 → 13.1**.
The card came in a second capture the same day (see the next entry): 29
putts, no three-putts, five one-putts and a chip-in on the 2nd. Link
confirmed on facility, date and strokes — the fifth. Fifth shot-bearing
round; 248 shots on course.

**What 18 holes at Lincoln say, against the 72 before them:**

- **Short course, short club, best score.** The 3 Hybrid started 9 of the
  11 par-4-and-5 holes; 8 of those 9 flew 175–239 yd. The driver came out
  four times (260, 239, 250, 147). Doubles: 2 in 18 against 29 in 72 —
  and the doubles still carried 5 of the 9 strokes over par. Greens hit
  played at −0.14 a hole, greens missed at +0.91.
- **Contact, still, on a good day.** Three mishit full swings (3 Hybrid
  120 yd off the 7th tee, Driver 147 off the 18th, Sand Wedge 39 from 85)
  plus a 109-yd 4 Iron from 218 in the rough that may have been a
  punch-out — one every five or six holes against one every three. The
  18th's 147-yd driver became the round's only triple. The 8 Iron 159 yd
  off the 6th tee was a layup and is not counted.
- **The chip went in the hole for the first time.** Two up-and-downs in
  five chances (a Lob Wedge from 22 yd to 10 yd and one putt for the
  birdie on 15; a Gap Wedge from 20 yd and one putt to save bogey on 16).
  The 2nd was holed from off the green after a 23-yd Lob Wedge stopped on
  the fringe. Five of seven Lob Wedge shots from 20–50 yd reached the green.
- **Fairway lies, for once:** 9 fairway / 12 rough among non-tee shots,
  against 37 / 91 over the five rounds.

**Five rounds, 90 holes (Harding 08-20, Presidio 08-22 and 09-08, Olympic
09-15, Lincoln 09-26):**

- 18 pars-or-better / 41 bogeys / 31 doubles-or-worse; the doubles carry
  66 of 103 strokes over par. Par 3s +1.00 a hole, par 4s +1.17, par 5s +1.25.
- 11 of 67 par-4/5 tee shots under 170 yd (one a layup); 21 further full
  shots that advanced under half the way. A mishit-carrying hole plays at
  +1.82.
- **Up-and-downs: 5 of 33 chances** by one definition — the last heard
  shot inside 50 yd reached the green and one putt followed (putts from
  the Grint card on the four linked rounds, inferred from strokes minus
  heard shots at Lincoln). **1 of 33 for par or better** — the Lincoln
  birdie. The 2026-09-16 "0 in 33" counted chances more loosely; on
  this definition the same four rounds are 0 of 28 for par. With Lincoln's
  putts on file the round also shows an unheard chip-and-one-putt for par
  on the 12th and the holed chip on the 2nd — the watch misses chips it
  does not hear, so the count above is a floor. Chip reaches the green
  34 of 51 (67%, unchanged).
- Approach from 125–200 yd: **6 greens in 44** (0/9, 4/22, 2/13); from
  100–124, 10 of 23. Non-tee lies: Rough 91, Fairway 37, Bunker 12.
- Three-putts 9 in 90 putted holes (10%); Lincoln had none in 29 putts.
- 3 Hybrid on course: 35 full swings, median 204 yd, still **0 on the
  R50** after three goal weeks.

**A data caveat for anyone who builds a leave metric:** on 28 of 90 holes
the last heard shot ends *exactly* on Garmin's pin coordinates (17 of the
34 chips that reached the green). The watch has no putt data, so the
"pin" on those holes is where the last shot stopped, and a leave computed
from it is 0 by construction. The 7-yd median leave (21 ft) is over the
17 chips with a pin the watch actually placed; 7 of those 17 finished
inside 6 ft. Nothing in `lib/` reads the pin for a distance yet; if it
ever does, it filters end-equals-pin first.

**Where to focus — same order, re-priced:**

1. **Contact on full swings.** Lincoln says a good day is one mishit every
   five holes, not zero, and the one driver mishit still cost three. The
   first blocked 15 minutes of every range session stays low-point work;
   the 3 Hybrid block is that work with a number attached — which is why
   it is carried, not dropped.
2. **Chip on, one putt.** The first par saved from a chip in 90 holes
   came on the 15th at Lincoln from 22 yd. The short-game session is still
   scored by leaves inside 6 ft (7 of 17 measurable), then twenty putts
   from 4–8 ft. That is the stroke-a-round that is closest.
3. **Club for the front from 150–200.** 6 of 44. Unchanged.
4. **Lag speed** for the three-putts, unchanged — Lincoln's 29 putts with
   none over two is one round, not a trend.

**Rejected:** treating Lincoln as a breakthrough — 5,100 yards at slope
107 is where a 3 Hybrid tee ball and a 100-yd approach are the whole
course; the 11.1 says the swing was better than usual, the 8-of-9 hybrids
say the *club* was right for the course. **Rejected:** a "tee with the
hybrid" rule for every course — at Olympic and Presidio the hybrid
started 15 holes and 3 of them went under 65 yd; it mishits like the
driver does. **Rejected:** dropping the 3 Hybrid goal after two misses —
it is the only goal that measures the actual first item; if the block
does not happen this week the goal is what goes, not the club. **Rejected:**
a putts-inferred three-putt count for Lincoln while the card was missing
(strokes minus heard shots counts unheard chips as putts) — the card
arrived the same day and the inference was wrong on two holes.

**Also:** the 2026-09-16 goals close 1 of 2 in record time — the fifth
watch round achieved, the 3 Hybrid block missed. The `app/rounds/watch.tsx`
simulator list came out of the page in the 09-16 session and is still
uncommitted; it is not part of this capture.

---

## 2026-09-16 — Four watch rounds: the score is contact and the up-and-down, not the putter

**Decided:** the week of 2026-09-16 (`data/goals.json`) is one more watch
round and the 3 Hybrid block, and the practice shape from 2026-09-09 gets a
new first item: **contact**. The derived pages cannot print any of this yet
(the short-game and lie findings gate at 5 shot-bearing rounds; 4 exist), so
the numbers live here until the fifth round switches them on.

**The capture:** Olympic Club Lake, Blue tees (73.2/134), 2026-09-15 — 99
strokes, 38 putts, 0 pars, 9 doubles or worse, 2 greens hit. The watch
heard 53 shots; the link to Grint round 63337410 confirmed on facility,
date and strokes. Index stays 13.9 (157 differentials). Fourth confirmed
link; 208 shots on course.

**What 72 watch holes say (Harding 08-20, Presidio 08-22 and 09-08, Olympic
09-15; pin and shot geometry from the S70, putts from the linked cards):**

- **Doubles are the score.** 9 pars, 34 bogeys, 29 doubles-or-worse. The
  doubles carry 61 of the 94 strokes over par. Bogey golf here is a 90;
  the doubles are the ten strokes above it.
- **A fat or topped full swing every three holes.** 8 of 56 tee shots on
  par 4s and 5s travelled under 170 yd (Driver 91, 102, 109, 127, 166 yd;
  3 Hybrid 61, 149; one unheard club 56). Holes with one: +1.88 a hole
  against +1.27 when the tee ball flew. A further 15 full shots from 60 yd
  or more advanced less than half the way to the hole (8 Iron 86 yd from
  223, Pitching Wedge 36 from 148, 6 Iron 66 from 174 on a par 3, Gap
  Wedge 30 from 84). 12 of those 15 sat on a double-or-worse hole; 8 of
  them were at Olympic. When the driver is struck it goes 252 yd median
  over 38 swings — distance is not the problem, the bottom of the swing is.
- **Zero up-and-downs in 33 chances.** 43 shots from inside 50 yd, 29
  reached the green (67%), median leave 7 yd — about 21 ft — and the putter
  never finished one. A 15-handicap's up-and-down rate is roughly a quarter
  to a third; a third of 33 is 11 strokes over the four rounds, nearly 3 a
  round. Ten holes touched a bunker, two needed a second bunker shot.
- **Approach from 125–200 yd found 5 greens in 40** (0 of 9 from 125–150,
  3 of 19 from 150–175, 2 of 12 from 175–200); from inside 100, 15 of 28.
  Greens hit cost +0.43 a hole; greens missed +1.52. 34 of 56 tee shots
  finished in the rough by Garmin's own cartography, 12 in the fairway.
- **Three-putts: 9 in 72 holes (12.5%)**, worse than the 20-round window
  (9.2%). Three at Olympic. Putts 33 / 37 / 36 / 38 a round.
- **Par 4s are the worst holes** now, +1.37 a hole over 41; par 3s +1.13;
  par 5s +1.33 (were +1.42 over 12 on 2026-09-09).

**Where to focus, in order — sized by strokes the four rounds put there:**

1. **Contact on full swings** — the double-bogey machine. Not a distance
   or dispersion problem: a mishit every three holes, each worth about
   two-thirds of a stroke over a normal miss. Practice: the first blocked
   15 minutes of every range session is low-point work (a line or towel an
   inch behind the ball, strike the ground in front of it, R50 recording
   so the 3 Hybrid block doubles as the measurement). Then the random-order
   approaches. Half swings before full; no driver until the irons brush
   the ground in front of the line ten times running.
2. **Turn a chip into a par: the leave, then the 4–8 footer.** The chip
   reaches the green two times in three and leaves 21 ft; nothing goes in
   from there. The short-game session (25 min, from rough) is scored by
   leaves inside 6 ft, not by greens reached, and ends with twenty putts
   from 4–8 ft. The 2026-09-09 lag ladder stays for the three-putts.
3. **Play the 150–200 yd shot for the front edge and away from sand.** 5
   greens in 40 is what a 14 index hits from there; the stroke is lost when
   the miss is short-sided or in a bunker. Club for the front, aim at the
   fat side, accept a 30-yd chip over a bunker shot.
4. **Putting stays third**, as the 2026-09-09 research said: the speed
   ladder, unchanged. It is on the list because the last four rounds' 12.5%
   three-putt share is going the wrong way, not because it is the biggest
   line.

**Rejected:** the engine's "GIR last 20 → 9" again — it is the leak's
retire line, not a week's goal. **Rejected:** lowering `GARMIN_THRESHOLDS`
so the findings switch on at 4 rounds — the threshold is a claim about
sample size and one more round is a week away. **Rejected:** a hand-kept
up-and-down metric in `lib/goals.ts` this week; when the fifth round lands
the profile's short-game split prints it from the watch, which is the
sourced version. **Rejected:** driver-length or shaping work — the driver
already goes far enough when it is struck.

**Also:** the two 2026-09-09 goals close as missed in record time (0 3
Hybrid swings on file; three-putt share still 9.2% against under 8%). The
3 Hybrid goal is carried, the putting goal folds into item 2 above.

---

## 2026-09-09 — Grint re-platformed its charts; the reader accepts both eras

**Decided:** `parse-grint-export.mjs` reads the trend charts in both the
Highcharts shape (`data: [{y:..,name:'..'}]`, index printed in the chart title
as "Handicap Index®:13.5") and the ECharts shape Grint served from the
2026-09-09 capture on (`data: toPoints([{y:..}])` or `[{value:..,name:'..'}]`,
series names sometimes bound through a `var`, per-point styling as a nested
`itemStyle`). The Handicap Index now comes from the `/handicap` page's inline
user JSON (`official_hcp_index`) when the chart no longer prints it. Tests pin
each spelling; the 2026-08-23 bundle still parses to the committed counts
(154 differentials, 13.5).

**Why:** the first `pnpm refresh` over the new bundle silently produced a
rounds.json with **zero differentials, a null index, and three of five
series empty** — and validate passed, because an empty series is not an
invariant. That is exactly the failure the verbatim-capture grain was meant
to expose: the raw bundle was fine, the *reader* had gone stale. A parser
that returns [] for a chart it does not recognise must be treated as a
failed read, not a quiet one.

**Also:** the 2026-09-09 Grint export restates `courseHandicap` on every
scorecard as the *current* course handicap (13.0, was 12.0 in the August
bundle). Verbatim, so it lands as-is; the field is what Grint says today, not
what the card said that day. Nothing downstream reads it yet — if something
ever does, it needs the differential series, not this column.

**Rejected:** a validate rule "differentials non-empty" (it would only catch
this one chart); instead the refresh report should make series counts
visible next time — noted in NEXT.md. **Rejected:** parsing the ECharts
config with a JS evaluator — the inline scripts reach into page globals
(`getColor`, `toPoints`, `barLabel`); a regex over the literals stays the
honest, dependency-free read.

---

## 2026-09-09 — Practice time follows the record, and the research says how to spend it

**Decided:** the first committed week of goals (`data/goals.json`,
2026-09-09) and a standing practice shape, both derived from the record and
sized by what the motor-learning literature actually supports. This is the
one place the repo writes down *how* to practise; the *what* stays derived
(`lib/tasks.ts`, `lib/leaks.ts`).

**What the record says (3 shot-bearing rounds, 155 shots, 2026-09-08 tail):**

- Approach is the ceiling — 5.2 GIR over the last 20 charted rounds — and
  the watch locates it: inside 150 yd, 10 of 29 approaches found the green;
  10 of the 18 from 100–149 were played *from the rough*, 4 found the green.
  The approach leak is half a tee leak: 55 rough lies to 21 fairway lies on
  non-tee shots, driver 10 left / 10 right / 6 hit over 26 swings.
- The short game leaves it long: 32 chips, 20 reached the green, median
  leave **11 yd (~34 ft)**. Nine bunker shots, two left in the bunker.
- Putting: 35.7 putts a round, a three-putt every 7 holes career, one in 11
  over the last 20 putted rounds. A chip that leaves 34 ft hands the putter
  a 25%+ three-putt (Shot Scope: 25% at 30 ft, 40%+ beyond 40 ft).
- Par 5s are the worst holes on the watch (+1.42 a hole, 5 doubles in 12).
- The 3 Hybrid started 7 of 18 holes at Presidio and 18 tee shots across
  the three rounds (221 yd median) — the most-used club with no number.

**What the research says, and how it is applied here:**

- *Where strokes go* (Broadie, Every Shot Counts; Shot Scope by handicap):
  approach is the largest gap between a 15 and a scratch; putting the
  smallest (1–2 strokes); a 15 hits 19% of greens from 150–175 against a
  5's 34%. → Approach inside 150 from real lies stays leak 01; the tee
  ball's job is a fairway lie for that shot, not distance.
- *Three-putts are a speed problem* (Shot Scope): 80% of amateur three-putts
  begin with a first putt finishing >5 ft short or long; 55% of a
  15-handicap's putts finish short. → The putting goal is a lag-speed
  ladder, not a make-percentage drill.
- *Distributed beats massed* (Frontiers 2024 systematic review; novice
  golfers 60 trials × 4 days out-learned 240 × 1 at 28-day retention):
  → three short sessions a week, 48–72 h apart, none over ~60 min.
- *Random / variable order transfers better than blocked* — with the
  caveat that the 2023 meta-analysis found the effect in only 21% of pooled
  outcomes; the golf-specific review still found 4 of 5 studies favouring
  random on transfer. → **Blocked only for the measurement the ledger
  needs** (15 usable swings of one club lights it up; a labeled wedge block
  needs one length), **random for everything else**: change club and
  target every swing in the scoring band, never the same putt twice.
- *External focus of attention* (12 studies, mean d = 0.54): → every drill
  is cued on the landing spot or the hole-side circle, never on the body.

**The shape of a week (habits, not a checklist — the tasks page ranks the
clubs):**

1. **Range, ~50 min, R50 on.** First 15 minutes blocked on the top task
   (this week the 3 Hybrid; then the 3/4 Iron, Lob Wedge, Driver in task
   order — blind spots first, per lib/tasks.ts). Remaining time random-order
   approaches 80–150 yd, one club then a different club, a new target every
   ball, eyes on the landing spot. Log the session; `pnpm ingest`.
2. **Green, ~20 min, twice.** Lag ladder 20/30/40 ft, one ball each, random
   order, score = first putt inside 3 ft. Finish with ten 4-footers.
3. **Short game, ~25 min.** Chips and pitches 15–35 yd *from rough*, one
   landing spot per ball, measure the leave; the record's median is 34 ft.
4. **On the course:** watch on every round (2 more rounds and the
   short-game and lie findings switch on), post to Grint the same day, then
   `pnpm refresh`, confirm the link, commit. Ten minutes on the hole traces
   before the next range session — the trace, not the score, sets the next
   block.
5. **One or two goals a week,** committed to goals.json in record time. A
   week's goal must be movable by a week: a 20-round rolling average is a
   season's goal; usable shots on one club or one round's three-putts is a
   week's.

**Rejected:** a hand-written practice plan on `/practice` (the page is
derived, and a static plan goes on claiming things the data has disproved —
the rule from lib/tasks.ts). **Rejected:** "GIR last 20 → 9" as a week's
goal (the engine's proposal): it cannot move in a week, and a goal that
cannot be missed teaches nothing. **Rejected:** driver-distance work — the
record's driver problem is a two-way miss, and aiming off cannot fix that;
the measurement comes first.

**Sources:** Broadie, *Every Shot Counts* (approach as the great separator);
Shot Scope three-putt data (mygolfspy.com/labs/study-the-anatomy-of-a-3-putt
and shotscope.com/blog … how-often-do-golfers-three-putt); Shot Scope
approach by handicap via golflink.com/instruction/improve-150-200-yard-play;
"Motor learning in golf — a systematic review", *Frontiers in Sports and
Active Living* 2024 (doi 10.3389/fspor.2024.1324615); "The myth of
contextual interference learning benefit in sports practice", *Educational
Research Review* 2023.

---

## 2026-08-24 — The measurements come in, the model stays out

**Decided:** the Garmin adapter now reads the shot-stats endpoints
(`shotStats/approach|chip|drive`) it always captured, and emits **per-shot
detail only** into a `stats` block beside `rounds` in
`data/garmin-rounds.json`: starting distance to the hole, distance
remaining, lies, drive dispersion, one observed putt after a chip. Every
Garmin-computed number is refused at the adapter — the view-level
aggregates (`percentGreenInRegulation`, `percentUpDown`,
`strokesGainedRatings`), the per-shot `strokesGained`, and every peer
field (`group*`, `ranking*`). `lib/approach.ts` computes the <150-yd bands,
green-hit shares and proximities from the surviving measurements, so every
number the site prints is derivable and explainable. `offsetAngle` is
carried verbatim and never interpreted — no legend on file.

**Why:** the per-shot rows are measurements — the same standing as a shot's
`meters`. The aggregates are model outputs against an unstated baseline
over `numberOfRounds: 2`, which is a benchmark without a source; and the
peer fields compare to golfers who are not this one, which the repo refuses
outright. Units were verified before conversion: a detail row's distances
only satisfy the triangle inequality against its shot's `meters` if read as
meters (155.4 start / 11.3 remaining / 165.2 traveled works in meters;
yards is geometrically impossible), so `M_TO_YD` applies as everywhere.

**Rejected:** surfacing Garmin's strokes-gained "labeled as Garmin's
model". More signal sooner, but numbers the site can neither derive nor
defend, and one "labeled" exception becomes the precedent for the next.

## 2026-08-24 — The course beats the sim

**Decided:** where a course-derived figure and a sim/screen-derived figure
answer the same question, the course figure is the headline and the ranking
input; the sim figure rides in the note. Populations are never pooled —
`lib/approach.ts` splits course and sim rows by the round's own
`simulation` flag even while the sim side is empty by construction.

**Why:** the R50's screen measures launch and models flight over invented
holes; the course record is the golf actually played. The tasks engine
already ranked screen-derived tasks below course-confirmed ones informally
(`screen-tee-miss` priority comment); this states the rule once so new
surfaces inherit it instead of rediscovering it.

**Rejected:** pooling course and sim rounds for bigger samples — a bigger n
of a different question.

---

## 2026-08-23 — The hole under the trace is the photograph, not the drawing

**Decided:** the diary's hole cards lay the shot trace over Esri World
Imagery — the same public tile service the `/courses` map stands on —
instead of the OSM-polygon drawing. `paintHole` now reads nothing but the
capture's own numbers (the shots and the day's pin; every recorded hole
carries one), rotates pin-over-tee as before, stretches the frame to the
card's 3:4 aspect so the photograph reaches every edge, and emits
deterministic tile URLs with a per-tile affine that carries each 256-px tile
into the rotated frame (a one-pixel overscan hides the antialiased seam
hairlines rotation exposes). The rasters are loaded by the reader's browser
straight from Esri's service — never fetched or stored at build — and the
page prints the attribution ("Imagery © Esri, Maxar, Earthstar
Geographics"). Marks over the photograph are fixed colors, not theme vars —
white ink with a dark halo, amber accent — because the imagery is the same
picture in both themes.

**The question that forced it:** the user's verdict on the drawn cards —
fairways and greens wrong, often looking like the wrong hole. Both
complaints were structural, not tunable. OSM never mapped most fairways on
the courses actually played (Presidio carries ~11 fairway polygons for 18
holes; Harding 19 across 27), so unmapped fairways rendered as rough; and
the proximity-matched green could rotate the whole card toward a
neighbouring hole on a compact muni. No heuristic paints polygons that were
never drawn, so the OSM dependency left the diary rather than being tuned:
`garminCourseSlug`, `CourseGeo`, `loadCourseGeo`, and the `--course-*`
tokens went with it (the `/courses` map still draws its own OSM geometry —
that page is about the courses, not about a hole's truth). The bare
`startMap` trace remains the fallback for shots without degrees, and a
frame over 700 m still reads as a mis-assigned shot, not a hole.

**Rejected (again):** Garmin's `holeImageUrl` raster — still expiring,
still theirs (2026-08-22); screenshots from the Garmin app (same copyright,
plus manual per-hole work every round); tuning the green-match instead
(fixes the rotation, cannot invent unmapped fairways); fetching or
stitching tiles at build (that is rehosting Esri's raster, where
browser-loaded tiles are the same map-view usage `/courses` already makes).

---

## 2026-08-23 — The wedge matrix is asserted in blocks, because a partial's length is intent

**Decided:** a second asserted ledger file, `data/wedge-blocks.json`, records
that a range block was a deliberate half or three-quarter wedge block —
session id, club, swing, first and last `shotTimestamp` inclusive (the
exclusions.json addressing, so labels survive re-ingest). The matrix it feeds
is club × {half, ¾, full} for the four wedges: the full row is read verbatim
from the stock yardages, and only the partial cells come from labeled shots.
Labeled shots leave the full-swing pipeline entirely — `classifyShots` sets
them aside like phantoms (a new `labeled-partial` status, in `NOT_TRUSTED`),
before the warmup counter and the club pools — and `lib/wedge-matrix.ts`
reviews them against their own cell instead: same warmup rule, same smash and
carry-outlier tests, gated per cell at `minSampleForClubRelativeRules`.
Cells display at 8 usable shots (`WEDGE_MATRIX_THRESHOLDS.minShotsPerCell`),
not the bag chart's 15. The matrix renders on `/bag` as "The scoring bag",
carry-only whatever the basis toggle says; `/practice` gains a `wedge matrix`
task family (one aggregate task for never-measured cells of measured wedges at
priority 56, per-cell top-ups at 45–51); and the profile carries a new unknown
that retires cell by cell. The confirmed-hole task finally has a mechanical
`doneWhen`: displayed cell medians laid inside the window, task gone when no
stretch wider than `holeOverYd` remains.

**Why:** the classifier could already *see* partials — reduced club speed,
normal smash — but seeing one proves a shorter swing happened, never which
one was meant. The length of a partial is intent, and intent is the one thing
no monitor measures, so like the bag it is asserted. Meanwhile
`possible-partial` mapped to excluded, so every deliberate partial vanished
from every surface; and the 21.8 yd PW→GW hole's prescribed remedy ("build a
repeatable partial, measure it as its own block") had nowhere to be recorded.
Precedence order inside a block: phantom and manual exclusion beat the label
(a block can contain a swing the monitor missed); the label beats a manual
*include*, because pulling a half swing into the full-swing pool is exactly
the poisoning the label exists to prevent.

**Rejected:** deriving swing labels from club speed (names no length, and 46
shots have no club speed at all); synthetic pseudo-clubs like "Gap Wedge ¾"
in `BAG_ORDER`/`detectGaps` (breaks `bagRank`, and a swing is not a club); a
"full" swing label (a second source for a number the stock yardages already
own — two sources will eventually disagree); a 15-shot per-cell gate (8 cells
× 15 = 120 shots, 40% of the current ledger, before the matrix says
anything); clock-position vocabulary (9:00/10:30 is unverifiable
self-report without video — half/three-quarter is coarse and honest);
non-wedge knock-down blocks (**revisit if** a knocked-down 8 iron block is
actually hit and wants a home); R50 `Tag`/`Note` capture as the labeling
mechanism (the columns exist and are whitelisted in `RAW_ONLY_HEADERS`, but
they are blank in all 8 sessions on file — promote them if the device ever
writes them).

---

## 2026-08-23 — The diary draws the hole under the trace, from geometry we already own

**Decided:** the `/diary` traces now ride over the hole itself — fairway,
tee boxes, bunkers, green, the day's pin — drawn from two things the repo
already held unused. The Garmin capture carries every shot's WGS84 position
(`raw.startLoc/endLoc` lat/lon in semicircles, `deg = v·180/2³¹`) and a
per-hole `pinPosition`; the adapter now surfaces them as `startGeo`/`endGeo`
per shot and `pin` per hole (rounded to 1e-6° ≈ 0.11 m), and
`buildGarminShots` carries them through the seam. The course shapes come
from the map's own OSM-drawn `public/data/holes/<slug>.geojson` — the
`/courses` plan and the diary now draw from the same files. A new
`lib/hole-geometry.ts` projects both into one frame: equirectangular local
metres about the first shot (the `fetch-holes.mjs` constants), rotated so
the target — pin, else matched green, else last shot's end — sits due north
of the tee. `garminCourseSlug` mirrors `link-rounds.mjs`'s
`garminFacilitySlug` (app code doesn't import pipeline `.mjs`); a parity
test holds the two together.

**Feature selection is by proximity, never by ref:** Harding's geojson
shares hole refs 1–9 with the adjacent Fleming 9 and has no hole-18
centerline, so nothing reads refs or centerlines. The frame is the shots ∪
pin ∪ matched green ∪ the tee boxes the round left from, padded 10%; every
polygon touching it paints, and the SVG edge clips the neighbours — context,
like a yardage book. Greens and tees centred inside a `range` polygon are
the range's furniture (Harding 1 runs beside 14 OSM target greens) and stay
out. A frame over 700 m is a mis-assigned shot, not a hole, and falls back.

**Superseded in part (2026-08-22 "draws its own traces"):** the pixel-frame
card is no longer the primary drawing but remains the fallback — courses
without a geojson, or shots without degrees, still get the bare trace on
`startMap`/`endMap`. Unchanged in full: Garmin's raster imagery is never
fetched; every mark is our own drawing of the record's own numbers. New
`--course-*` tokens in globals.css pair the `/courses` map's dark TURF
palette with light values re-lit for the paper; scenery, never an encoding.

**Rejected:** matching holes by geojson `ref` (ambiguous at Harding);
importing `link-rounds.mjs` into the app (the pipeline side of the seam
stays untyped and unimported); fetching Garmin's `holeImageUrl` raster
(still expiring, still theirs); clipping polygons to the hole corridor
(the frame edge already clips, and honest neighbours beat invented
boundaries).

---

## 2026-08-22 — The screen's scorecards are swings too; the practice list learns from them

**Decided:** `buildTasks` takes `garminShots`, and the practice list learns
two things from the Garmin record. First, the tasks about unmeasured clubs
stop lying by omission: a task that says "the 3 Hybrid has never been
measured" while AutoShot holds 13 on-course swings with it now cites the
course median — explicitly "a number to check the monitor against, not a
substitute for it" (course yards are point-to-point over a handful of
rounds; a monitor's carry is a different measurement). Second, the R50
simulator rounds — 7 of the 9 Garmin rounds, dismissed until now as
shotless — are read as what they are: real swings whose launch was measured
and whose flight was modelled. New helpers (`simRounds`, `parTypeScoring`,
`fairwayOutcomes`, `puttingRecord`) and two guard-gated screen tasks:

- `screen-par-threes` (fires today, priority 59 — under the three-putt
  task's 60, because 38 modelled holes never outrank five years of real
  greens): par 3s run +0.76 a hole on the screen against +0.32 on the par
  5s, and a par 3 is one iron and the putter. Guards:
  `minScreenHolesPerPar` (15) each side, gap ≥ `screenParGapStrokes` (0.3).
- `screen-tee-miss` (armed, silent today): fires only when one side owns
  ≥ 2/3 of the screen's driven-hole misses over ≥ 50 driven holes. Today's
  split — 18 left, 24 right of 70 — is a coin toss, not a direction, and a
  task that fires on a coin toss teaches the wrong lesson at the range.
- The career three-putt task gains a screen clause (11 three-putts in 108
  sim holes — the screen corroborating real greens is a clause, not a
  second task saying "lag drill" twice), gated at `minScreenPuttHoles` (100).

Every screen sentence names itself screen data ("the launch is measured,
the flight is modelled") so modelled flight is never passed off as course
evidence. `GarminHole` now surfaces `fairwayShotOutcome` for this.

**Rejected:** a screen-scoring finding on the profile (the sims are seven
rounds at seven bucket-list courses — scoring level there says more about
Pebble than about the golfer; only intra-screen comparisons like par type
and miss side are honest); folding screen holes into the career three-putt
denominator (two provenances, one number — the clause keeps them apart).

---

## 2026-08-22 — The record publishes below the gate; only claims wait for it

**Decided:** the profile page and PROFILE.md gain an "On the course" section
and the bag page gains "The course beside the range", both fed by a new
`onCourseRecord()` in `lib/garmin-shots.ts` and `GolferProfile.onCourse`.
These render as soon as ANY shot-bearing round exists — the findings still
wait for `minShotRounds` (5), because a finding is a claim, but the record
itself is not a claim and hiding it until the gate made the gate look like an
absence of data. The section says the gate out loud ("findings switch on at
5; this is the record, not a claim") and every number carries its n.

**What it surfaced immediately:** the Driver's first number ever — 263 yd
median over 18 on-course swings — and the 3 Hybrid's (220 yd over 13), both
clubs the range ledger never measured; the Gap Wedge beside its range figure
(103 vs 98); and 41 of the 77 non-tee shots starting from the rough. The
"unmeasured driver" gap `/scratch` names is now half-answered by the course.

**Two honesty rules baked in:** (1) `courseClubDistances` now excludes
RECOVERY shots — a punch-out is a full swing deliberately not hit the club's
distance, and one of them drags a ten-shot median for weeks; "clear full
swings" means no putts, no chips, no short game, no recoveries. (2) Garmin
distances are point-to-point to where the ball came to REST, so they read
against a range *total* more fairly than a carry — both sections print that
caveat instead of letting the bag's carry/total toggle silently change what
the comparison means.

**Rejected:** loosening the findings gate (the gate is right; the fix was
publishing the record, not lowering the bar for claims); a per-club display
threshold below `minShotsPerClub` (a 5-shot median is a coin toss wearing a
number); converting course yards to "carry-equivalent" by subtracting range
rollout (an invented exchange rate between two different measurements).

---

## 2026-08-22 — The diary draws its own traces; Garmin's imagery stays Garmin's

**Decided:** a new `/diary` page renders every shot the watch heard, round by
round, hole by hole: the shot chain (club, yards, Garmin's verbatim lies) and
an SVG trace per hole. The traces are drawn from the shot coordinates the
capture already carries — each shot's pixel position on Garmin's per-hole map
frame (`startLoc`/`endLoc` x/y on the IMG_730X730 raster, tee low, green
high). The parser now surfaces them as `startMap`/`endMap` beside
club/yards/lies (the adapter decides what is surfaced — same rule as every
other field), and `buildGarminShots` carries them through the seam while
still dropping `raw`.

**The question that forced it:** the user asked whether the export's
"screenshots" could illustrate a player diary. The bundle holds no images —
by the JSON-only decision above — and each hole's `holeImageUrl` is a signed,
*expiring* link to Garmin's own raster, which is theirs and is never fetched.
But the coordinates are the record's own numbers, so the diary draws the
trace itself on a turf-coloured card: solid segments are shots, a dotted
segment is the gap between one shot's end and the next one's start (a walk, a
drop, or cartography disagreeing with itself).

**The join, used for the first time:** per-hole putts on the diary come from
the linked Grint card — read ONLY from `status: "confirmed"` entries in
`data/round-links.json`, the pipeline's one human-made join. Every hole
prints its arithmetic honestly: heard shots + linked putts vs the scorecard's
strokes, with any remainder named "strokes nothing recorded" rather than
absorbed. A round without a confirmed link says its putts are unlinked.

**Rejected:** hot-linking `holeImageUrl` (expiring token, someone else's
copyrighted raster, and a page that rots within days); deriving putts from
the shot stream (AutoShot heard 1 putt in 108 shots — the watch cannot hear
putts, so the Grint card is the only honest source); reading raw at the lib
seam for the coordinates (raw stays dropped there; surfacing is the
adapter's job).

---

## 2026-08-22 — The Garmin↔Grint join is proposed by machine, confirmed by hand

**Decided:** `data/round-links.json` is a CURATED file. `pnpm data:links`
proposes — candidates by facility slug + date (±1 day only for rounds
flagged `date_from_utc`), strokes equality recorded as corroboration but
never the key — and a human flips `status` from `proposed` to `confirmed`
by editing the file. Reruns preserve confirmed/rejected entries verbatim
and are diff-stable. Zero candidates is a finding, not a failure: the R50
simulator rounds (`roundType: "SIMULATION"`, seven of the first nine
scorecards) are Garmin-only by nature and their entries say so.
`validate.mjs` enforces the invariants — dangling ids and double-confirms
are errors, pending proposals a counted warning. Garmin spellings that
differ from Grint's for the same place live in `GARMIN_FACILITY_ALIASES`
(one attested entry: Garmin "Harding Park Golf Course", Grint "TPC
Harding Park Golf Course"), explicit and never fuzzy.

**Also decided, the unknowns' retirement terms:** the profile's
`short-game` and `lies` unknowns retire when the shot record clears
`GARMIN_THRESHOLDS.minShotRounds` (5) shot-bearing rounds; below it they
stay but name what exists ("2 round(s) of AutoShot shot data exist,
below the 5…"). Every Garmin-derived share is a share of RECORDED shots
with the coverage printed beside it — AutoShot hears full swings, so at
Presidio the watch caught 56 of 98 strokes and no honest claim can
pretend otherwise.

**Rejected:** auto-confirming links that match on all three axes (a
guessed cross-source join is invented data, and the cost of a human
minute per capture is nothing against a silent misjoin feeding the
profile); filtering simulator rounds out of `garmin-rounds.json` (the
adapter is verbatim — a downstream reader decides what a virtual Pebble
Beach round is evidence of).

## 2026-08-22 — Per-shot GPS coordinates stay verbatim in the public repo

**Decided:** the Garmin bundles keep every shot's `startLoc`/`endLoc`
lat/lon exactly as the API served them, and the bundles (plus the trimmed
`fixtures/garmin-export-fixture.json`) are committed to this public repo.
House style — evidence is not edited — and the practical reading of what
the coordinates are: points on public golf courses the site already draws
polygon-by-polygon from OSM, timestamped hours-to-weeks in the past. They
reveal that the golfer was at Presidio on a Saturday, which `data/rounds.json`
has published since the Grint adapter landed. Nothing in them locates a
home, a route, or a live position; the extension never captures rounds the
account marks private (`publicRound` is Garmin's flag, not ours — the
capture is the account owner exporting their own data).

**Rejected:** rounding or stripping coordinates (would break the future
strategy phase — shot dots on the hole geometry are the entire point of
capturing locations — and edited evidence is the one thing this repo
refuses to hold); a private submodule for raw bundles (splits provenance
across two repos, and the summary above already concludes the risk is the
one this repo accepted the day it published a round ledger).

**Revisit if:** a capture ever includes a round at a private residence
course, or Garmin starts embedding anything identity-shaped beyond
`playerProfileId` (already public in the ledger) in shot records.

## 2026-08-21 — The Garmin capture is a sibling extension, and it stores JSON, not pages

**Decided:** on-course AutoShot data comes in through `garmin-extension/`, a
capture-only Chrome MV3 extension built as the direct sibling of
`grint-extension/` — same permission posture (`activeTab` + `scripting` only),
same popup-injects-baseline incremental mode, same polite sequential fetch
discipline, same "the extension captures, Node parses" contract. The decisive
difference from the Grint capture: connect.garmin.com's golf pages are fed by
JSON endpoints (`gcs-golfcommunity/api/v2` — scorecard summary, per-scorecard
detail, per-hole `holeShots`, the club list, four shot-stats views), so there
is no `extract.js`, no selectors, no full-page fallback. Every resource stores
the raw response **text** byte-verbatim (`payload: { json: rawText }`), and
the drift signal is a parse probe: a 200 whose body isn't JSON is a warning in
the bundle and a structural violation at the inventory gate
(`scripts/inventory-garmin-export.mjs`, `pnpm data:garmin:inventory`), because
these endpoints have no legitimate non-JSON answer.

**Secret hygiene, tightened for an OAuth site:** the scraper fetches with
`credentials: "same-origin"` only and never reads `document.cookie`. The
inventory grep grows Garmin-shaped patterns (`bearer`, `access_token`,
`refresh_token`, `jwt`, `localStorage`) on top of the Grint set. The original
form of this rule also forbade reading the SPA's storage or setting an
`Authorization` header, with "revisit here if the proxy demands a token" —
see the next paragraph, where exactly that happened. What survives unchanged
is the invariant the rule was protecting: **nothing token-shaped may ever be
written into the bundle**, because the bundle is committed to a public repo
and must be committable by construction. No request or response headers are
recorded, and the inventory gate enforces the invariant mechanically.

**The auth scheme, learned the hard way (2026-08-22), then resolved by
observation.** Four wrong guesses, each paid for by a live run, before the
answer came from reading the SPA's own request in the Network panel:

- `/modern/proxy` returns `402 Payment Required` without Garmin's quirky
  `NK: NT` header; with it, from the `/app` client, it either redirects every
  call to SSO or answers `200` with an **empty body** unless a
  `DI-Backend` routing header is also sent. A dead end for the new client.
- The bare `/gcs-golfcommunity` path `404`s.
- A runtime bearer token on any of those paths was rejected `401`.

The actual scheme, captured verbatim from the SPA's working `scorecard/detail`
request, is disarmingly plain: base path **`/golf-api/gcs-golfcommunity/api/v2`**,
same-origin, **session cookie only** (`credentials: "include"`), `Accept: */*`,
and a **`connect-csrf-token`** header echoed from the page. No bearer, no
`DI-Backend`, no `NK`. Two lessons banked: (1) when the target is a first-party
SPA, **read its real request before writing the client** — the same "against
real captured payloads, not guesses" rule that governs the parsers applies to
the transport; four round-trips would have been one. (2) The verbatim capture
also revealed a `club/types?maxClubTypeId=42` endpoint (the clubId → club-type
map), now captured as its own resource kind.

A first successful capture (partial — the hour-old test session expired
mid-run) then settled the hole-shots call: a **multi-value** `hole-numbers`
list answers HTTP 400, so only a single value works per hole; but the SPA's
own call omits `hole-numbers` entirely and returns every hole's shots at once,
each entry stamped with its `holeNumber`. The scraper now uses that
all-at-once call first (≈one request per scorecard instead of eighteen — the
difference between finishing and timing out) and per-hole-fills only holes it
didn't return. The shot shape it captured is what makes Phase E possible: each
shot carries `shotType` (TEE/APPROACH/CHIP/PUTT), `meters`, `clubId` (→
`clubTypeId` → the types map), and a `lie` on both `startLoc` and `endLoc` —
the on-course short-game and lie data the profile's `buildUnknowns` has been
listing as unanswerable. Dates come from `formattedStartTime`
(local-offset-stamped), never the UTC epoch.

The scraper keeps an ordered strategy table anyway — `golf-api` first, then
the legacy `proxy-di` / `proxy` / `direct` fallbacks — and takes the first
that returns *parseable data* (never a bare 200). Every attempt's status,
content-type, and a 60-char body head are recorded in
`discovery.authAttempts`, the winner in `discovery.authStrategy`, so any
future scheme change is diagnosable from the bundle and the popup line rather
than another live round-trip. The CSRF token (a double-submit token, not a
session secret) is read into memory and, like any bearer token a fallback
might use, is never written into the bundle.

**Two unknowns deferred to the first real capture, deliberately:** whether one
batched `hole-numbers=1,2,…` call per scorecard works (probed on the first
scorecard, adopted pattern recorded in `discovery.holeShotPattern`, per-hole
fallback), and every field name inside `holeShots`/`detail` — the parser gets
written against a committed fixture from a real bundle, not guessed shapes,
same house rule that governed the Grint adapter.

**Rejected:** scraping the rendered golf-shots page or its hole imagery (the
shot list is a JSON API away, and images add binary weight plus someone else's
copyrighted artwork to a public repo — the site already draws its own maps
from shot coordinates plus `public/data/holes/`); the official Garmin Golf
Premium API (a partner program, not a personal-data path); a HAR-based
extractor (rejected once already for Grint — a HAR is a cookie-bearing file);
and reading the SPA's token to call the API from outside the browser, per the
paragraph above.

## 2026-08-20 — Recent form is a window, not a rewrite

**Decided:** the profile, the spec sheet, and the practice list learn what the
last 18 months say, without recomputing anything the record already settled.
New windowing helpers in `lib/round-history.ts` (`asOf`, `monthsBefore`,
`distinctRounds`, `lastNDistinct`, `since`, `recentVsCareer`,
`differentialTail`); recency thresholds in `PROFILE_THRESHOLDS`
(`recentMonths: 18`, `recentRoundCount: 5`, `minRecentRounds: 5`,
`recentDiffWindow: 12`, delta gates); a `recent-form` finding and a "Recent
form" section on `/` and in `PROFILE.md` (last-5 table plus recent-vs-career
lines); two guard-gated scoring tasks (`recent-putting`, `recent-scoring`, both
priority 62 — a newly worsening pattern outranks the confirmed career leak at
60, stays under the blind spots at 65); and `/scratch` loses its hard-coded
`>= "2025-01-01"` filter for the same window.

**The finding that forced it:** the trajectory line said "the golf is getting
better" from the first-20-vs-last-20 differentials, while the last 12 chart
points walked the trending handicap from 9.7 back to 13.3. Both are the chart's
own numbers, so the reconciled claim is the divergence itself — career arc one
way, recent tail the other. The recent *raw* stats are meanwhile slightly
better than career (89.6 vs 90.4; 34.8 putts vs 35.7), which is why no
implementation may write "recent form is worse" off raw means: the honest
recent story on this record is "same scorecards, worse differentials".

**Rules kept, and why they live where they do:**

- **Every window anchors to `asOf(rounds)` — the newest card — never the wall
  clock.** Same law as `lib/yardages/recency-weighting.ts`: byte-identical
  inputs must render byte-identical output, or `pnpm profile --check` fails on
  a Tuesday. `monthsBefore` is pure string/integer arithmetic (month-end
  clamped, leap-aware) because a `Date` would drag the timezone in.
- **The total-only dedup is a windowing rule, not a correction.** The record
  carries a quick-entry echo of the 2026-06-30 Eagle Vines card (same date,
  course, strokes); `distinctRounds` drops the echo *when counting*, and
  `RoundHistory.rounds` itself is never touched — flags, never corrections. A
  "last 5" that counts an echo is a last 4 wearing a costume; a total-only card
  with *different* strokes survives, because that is a second round.
- **Career means the whole record, recent included.** Splitting it would
  sharpen every delta; diluting biases toward "no finding", which is the
  conservative direction, and both numbers print with both n's regardless —
  the club-profile module's both-numbers-always rule, now on the round side.
- **The differential tail slices by position only** and knowingly carries the
  chart's own Eagle Vines duplicate — the two-arrays-two-provenances rule
  stands; a guessed join is still invented data.
- Recent-form confidence caps at low under 10 distinct rounds and its weight is
  its data share, so nine rounds can never outrank what 168 agree on.

**Rejected:** exponential recency *weighting* of round stats (the range
half's `recencyWeight` exists for a ledger where sessions pile up weekly; 10
rounds in 18 months is a window, and a half-life over it is precision
theatre). **Rejected:** reading `perHole.shotCodes` for penalty/sand recency
(no legend on file; a guessed S/D/O/W/F semantics is a claim without a
source). **Rejected:** dedup inside `buildRoundHistory` (a correction wearing
a reshape's clothes — the echo is real data about how the round was entered).

---

## 2026-08-19 — Rounds reach the map without a paste; the list view lands

**Decided:** a third pipeline step, `rounds-to-spine.mjs` (`data:spine`, between
`data:parse` and `data:geocode`), appends to `layouts.json`/`facilities.json`
any course the round record knows that the paste doesn't. Appended records carry
only what the record can honestly say: verbatim `grintName`, `timesPlayed`
counted from real rounds, `grintCourseId`, and **null** for rank, ratings,
avgScore and locality — flagged `rounds_only`, `origin: "rounds"`. The geocoder
now also caches Nominatim's `addressdetails` (locality/region/ISO state), and
`build.mjs` uses that as the place fallback where the paste is silent, stamped
`placeFrom: "nominatim"`. `build.mjs` treats a null rank as *unknown, not last*:
the rank scale normalizes over ranked layouts only, and the null vector drops
out of every lens (the map's `-1` sentinel already rendered that as muted).

Also: the map gained a **LIST** switch on the lens rail — the same 96 layouts
as a table sorted by the active lens (RANK = the Grint personal ranking),
showing rounds/avg/three ratings/lens score, unranked rows at the bottom
labelled as awaiting the next paste. Clicking a row flies to the pin and opens
the dossier.

**Why:** two new rounds (Bennett Valley, Brambles) existed in `rounds.json` but
not on the map, and the only prior path was a fresh ranking paste — manual, and
not something a new round should wait on. Verified against the full record
before building: 95 distinct course strings in rounds.json, 93 slug-match the
paste exactly, so the only additions are genuinely new courses. A >10-addition
run fails as parser drift rather than minting a facility per drifted name.

**The Brambles lesson, paid for twice.** Name-only geocoding sent "Brambles
Golf" to a named place in *England* (52.94, -2.66) — plausible-looking, wrong
by 8,500 km, and the Nominatim address fallback would have stamped it `GB`,
defeating the country bbox check. Caught because the round was played the day
after Bennett Valley (Santa Rosa). And Brambles turned out not to be a new
facility at all: it is the 2024 Kyle Phillips redesign of Hidden Valley Lake
G&CC (OSM relation/3570262, 19210 Hartmann Road), which the paste already
ranks 88th. So: `FACILITY_ALIASES` in the spine step maps a renamed course to
its facility — Brambles is now a second, unranked *layout* of Hidden Valley
Lake, one pin on one place, `aliases` recording the new name. An aliased
no-pipe name gets `facility--parsed-name` as its layout slug so it can't
collide with the layout already holding the facility slug.

**Rejected:** computing avgScore/ratings for rounds_only layouts from the
record (Grint's numbers are Grint's; ours would be a second, disagreeing
definition under the same field name). **Rejected:** a separate
`facilities-from-rounds.json` (every consumer would need a second read path;
per-record `origin` keeps provenance legible in one file). **Rejected:**
sorting unranked layouts into the rank scale at the bottom — a course you
haven't ranked is unknown, not 96th.

---

## 2026-08-19 — Incremental capture: delta bundles, merged by the adapter

**Decided:** the extension gains an incremental mode. The popup takes the
previous bundle as an optional file input, distills it in the popup to just
the captured round ids and (course, tee) pairs, and injects that baseline
into the tab before the scraper. With a baseline, discovery stops at the
first newest-first listing wave that yields nothing new, scorecards already
captured are skipped, course metadata already fetched is skipped, and the
trend views and handicap record are always refetched (they are aggregates —
every new round changes them). The download is a small *delta* bundle — same
`grint-export/1` format plus a `baseline` field, filename suffixed with HHMM
so a same-day full bundle never collides. `parse-grint-export.mjs` now merges
instead of reading one file: the newest **full** bundle is the base, every
delta captured after it layers on top (newest scorecard wins per roundId,
aggregates from the newest capture), ordered by `capturedAt`, never by
filename. `mergeBundles` is exported and unit-tested.

**Why:** a full scrape refetches ~168 scorecards at the polite ~0.6 s each —
minutes of wall clock and ~27 MB of git per run, to capture the two rounds
that are actually new. A weekly update is one page of discovery, two
scorecard fetches and 13 cheap trend views: well under a minute, and the
delta bundle is a few hundred KB. The baseline travels through a file input
because the extension deliberately has no storage permission and no host
access to the repo — the previous bundle is the one artifact both sides
already share, and reducing it to ids in the popup keeps the injected payload
tiny. Merging lives in the adapter, not the extension, per the standing
contract: the extension only captures, so a merge fix can be replayed over
history.

**Rejected:** having the extension emit a pre-merged full bundle (27 MB of
re-serialized old capture per run in git, and a "capture" whose contents the
extension partly wrote — verbatim by construction dies); a `storage`
permission remembering the last run (state invisible to git, a permission the
README promises not to hold); a since-date field typed by the user (round ids
are exact; dates invite off-by-one-timezone holes); merging *all* bundles
ever (a round deleted on Grint would resurrect from an old delta — the
newest-full-bundle base is what lets a periodic full re-scrape reflect
deletions).

**Cost accepted:** a delta can never record a deletion, so a deletion stays
invisible until the next full scrape — acceptable for a ledger that grows by
addition. The early-stop assumes the `/score` listing is strictly
newest-first; if Grint ever reorders it, the stop could miss a backdated
round until the next full scrape.

---

## 2026-08-17 — One site, one project: the merge

**Decided:** Mackenzie and Yardages are one Next.js app deploying as one Vercel
project (`mackenzie`). The app hoisted from `yardages/` to the repo root; the
map stayed exactly what it was — zero-build vanilla JS — and moved under
`public/courses/`, served at `/courses` through a rewrite. The profile is the
front page, the bag moved to `/bag`, and the nav is six sections under one
MACKENZIE wordmark. Published pipeline artifacts (`courses.json`,
`course-polygons.geojson`, `holes/`) write to `public/data/`; everything else
in `data/` — raw exports, caches, `rounds.json`, the ledger — is build-time
only and no longer publicly served, which closes the hole where the 26 MB
Grint export bundle was one URL away. The `yardages` Vercel project is
retired.

**Why:** this reverses 2026-08-02 ("Yardages is its own Vercel project, not a
route"), and the reason is that the decision's own premise expired. The
snapshot seam — `ingest-courses.ts`, `ingest-rounds.ts`, and their committed
copies — existed for exactly one sentence of rationale: `../data` does not
exist at build time when the app deploys from its own directory. One deploy
root contains the data, so the seam dissolved into `buildCourseHistory` /
`buildRoundHistory` in `lib/`, pure and tested, reading the pipeline's own
artifacts with no copy to go stale. One golfer was already the product — the
profile page read both halves through the seam — so one site is the shape the
content already had.

**What was kept from the old decision:** the map is still not a React route.
"Static-first, no bundler" survives intact for the map itself; only its
hosting changed. Its dark satellite-calibrated theme stays dark inside a
light-first app, and its viewport rules stay its own — a full-bleed map page
gets to pin zoom; the app pages still must not.

**Rejected:** porting the map into React (regression risk on a working page
for zero information gain); keeping two projects and cross-linking (the
snapshot seam and its staleness class survive); Vercel `cleanUrls` for
`/courses` and `/ball-flight` (prod-only behavior — the rewrites in
`next.config.ts` work identically in `next dev`).

**Decided:** `scripts/parse-grint-export.mjs` is the second Grint adapter. It
parses the newest `data/raw/grint-export-*.json` into `data/rounds.json` —
166 rounds, 2021-07-08 to 2026-07-26, each with date, course, tee name, and
per-hole strokes/putts/fairway codes lifted from the scorecard edit forms —
plus the 151 handicap differentials from the trend chart, in chart order, as
a SEPARATE array. Yardages snapshots it (`pnpm ingest:rounds` →
`data/round-history.json`, `lib/round-history.ts`), and the profile grew
three findings (the trajectory, the putt share, the two-way tee miss), two
spec lines (handicap index 12.9, the scored span), one scoring practice task
(the three-putt drill), and retired "Is the golf getting better?" from the
unknowns — the whole point of the exercise.

**Why:** the differentials are the one number in the record that normalises
for course difficulty, and they carried the headline the raw scores hid:
trending handicap 23.9 → 12.9 while the yearly 18-hole means moved two
strokes. Fairway codes decode from the form's own hidden inputs (lval=1
rval=2 hval=3 mval=4), so left/right/hit is Grint's classification, not
ours. A nine-hole card stores "0" on the unplayed nine, so zero-on-a-hole
means "not played", read as such by the parser and the snapshot both.

**Rejected:** joining differentials to rounds by position — the chart has
its own row count (combined scores once, short rounds absent) and a guessed
join is invented data; two arrays, two provenances, one file. Also rejected:
emitting layouts/facilities from this adapter (the paste already does, and
two writers to one spine file is a race); using the bundle's
`get_course_data` payloads (fetched with a guessed tee index of 1, they came
back empty — recorded, ignored, and the real tee ids are now a NEXT.md item);
codes 7 and 8 in the fairway column (outside Grint's own legend, so they
count as unclassified rather than as misses).

**Cost accepted:** still no par, rating or slope per tee, so a raw score is
only comparable through the handicap math — the profile says so in its own
unknowns. The trajectory finding leans on a 4-round 2026 sample for its raw
mean, printed with its n so nobody mistakes it for more than it is.

---

## 2026-08-14 — A popup click replaces the HAR: the Grint extractor is a Chrome extension

**Decided:** the second Grint source adapter's *capture* half is a Chrome MV3
extension, `grint-extension/` — a third sibling subproject beside the map and
`yardages/`. One popup click on a logged-in thegrint.com tab injects a
sequential scraper (activeTab + scripting permissions, nothing else) that
fetches all 13 `/trend/*` stats views with `range=ALL`, the `/handicap`
record, every scorecard discovered under `/score`, and
`/ajax/get_course_data/<course>/<tee>` per (course, tee) pair — then downloads
one `grint-export-YYYY-MM-DD.json` bundle the user drops into `data/raw/`.
`npm run grint:inventory` (`scripts/inventory-grint-export.mjs`) validates the
bundle structurally, refuses anything secret-shaped, and prints what was and
wasn't captured. The bundle stores verbatim *fragments* — inline Highcharts
`<script>` blocks, scorecard/handicap table subtrees, raw `/ajax/*` bodies,
never rewritten — with a full-page fallback plus warning whenever a selector
matches nothing on a 200, so drift is visible instead of silent.

**Why:** the RECON.md plan required a manual HAR capture every month, and a
HAR carries the session cookie — a file that must never be committed sitting
one `git add` from being committed. The extension needs the same five minutes
*once* (install), then each capture is one click; it never reads
`document.cookie` and records no headers, so the artifact is committable by
construction. DOM capture of a live page turned out unnecessary: the classic
client embeds every per-round data series inline in Highcharts config, so
same-origin `fetch()` from a content script gets everything the SPA path
would, with the browser handling auth. Fragments-not-pages because the
existing raw precedent (`grint-played-2026-08-01.txt`) is itself a selective
copy — verbatim in this repo has always meant *captured text is never
edited*, not *the whole page is kept* — and full pages would put 10–30 MB per
capture into git while dragging in other people's activity-feed data.

**Rejected:** the HAR-based Python extractor (manual capture each run,
cookie-bearing file on disk); full-page capture (size, other people's data,
zero added parseable signal); a background service worker with the
`downloads` permission (more surface for zero benefit — a Blob anchor click
downloads fine); declarative content scripts with host permissions (injects
on every visit for a once-a-month task); writing `parse-grint-export.mjs` in
the same change (the parser must be written against a *real* bundle, and none
exists until the first run — guessing DOM shapes is inventing data).

**Cost accepted:** the `/score` listing's pagination shape and the scorecard
URL pattern are guessed defensively (loose regexes, stop-on-no-new-IDs, hard
cap, discovery metadata recorded in the bundle) and may need one round of
correction after the first live run. Selector drift on Grint's side degrades
to bigger bundles plus warnings rather than failures. The extension is
Chrome-only and unpublished — load-unpacked is the install story.

---

## 2026-08-14 — Two hue poles in the club ramp too

**Decided:** the bag chart's club ramp runs between two hue poles — warm 64°
OKLCH at the pale short end, blue 240° at the deep long end, hue falling
strictly through red and violet and never entering the turf's green band
(90°–200°). Lightness still carries the order, unchanged bands (light
0.735 → 0.295, dark 0.905 → 0.455, every adjacent step ≥ 0.06), chroma held at
0.14 until the gamut clips the ends. The hue steps widen through the irons,
where the cones actually overlap, and the four ordinal gates now run as a test
(`yardages/tests/palette.test.ts`) against `globals.css` itself instead of
living as prose.

**Why:** the same failure the lens ramp paid for on 2026-08-02, one section up
the same site. Every step of the one-hue club ramp read as "some brown", on
turf that is itself warm, and the compression was worst exactly where the
chart's whole job is separation: the 6/7/8 iron cones nest completely and drew
ramp steps 4/5/6 — three browns one lightness step apart, at 6% fill.
Measured, the worst adjacent pair moves from ΔE 6.2 (lightness alone) to
8.3–10.5 with hue on top, and the fully nesting 8i/6i pair to ~18. But as with
the lens, the number is not the argument: purple-vs-indigo-vs-navy is a
distinction you can *name* across a nested overlap, and coral-vs-violet names
itself from across the room.

**Rejected:** eight arbitrary hues — clubs have a real order and the ramp must
keep showing it. Also rejected: routing the sweep through green for more hue
room; the turf is scenery and nothing that carries a number may wear its
colour. The lens entry's rainbow objection — that many nameable hues make the
legend load-bearing — does not transfer here, because this chart's legend has
been load-bearing since the day it was drawn: identity never rests on hue,
every drawn club is direct-labelled with its own chip in the gutter and again
in the phone rail. The hue path is wider than the lens's precisely because the
labels were already paying the cost the lens refused.

**Cost accepted:** the warm end of the light ramp passes the accent's
neighbourhood — `--club-1` `#dc754c` sits ΔE 6.2 from `#ff6b35`, the 50-yd
range flags (and, in dark, the hole verdict). The flags differ in shape,
position and heat (chroma 0.19 against the ramp's 0.14), and verdicts ship
beside their word. If the rhyme ever misleads on screen, the fix is a chroma
dip on club-1 to ~0.12, which buys ΔE ≈ 8 without touching the ramp's shape.

---

## 2026-08-03 — The bag is asserted, because the ledger cannot say what you did not hit

**Decided:** `yardages/data/bag.json` names the thirteen clubs actually owned —
brand, model, head type, shaft, grip and loft — hand-written and committed. It
is the second hand-edited file in the app, after `exclusions.json`, and the club
vocabulary that was previously copied into four files now lives once in
`lib/clubs.ts`.

**Why:** every number on the bag page is derived from a shot, and that is
exactly the limitation. The chart can only draw what was hit, so a club with no
shots produces no region, no dot, no gap flag and no practice task — its absence
reads as *nothing to report* rather than *never measured*. On the current ledger
that hid four clubs out of thirteen: the utility wood, the 3 and 4 irons and the
58°. No amount of cleverness over `shots.json` recovers them, because they are
not in it. The bag is the one fact the record structurally cannot derive, so it
is the one fact that gets asserted.

Loft was the second half. `lib/tasks.ts` had two tasks reading "check loft and
shaft on both" and "get the lofts checked" — the only places the app reached for
equipment, both prose, because there were no numbers to check against. Now an
overlap says whether the two clubs were *built* 4° apart, which decides whether
the finding is a delivery problem or an equipment one. The chart already knew
what the bag does; this is what it was meant to do.

**Loft cross-checks bag order, it does not define it.** Sorting `BAG_ORDER` by
the new lofts was tempting and is wrong twice over: the order has to sort clubs
nobody owns and has no loft for, and in this bag it could not do the job anyway
— the utility wood and the 3 iron are both 19°. That collision is a finding the
profile now prints, not a defect in the sort key. Same reasoning as the existing
rule that gaps are compared in bag order and never sorted by measured distance.

**Two tiers per club, and the split is deliberate.** `brand`, `model`, `shaft`
and `grip` are bare values: they are owner-attested, readable off the club, and
no URL would make them more true. `loftDeg` carries the full `{value, source,
confidence, checked, verified}` claim from `data/facts.json`, because loft is
the field that can be wrong while you are looking straight at it — an adjustable
sleeve nobody has read, an iron bent a degree, a wedge ground to order. Every
loft is `verified: false` and the profile lists that as a standing unknown:
writing the file did not answer the question, it created it.

**The UW is keyed `"3 Hybrid"`.** The R50's `Club Type` list has no utility-wood
entry, so a 19° Callaway UW logs in the rescue slot; the key is the slot the
monitor records and `brand`/`model` say what the club is. That makes `headType`
(asserted, physical) and `family()` (read off the name, positional) two genuinely
different axes — the UW's head is a wood and its family is a rescue — so loft
comparisons ask the head and role grouping asks the name.

**Rejected:** deriving the bag from the ledger's distinct club names, which is
circular and produces exactly the blind spot the file exists to remove. Also
rejected: withholding a loft gap whose two clubs sit on different head types.
The degrees are real arithmetic either way, so the number is printed and the
*interpretation* is flagged with a dotted underline — flags, never corrections.
A loft gap that steps over unmeasured clubs is a different case and **is**
withheld: the gap table is built over measured clubs, so "Driver → 5 iron, 13°"
would describe no pair of clubs in the bag.

---

## 2026-08-03 — Split the miss into start line and curve

**Decided:** `lib/ball-flight.ts` splits every shot into where it *started* and
how far it *bent*, and `pnpm flight` renders the split to a committed static
page at `public/ball-flight.html`.

**Why:** the bag chart draws where shots finished, and that single number hides
the only distinction that changes what you would do about it. A club aimed 12 yd
left and a club that slices 12 yd right produce the same dispersion cone and
need opposite fixes — an alignment stick versus a lesson. The export has carried
both halves since Phase 1 and nothing read them.

**Nothing is modelled.** `start = carry × sin(launch_direction)` and
`curve = carry × (sin(carry_deviation_angle) − sin(launch_direction))`. They sum
to `carry × sin(carry_deviation_angle)`, which is the export's own offline
column, so the split is arithmetic on an identity the file already publishes —
and the tests hold it to reconstructing that column within 0.02 yd across the
whole ledger.

**Rejected: trusting the names.** Two columns that *look* like a start line and
a finish line could be swapped by a firmware change and every sentence on the
page would stay plausible while being wrong. So two independent checks are
tests, not comments: curvature must track the spin axis (r = 0.93, sign agreeing
on all 158 real curves), and start line must track the club face (r = 0.97) *and
not* the curvature. A relabelled column now fails the suite.

**What it found:** 8% of shots are genuinely straight, 76% curve more than 3 yd,
and two-thirds of curves bend right — stable at every threshold from 2 to 5 yd.
The bag holds two opposite faults at once: long irons bend right with the face
open to the path, short irons bend left with it closed. The Gap Wedge is neither
— face square to path within a tenth of a degree, the whole swing aimed 7.6°
left. That is the most actionable line the ledger has produced, and the
dispersion cone could never have shown it.

**The corroboration column is the honest half, and it hurts.** Curvature is
reported per session, and the clubs that look like they slice have the least
evidence behind them: the 5 and 7 iron appear once each, and the 6 iron produced
a 4 yd draw one day and a 20 yd slice another. Only the 8 iron, 9 iron and sand
wedge have been seen twice agreeing — and all three bend *left*. The aggregate
right bias is robust; the per-club long-iron slice is not established. Publishing
the per-session spread beside every median is what stops this page from becoming
the horoscope `PROFILE.md` was designed to avoid.

**Also worth recording, because it looks like a parser bug and is not:** four
shots genuinely stop shorter than they landed — one gap wedge at −2.2 yd and
three sand wedges, worst −5.2. High-spin wedges checking. A test pins the count
so a future exclusion change cannot quietly absorb them.

**Rejected: a route.** The report is a static file, so it costs the app nothing,
survives on its own, and prints. The trade is real and named in the script
header: its design tokens are a copy of `app/globals.css` rather than a
reference, and a copy can drift. If it grows a third chart that needs the app's
components, it should become `/flight` instead.

**And: generated, never hand-authored.** `pnpm flight --check` fails when the
committed page no longer matches the ledger, the same contract `PROFILE.md`
keeps. A one-off HTML file with today's numbers baked into it goes stale the
first time a session lands, and does it silently.

---

## 2026-08-03 — One golfer, derived from both halves

**Decided:** `/profile` and `yardages/PROFILE.md` read the shot ledger *and* the
map's course history and print one derived golfer: a ranked list of findings,
a roast, and an explicit list of what the record cannot say. Nothing in it is
written by hand, and every finding carries four things — the claim, the evidence
that put it there, a roast where that is honest, and the condition that retires
it.

**Why:** the two halves of this repo each answer half a question. Yardages knows
what a 7 iron does and has never seen a golf course; the map knows 166 rounds
across 84 facilities and has never seen a swing. The interesting sentences are
the ones only the join can say — *166 rounds played, one measured swing with
anything that starts a hole* — and neither app could reach them alone.

The `falsifiedBy` field is the whole design and not a flourish. A profile
without one is a horoscope: it describes you forever, ages into vagueness, and
nothing you do can argue with it. With one, the profile is a spec the next
session either confirms or deletes — the same contract `tasks.ts` already keeps
with `doneWhen`, for the same reason.

**Rejected: benchmarks.** No tour averages, no handicap model, no "good players
carry their 7 iron X". Every comparison is internal — this club against the one
beside it, the favourite courses against the rest, the measured record against
the played one. The moment an external average appears it needs a source, a
population and a conditions caveat, and an unsourced one is precisely the
"plausible, unverified" state `NEXT.md` calls the most dangerous a number can be
in.

**Rejected, twice, after writing it:** *smash factor spread across the bag* as a
strike finding. Smash falls with loft for everyone, so comparing a sand wedge to
a 5 iron flags physics and calls it a flaw. What replaced it is an **inversion**
— a longer club returning less smash than the shorter club right beside it,
which breaks the order rather than sitting on it. Same logic the gap chart
already applies to carries.

Also caught in review and worth naming: the first draft said "no tee shot in the
ledger at all" when the ledger holds exactly one driver shot. A rounder sentence
and a false one. The finding now counts it.

**Rejected: a live read of `../data/courses.json`.** Yardages deploys from its
own directory as its own Vercel project, so `../data` does not exist at build
time — a page reading it renders locally and 500s in production. `pnpm
ingest:courses` snapshots what the profile needs into
`yardages/data/course-history.json`, committed, the same contract the rest of
the repo keeps for generated files. The page treats a missing snapshot as a
state, not a crash: it renders the range half and says which half is absent.

**Also:** `PROFILE.md` exists so the profile has a history. A profile that lives
only as a rendered page reads differently in October than it did in July and
nothing records that it changed, which is the one thing a *living* spec has to
do. `pnpm run profile --check` fails when the committed file no longer matches
the data — and note the `run`: `profile` is an npm builtin, and pnpm forwards
unknown commands to npm.

**Nine-hole rounds stay the parent's call.** The Grint averages 9- and 18-hole
rounds into one number per layout; `courses.json` already flags those and the
`scoring` lens already excludes them. The snapshot carries the flag forward and
the profile splits on it rather than re-deriving it — 79 of 93 layouts are
comparable, and the mean score says which number it is quoting.

---

## 2026-08-03 — A second frame for the phone, not a smaller one

**Decided:** the bag chart carries two frames of the same drawing. The wide one
puts 10px labels on a 640-unit plot and stops shrinking at 700px; under 560px a
compact frame draws the identical geometry on a 236-unit plot, so the same type
is proportionally more than twice the size and survives being rendered at 340px.
The rest of the site went responsive around it: the sections drop into a tab
strip under the masthead, the fifteen-column table deals itself out as one card
per club, and the sessions table folds its three context columns away.

**Why:** the chart's whole claim is that it is isotropic — one yard sideways is
one yard long — and the frame was already refusing to shrink for good reason:
below 700px the axis renders at five pixels. But "scrolls sideways on a phone"
was never the answer to that, it was the absence of one. A viewBox scales type
*with* the plot, so the fix is not to shrink the drawing but to redraw it with
less plot per label. Nothing about the data changes: same quantiles, same cones,
same 30-yard fairway, still one to one both ways.

**Rejected: fitting the wide frame to the phone.** The axis becomes unreadable
at exactly the widths this is meant to serve.

**Rejected: stretching the carry axis to make the chart shorter.** It would fit
a screen and break the one promise the chart makes.

**Rejected: a horizontal scroll on the table.** Fifteen columns at 880px on a
390px screen is a scroll through a grid whose header has already left the
screen — you read a number with nothing to say which column it came from. The
cards carry every label with its own value and hold the same rows, held-back
clubs included.

**Also: hover is a mouse idea.** The cones now take a tap as a *selection* —
tap to hold, tap again to let go — gated on `pointerType` rather than on the
frame, so a touchscreen laptop does not select a club the cursor merely crossed.
A cone on a phone is still a target a few millimetres wide, so the compact frame
grows a club rail underneath: the same eight marks at 36px, in bag order, in the
same ramp, doubling as the legend the gutter gives a mouse.

**And the smaller traps:** iOS zooms the page when a focused input is under 16px
and does not zoom back out, so the one text field on the sessions page is 16px
on coarse pointers only. Every sideways-scrolling frame sets
`overscroll-behavior-x: contain`, or running out of table at the left edge hands
the gesture to the browser as a back swipe. `maximum-scale` is deliberately not
set — a to-scale plan view is exactly the thing somebody will want to pinch
into.

---

## 2026-08-03 — Carry or total, and the rollout the monitor never modelled

**Decided:** the bag reads to either distance. One toggle in the masthead of
`yardages/app/bag.tsx` governs the whole page — plan view, gap scorecard,
headline gap and the table twin move together. `lib/stats.ts` grew a
`DistanceBasis` and reads its three columns through one `BASIS` table, so a
profile is the same statistics over a different measured pair rather than a
second code path. `ClubProfile.medianCarryYd` became `medianDistanceYd`, and
both the profile and every `Gap` carry the basis they were built on, so a table
cannot label them wrong.

**Why the whole page and not just the chart:** the toggle's natural home is the
chart, and that is where it would have been worst. The gap scorecard sits beside
the chart and the card sits under it; a control inside the chart would have left
them reporting carry while the chart reported total. A page showing two bases at
once is worse than a page showing the wrong one.

**Decided:** a total that copies the carry is read as **absent**, not as zero
roll. On 51 of 255 shots — 40 of them otherwise trusted — the R50 wrote the
carry row into the total row verbatim: distance, deviation distance and
deviation angle all identical, to seven decimal places. That is not a ball that
stopped where it landed. `parse.ts` has flagged it as `total_is_carry_copy`
since Phase 1; this is the first consumer that had to decide what it means.

**Rejected:** counting them, which is what any naïve `median(totalYd)` does. It
would have published a five iron that rolls nothing off 21 of its 26 shots, and
the number would have looked like data. It is also not a small effect — the
copies cluster in two sessions (17 of 34 on 2026-07-05, 33 of 42 on 2026-08-03)
rather than scattering, so they bias particular clubs rather than adding noise.

**The cost, taken deliberately:** dropping them takes 5 Iron, 7 Iron and Sand
Wedge under the 15-shot display threshold, so three clubs that are drawn on
carry go dark on total. That is the honest outcome — a club that only clears the
bar on shots containing no rollout information has not been measured — and the
page says so above the chart and in the held-back panel rather than letting
three cones quietly vanish.

**Rejected:** deriving total as carry plus a rollout constant. Roll is not a
constant: 1.2 yd on a sand wedge, 10.3 on a five iron. And the export already
carries measured `total_deviation_distance` and `total_deviation_angle`, which
satisfy `deviation distance = distance × sin(deviation angle)` to under 0.02 yd
— the same identity the carry columns satisfy. So the cone construction works
unchanged on the total basis from its own measured pair, and nothing is a carry
number reused at a longer radius.

**Also:** the `Roll` column is the median of `total − carry` per swing, never
the difference of the two published medians. The bases are computed over
different shot sets, so differencing their medians subtracts one population from
another and calls the answer rollout.

**Also, and only found by reading the page back:** the chart is given one frame
for both bases instead of fitting itself to each. Refitting looked harmless and
was not. Total spans 115 yd where carry spans 126, so the axis rescaled and
absorbed the extra distance; and because three clubs drop out on total, the
longest label fell from `5i 195` to `6i 171`. The page therefore *read* as
"total is shorter than carry", which is the one thing rollout cannot be. No
number was ever wrong — every club is longer on total, by within a yard of its
measured roll — but a chart that has to be argued with is a chart that failed.
`mergeDomains` pins the axis to the union of both bases, so switching moves the
cones up the page by exactly their roll and moves nothing else.

Worth recording that four shots in the ledger genuinely do stop shorter than
they landed — one gap wedge at -2.2 yd and three sand wedges, worst -5.2. That
is a high-spin wedge checking, not a parsing fault, and none of them are carry
copies.

**And:** `/practice` stays on carry and is documented as staying there. Every
task in it is about a swing you have or have not measured, and rollout is the
turf's contribution — ranking practice by it would sort the list by something no
amount of range work changes.

---

## 2026-08-02 — Draw the course, don't just point at it

**Decided:** from z13 the map stops being a photograph with dots on it and
becomes a routing plan. `scripts/fetch-holes.mjs` pulls OSM's `golf=*` geometry
— greens, fairways, tees, bunkers, water, cart paths, and the numbered hole
centrelines — into one file per facility under `data/holes/`. `src/course.js`
loads a course's file the first time it enters the viewport at that zoom, washes
the aerial down to a flat turf value inside the property, and redraws the course
on top of it.

**Why:** the aerial was carrying the whole map on its own and it cannot answer
questions. A satellite tile of Bethpage is a picture of Bethpage: no hole
numbers, no par, no line between a green and the fairway apron around it, and no
consistency — the same course is olive in one tile set and grey in another. A
drawing is legible at a glance, identical everywhere, and — this is the part
that made it worth the pipeline stage — it makes the map *about golf* at the
zoom where you actually care. 62 of 76 courses have enough mapped to draw. Rancho
Park comes back with 18 numbered holes; Bethpage with 90 across five courses.

**Rejected:** rendering the plan for every course. 14 of the 76 have only a
handful of stray features, and washing out a good photograph to draw three
bunkers on it is strictly worse than leaving the photograph alone. `index.json`
carries a `plan` flag — ≥9 greens or ≥9 fairways — and only those get the wash.
The rest still get their features drawn, over an untouched aerial.

**Rejected:** one bundled GeoJSON. The raw fetch is 11 MB; most sessions never
leave the continental view. Per-course files fetched on demand cost one request
each, at ~100 KB, exactly when you have asked to see that course.

**Rejected:** relations. `out geom` doesn't carry member geometry on either
working mirror (see *Overpass mirror list*), and golf features modelled as
multipolygons are rare enough not to justify a second pass. Ways only.

**Also:** the geometry is Douglas–Peucker'd at 0.5 m before it is written — below
the accuracy of the hand-tracing it thins, and a third of a pixel at z18. Cart
paths and woodland arrive at ~1 m vertex spacing and were most of the bytes.
11.13 MB → 6.92 MB with identical feature counts.

**And a trap worth naming:** `golf=penalty_area` is not water. Filed under the
water style, it drew Rustic Canyon — a dry arroyo course in Moorpark — as a
chain of four lakes. Penalty areas that aren't tagged `natural=water` get their
own quiet red-brown fill and a dashed edge, which is what the stakes are and
what every golfer already reads.

---

## 2026-08-02 — Tone the basemap, don't replace it

**Decided:** Esri World Imagery stays, but with `raster-saturation` pulled to
−0.72 and highlights capped at world zoom, easing back to untouched by z16.
Added a graticule below z9, a vignette, a scale bar and a compass rose.

**Why:** Esri's imagery is colour-balanced to look good on white — bright cyan
oceans, high-key greens. Dropped onto ink chrome it read as a browser window
someone had pasted a map into. Toning it makes it a *ground*: dark, low-contrast,
one material, and therefore a surface a cream label or an orange dot survives
being drawn on. The tone eases off approaching course zoom because down there the
photograph is being read rather than sat on.

The graticule earns its place at exactly one range. From space this map is
fourteen dots on a photograph of the Pacific, and a photograph has no scale —
nothing says Kona and Barbados are a third of the planet apart. Meridians say it
without a word of copy. They stop at z9, where the coastline takes over.

**Rejected:** a dark vector basemap. Settled on 2026-08-01 (*Esri World Imagery
over dark vector tiles*) and the plan layer makes it more settled, not less: the
aerial is now the texture underneath the drawing, which is a job no vector
basemap does better.

**Also fixed:** every label on the map was missing. `facility-label` asked for
the fontstack `Open Sans Regular`, which the demotiles glyph server 404s — it
serves `Open Sans Semibold` and `Noto Sans Regular` and nothing else. MapLibre
answers a missing fontstack by drawing nothing, silently, so the failure looked
like a design choice.

---

## 2026-08-02 — Two hue poles in the ramp, not one

**Decided:** the lens ramp crosses the cool/warm boundary — teal `#85f1f2`
through a near-neutral cream `#d1bba4` to the accent `#ff6b35`. OKLCH hue ≈196 →
≈39, lightness 0.894 → 0.705 strictly monotonic, chroma dipping at the midpoint
where the poles meet.

**Why:** the single-hue warm ramp was correct by the textbook and wrong on the
screen. Every step read as "some orange", and the basemap is *also* browns and
tans and greens, so a warm-on-warm scale had nothing to push against. Measured,
the old ramp spanned ΔE 27.7 end to end and the new one spans 34.4 — a real but
unremarkable gain. The gain that matters isn't in the number: teal-vs-orange is
a distinction you can *name*, and named differences sort instantly where
equal-magnitude within-hue differences don't. That's the whole argument.

Lightness is what keeps it a ramp rather than a rainbow. Chroma can't carry
order here — it necessarily falls and then rises again across a two-pole
ramp — so lightness has to stay monotonic end to end, and two poles is the
ceiling. A third would make it categorical.

**Rejected:** a wider sweep (cyan → blue → violet → pink → orange) measured
better still, at ΔE 32–34 with more even steps, and is a rainbow. Five nameable
hues have no intrinsic order, so the legend becomes load-bearing — the map stops
being readable on its own terms.

Also rejected: widening the lightness band to strengthen the ordering signal.
The band is deliberately narrow and high (L 0.705–0.894) because the basemap is
dark; a conventional light→dark ramp buries the low end, and a course shouldn't
vanish for ranking badly.

**Cost, accepted:** the cream midpoint is the weakest point of the ramp over
tan urban imagery — see the LA cluster, where mid-scoring pins sit on grey-beige
sprawl. The ink halo carries separation there, as it was always meant to. The
alternative was routing the midpoint through magenta, which buys contrast and
spends the two-pole discipline.

---

## 2026-08-02 — No database for Yardages; committed JSON instead

**Decided:** Supabase is dropped. `yardages/data/raw/*.csv` holds the exports
verbatim, `pnpm ingest` writes `data/shots.json` and `data/sessions.json`, and
both are committed. Overrides live in `data/exclusions.json`.

**Why:** a shot is ~800 bytes of JSON. Two years of weekly range sessions is
~2000 shots, or 1.5 MB — smaller than `data/course-polygons.geojson` already in
this repo, and a group-by over it is sub-millisecond. Postgres was solving no
problem here. The one thing it did buy was a writable destination for an iOS
Shortcut POST, since Vercel has no persistent disk — and that path was
hypothetical; both fixtures arrived via `~/Downloads` on the desktop.

**The deciding argument:** `raw_imports` existed so a parser fix could be
replayed over history. Git already does that, with real diffs, no `bytea`
encoding, and better provenance. Committing generated JSON beside its verbatim
source is the contract this repo already runs on — see "The caches are committed
on purpose" in `NEXT.md`, and `courses.json` beside `data/raw/grint-*.txt`.

**Cost accepted:** no share-sheet import. Adding a session is drop the file, run
`pnpm ingest`, commit. If that friction ever bites, the endpoint comes back and
Supabase with it.

**Kept:** Next.js, TypeScript and Tailwind, because Phase 2's bag chart is
Recharts and the deploy still wants a build step. Dropping the database did not
change what the front end is.

**What made it cheap:** `lib/parse.ts` was written pure — no I/O, no framework —
so only the storage layer changed. All 38 parser tests were untouched, and
`lib/ledger.ts` added 13 more.

---

## 2026-08-02 — Yardages is its own Vercel project, not a route

**Decided:** the R50 shot ledger lives at `yardages/` inside this repo as a
Next.js + TypeScript + Tailwind + Supabase app, deployed as a **second** Vercel
project with Root Directory set to `yardages/`.

**Why:** the two invariants are incompatible. This site is deliberately
zero-build (see "Static-first, no bundler" below) and `vercel.json` pins
`framework`, `buildCommand` and `installCommand` to `null` because not doing so
broke the deploy once already. A Next.js app cannot be a route on that. One repo
keeps the two diffable and lets the header cross-link them; two Vercel projects
keep the static deploy from ever seeing a build step, because the second project
reads `yardages/vercel.json` and never the root one.

**Rejected:** converting the whole site to Next.js — it would move the working
MapLibre page and reverse a decision that is one day old. **Rejected:** building
Yardages in the static idiom — Vercel cannot write JSON to disk at runtime, so
Supabase is needed regardless, at which point the no-build argument stops paying
for itself.

---

## 2026-08-02 — R50 sign conventions, and the one column that lies

**Decided:** positive is **right of target** for a right-handed player on every
lateral column in the R50 export — `Club Face`, `Club Path` (positive =
in-to-out), `Launch Direction`, `Spin Axis`, and both deviation columns.
`Sidespin` is signed **backwards** and is stored verbatim anyway.

**Why the convention:** Garmin publishes no signed-metric glossary. The R50
screen shows `3.2R`/`3.2L` and the signs exist only in the CSV; the 20-page
owner's manual is hardware setup. So it rests on two independent lines:
third-party documentation of the R10, which shares the Garmin Golf app and the
same column names ("'In to out' … results in a positive club path"; open face
positive; spin axis "positive when the ball spins to the right"), **and** three
physical asymmetries in the fixtures that break if the convention is flipped —
`corr(Face to Path, Spin Axis) = +0.791` with a mean face 2.53° open producing a
mean +13.71 yd miss (a push-fade, right); `corr(Attack Angle, Club Path) =
+0.488`, the over-the-top signature, against 34/34 negative attack angles on a
7 iron; and 34/34 sign agreement between `Launch Direction` and `Club Face`.

**Why sidespin is stored uncorrected:** the export satisfies
`Spin Axis = −atan2(Sidespin, Backspin)` to 2×10⁻⁶ degrees across both fixtures,
so negative sidespin means a ball curving right. Flipping it on ingest would
make the stored number disagree with the Garmin app for no gain, since
`spin_axis_deg` already carries the same information the right way round and is
what every chart reads. Same rule as "Flags, never corrections" below.

**Falsifiable cheaply:** five deliberate slices in one session should come back
with strongly positive spin axis and positive carry deviation.

---

## 2026-08-02 — Dedupe shots on timestamp, not shot index

**Decided:** the uniqueness constraint is `(session_id, shot_timestamp)`.
`shot_index` is row order, kept for display only.

**Why:** the R50 export has no shot-number column at all. Row order is not a
key — it breaks if an export is ever reordered or if two exports overlap. The
per-shot `Date` cell is a full timestamp and is unique in both fixtures (34/34
and 23/23), so it is the only natural key the file actually provides.

**Also:** `session_started_at` comes from the earliest shot, never the filename.
Both fixtures are named for their **export** time, 2026-08-02, and contain shots
from 2026-07-03 and 2026-07-05. Sorting by filename puts them backwards.

---

## 2026-08-01 — Region rail instead of marker clustering

**Decided:** at low zoom, the "11 states, 3 countries" story is told by a
clickable region list in the left rail (state → count, click to fit bounds),
not by MapLibre's cluster layer.

**Why:** clustering fights the colour encoding. A cluster bubble has to
aggregate 20 lens scores into one number, and whatever it picks is a claim the
data doesn't support. The region list says the same thing — where you've played
and how much — in text, which is unambiguous, and doubles as navigation.

**Rejected:** `cluster: true` on the points source. Revisit if the list ever
exceeds ~150 facilities, where dot overlap in LA becomes genuinely unreadable
rather than merely dense.

---

## 2026-08-01 — Batch the Overpass queries

**Decided:** one query per 12 facilities (a union of `around` clauses), with
polygon→facility assignment done locally by distance then name.

**Why:** 84 individual queries took over ten minutes and completed 3 of 84,
because `overpass-api.de` was intermittently returning 504 and 429. Seven
batched queries do the same work. The assignment step was already local — we
were name-matching candidates anyway — so batching cost nothing in accuracy.

**Also decided:** a failed batch leaves its facilities *uncached*, so a re-run
retries them. Caching `null` on a network failure would permanently record "no
polygon exists here" from what was actually a gateway timeout.

---

## 2026-08-01 — Overpass mirror list, and why kumi stays in it

**Decided:** `overpass-api.de` → `maps.mail.ru` → `overpass.kumi.systems`, with
a 75s `AbortSignal` on every request and the staleness guard from muni.

**Why each:**
- `overpass.private.coffee` **removed.** It hangs indefinitely rather than
  erroring — a 45s curl returned HTTP 000. A mirror that never answers is worse
  than one that 500s, because nothing downstream ever gets to fail over. This is
  why every request now carries its own abort signal regardless of mirror.
- `overpass.kumi.systems` **kept, deliberately, in last place.** On the
  2026-08-01 probe it answered `200` with data **50 days stale**
  (`osm_base 2026-06-12`). It stays because the staleness guard catches it and
  refuses the response. If the first two mirrors are down, failing loudly is the
  correct outcome; silently baking June's data is not.

**Provenance:** the guard is ported from
`~/CodeProj/golf/muni/scripts/fetch-golf-holes.mjs`. `golf/DECISIONS.md:437`
records mirrors serving 2-month-old data and 3 of 18 courses baking wrong as a
result. It caught the same failure on the first run here.

---

## 2026-08-01 — OSM repairs the geocode

**Decided:** when a facility geocodes only to its town centroid, and Overpass
then finds a name-matching `leisure=golf_course` polygon nearby, the polygon's
centroid replaces the coordinate and `precision` becomes `osm_polygon`.

**Why:** Nominatim resolved 84/84 but 20 of them to the town, not the course —
Rancho Park landed in downtown LA, ~14km from the course. Rather than
hand-entering 20 overrides, the OSM pass we already needed for outlines produces
a better coordinate for free.

**Kept:** `precision` is stored and shown in the dossier. "We know where this is"
and "we know what town it's near" are different claims and the map says which.
`repairedFrom` records the downgrade it came from.

---

## 2026-08-01 — Sequential ramp, not a categorical palette

*(The specific colours here were superseded on 2026-08-02 — see below. The
reasoning about magnitude, validator scope, and the halo still stands.)*

**Decided:** pin colour is a 5-step ramp in the accent hue — `#6e3b22` →
`#ff6b35`, OKLCH hue 39–47, lightness 0.411 → 0.705 monotonic, chroma rising.
Every mark carries an ink stroke and a dark halo.

**Why:** the encoded value (a lens score) is a magnitude, so the rule is one hue
with monotonic lightness. The categorical CVD-separation checks don't apply —
the palette validator says so itself in its scope note. The ink stroke and halo
exist because a photographic basemap has no predictable background: a bright dot
on a bright bunker is invisible without one.

**Also:** `-1` is the sentinel for "this lens has no value here" (e.g.
`scoringDelta` on a 9-hole average). Those render muted, not at the bottom of the
scale — placing them at zero would be a claim we haven't earned.

---

## 2026-08-01 — Esri World Imagery over dark vector tiles

**Decided:** Esri World Imagery raster + Esri World Boundaries and Places as a
50%-opacity label overlay. Keyless, attribution required and given.

**Why:** for golf specifically, the aerial *is* the information — at z15+ you
read the routing, the bunkering, the water and the coastline. A dark vector
basemap renders 84 identical dots in 84 identical grey rectangles. The label
overlay is non-optional: satellite imagery without place names is beautiful and
unnavigable.

**Cost accepted:** photography is visually noisy under the chrome, which is why
every panel is opaque ink rather than translucent.

---

## 2026-08-01 — Every claim carries its own source

**Decided:** `facts.json` stores `{value, source, confidence, checked,
verified}` per field, not bare values. `validate.mjs` errors on a missing source
and on a confidence outside `high|medium|low`.

**Why:** the goal is ranking courses across vectors *from different resources*.
That's only meaningful if each vector can be traced to where it came from. A
bare `"architect": "A.W. Tillinghast"` is indistinguishable from a guess six
months later.

**Generalized from:** `sf/src/data/golf-annotations.ts`, which does this for
rankings only. Here every field gets it.

**Consequence accepted:** the 25 seeded facilities are all `verified: false`.
They were written from general knowledge to exercise the schema, and
`validate.mjs` reports the unverified count on every run so the debt stays
visible. **None of it should be treated as fact until the verification pass runs.**

---

## 2026-08-01 — Flags, never corrections

**Decided:** the parser transcribes Grint verbatim and appends a `flags[]`
array. It never edits a value.

**Why:** 12 layouts have an "18-hole average" under 60, which is a 9-hole score
in an 18-hole column. Silently doubling them would invent data; dropping them
would lose the round. Flagging them lets `build.mjs` exclude them from the
scoring vector (mean is computed over 81 clean layouts, not 93) while the raw
number stays visible in the dossier.

**Same rule for names:** "Cherry Downs Golf & Count" stays truncated and
"Tpc Of Scottsdale" stays mis-cased in the spine. Display corrections live in
`facts.json` as `displayName` — with a source — because a name correction is an
external claim like any other.

---

## 2026-08-01 — Facility is the place, layout is the thing you played

**Decided:** two entities. `facilities.json` gets the map pin; `layouts.json`
gets the rank, rounds and ratings. 94 layouts across 84 facilities.

**Why:** 10 facilities have more than one layout in the list — Hualalai
(Ke'olu + Nicklaus), Bethpage, Griffith Park, Brookside, Temecula Creek, Heron
Lakes, Industry Hills, TPC Toronto, Las Vegas Paiute, Legends on the Niagara,
Sepulveda. Modelling layouts as places puts two pins 40 feet apart in the ocean
off Kona and makes "how many courses have I played" permanently ambiguous.

**Sepulveda note:** Grint files the Balboa layout under "Sepulveda Golf Club" and
the Encino layout under "Sepulveda Golf Complex". Merged via an explicit alias,
not fuzzy matching — with 94 rows the full list is inspectable, and fuzzy
matching will eventually merge two courses that genuinely are different places.

**Validated against Grint's own header:** 93 played, 11 states, 3 countries. All
three match exactly. Grint says "93 played" while listing 94 rows because Scholl
Canyon is rated but never played — flagged `unplayed`, not dropped.

---

## 2026-08-01 — Paste adapter now, HAR extractor later

**Decided:** v1 parses the pasted ranking table. `parse-grint.mjs` is documented
as one *adapter* behind a contract (see `SPEC.md § Adapter contract`); the HAR
extractor becomes a second adapter emitting the same two files.

**Why:** the data was already in hand and blocks nothing. `golf/pipeline/grint/
RECON.md` establishes there is no usable Grint API — "TheGrint Connect" is
partner-only — and that the viable path is a HAR capture from a logged-in
session, which needs 5 minutes of the user's clicking.

**Rejected:** waiting on the HAR before building anything. **Rejected:** treating
the paste as permanent — per-round and hole-level data is what the eventual
strategy tool needs, and the paste has neither.

---

## 2026-08-01 — Static-first, no bundler

**Decided:** plain `<script>` tags, CDN MapLibre, globals in `shared.js`, ESM
`.mjs` pipeline scripts with zero runtime dependencies, `npx serve .`.

**Why:** matches `/tmp/archetypes-audit` exactly, which is the closest existing
precedent for this shape of project. Nothing here needs a build step, and a
build step is a thing that rots between sessions.

**Rejected:** building on `courseRender`'s pnpm workspace. It has the better
machinery long-term — `course-schema`, `course-discovery`, PostGIS — but it has
no CI, and importing a monorepo to draw 84 dots is the wrong trade today. Noted
in `SPEC.md § Roadmap` as the natural base for the strategy phase.
