# Handoff: atlas upgrade, Phases C to F

Read this file fully before any work. It carries the owner's standing rules, what Phases A and B delivered, and what
remains. The owner writes in Arabic: always reply in Arabic.

## The mission

Upgrade "Anatomy of Conflict" (live: https://atlasofconflict.org/) into an evidence-based geopolitical
intelligence atlas, in phases: audit, A (data integrity), B (knowledge graph and time), C (cross-layer and multi-layer
map), D (country profiles and sidebar), E (new lenses), F (performance and accessibility), then a final pull request.
A, B, C and D are done (Phase C in six batches, C1 to C6; Phase D in four, D1 to D4). **Phase D is complete. Phase E has started:
batches E1 (Defense industries), E2 (Armed conflicts over territory) and E3 (Military sites in OpenStreetMap) are
built, each with a monthly update job. Nothing is left under development. **Phase E and the removal of Languages were merged into `main` on
2026-12-09 at the owner's request (pull request #73, merge commit `dd5719b`, live on Vercel and checked there). Next
is Phase F: the owner said to open a new session and start it (see "Phase F: how to start").** Phases A to D were merged into `main` by the owner on
2026-12-09 (pull request #71, live on Vercel). After the merge the owner asked for a clearer way to present the
lenses: the lens gallery below was built and merged (pull request #72), and Languages were then removed at the owner's
request (below, not merged yet).

## Binding rules (the owner's words, still in force)

1. Never fabricate statistics, dates, relationships, links or geographic features. Anything you cannot source is
   removed or flagged `unverified` and listed in a gap report.
2. Every claim carries at least one source at claim level, not record level.
3. Classify sources: primary (treaty text, UN resolution, court ruling), official, academic, news, tertiary. Wikipedia
   may not be the only source for any figure or any relation weighted 4 or 5.
4. Keep documented (`treaty`) and analytical (`assessed`) relations distinct in data and UI.
5. Never imply causation from geographic overlap. A causal link needs its own source, otherwise it is labelled an
   analytical assessment.
6. On disputed matters, present each party's position attributed to that party.
7. This is an enhancement, not a rebuild. Preserve the architecture, all existing lenses, datasets and features. No
   unnecessary dependencies. Stay compatible with the current Vercel deployment.
8. Arabic is the primary language. Full RTL and full ar/en parity for all new content.
9. Work on a dedicated development branch. Do not push to production, merge or deploy without my approval. Do not ask
   me for screenshots or files; read the repository.
10. Do not claim a feature works unless you tested it.

Also: "Accuracy outranks depth. Do not start a phase until the previous phase passes the validator." No pull request
unless the owner explicitly asks. Work and push only on `claude/relaxed-gates-vx2v13`; `main` is production (Vercel
deploys it) and stays untouched.

## Remaining phase briefs

**C. Cross-layer.** Multi-layer engine (several lenses on the map at once); a cross-lens relation panel; a "Why here?"
panel with four tabs and an evidence drawer; the ego network (the selected entity and its neighbours) as the default
network; a path explorer (how two entities connect, through sourced links only); the year slider updates map, network,
events and relations together; the share link stores the full state (lens, layers, selection, year, filters).

**D. Country profiles and sidebar.** Extend the country profile. Five collapsible sidebar categories. Mapping agreed
for the eight lenses that do not exist yet: Defense Spending is built in D; Security Alliances, Oil and Gas, and
Industrial Supply Chains become shortcuts to existing lenses; Languages becomes a display mode of the Ethnic lens;
Separatist Movements, Military Bases and Defense Industries are shown as "under development". All of this is
built (D1 to D4).

**E. New lenses**, only where reliable data exists.

**F. Performance.** Also in F, postponed from D by the owner: fetch SIPRI's latest military spending figure per state
automatically (today `curated/military.json` is a snapshot of 2026-12-09; SIPRI publishes each April, next on
2027-04-27; keep to the latest year only, which is within SIPRI's fair-use limit). Initial load under 500 KB compressed. It is about 1.9 MB today (countries.json alone is 594 KB;
actors and drivers add 286 KB), so most data must load on demand.

**Final deliverables (with the PR, when asked):** branch name, modified files, new components and architecture notes,
implemented vs incomplete, datasets with sources and licences, gap report, test and build results, limitations.

## Phase C batches (plan sent to the owner)

Each batch is tested, committed and pushed before the next one starts.

- **C1, done.** The share link stores the full state. Format: the old token, then parameters after a question mark,
  for example `#country-IRN?l=powers&v=network&y=1980&t=1&ly=conflicts,-labels&relKinds=treaty`. `l` lens, `v` view,
  `s` a selection the token does not name, `y` year, `t=1` the map follows the year, `ly` layers switched from their
  default, and every other name is a key of `Filters` in `src/app/store.ts` (the dossier's shared panel `dzPanel`
  and its category `whyTab` among them, since C5). The codec is the `SPEC` table in
  `src/app/hash.ts`: **a new filter or layer must be added there**, or TypeScript fails on the missing key. A link
  with parameters resets everything it does not mention; a link without them is a legacy link and changes only what
  its token names. The address is not rewritten while the timeline plays, and a dragged year is written after 250 ms.
- **C2, done.** One year control (the scrubber's `year` and `yearFilter`) now drives the map, the network, the full
  timeline and the dossiers together.
  - The filters for everything outside the map live in `src/data/time.ts` (`tiesOf`, `blocsOf`, `tiesAmong`,
    `linksInTime`, `driversInTime`, `eventsInTime`, `eventLinksInTime`, `conflictsInTime`, `partiesInTime`). Each
    returns `{ shown, undated, outside }`; a record with no start date is counted in `undated` and never placed.
  - The dossier kit carries `k.clock`, `k.timeNote()` and `k.noneIn()` (`src/features/dossier/parts.tsx`). The
    country, conflict, actor, bloc and event files use them. A banner under the dossier header names the year and has
    a "show all years" button.
  - Rules chosen: ties, blocs and actor links must be in force in the year; drivers show from their start and stay
    after their period (a past cause is still a cause); events and event links show once they had happened;
    conflicts follow the map's rule (begun by the year); a conflict's parties have no dates, so a party shows only
    when a dated link in force that year names it.
  - The Historical borders lens is linked to the shared year (the owner asked for it). Moving its own year to 1900
    or later sets `year` and turns `yearFilter` on (`atlas.setFilter` in `src/app/store.ts`); moving the shared year
    with the filter on moves `filters.bordersYear` (a store subscription). Past 2019 the borders stay on 2019, and
    from 1886 to 1899 the lens moves alone; in both cases the lens card says so (`bd.lg.after`, `bd.lg.before`). A
    link names `bordersYear` only when it differs from the linked year.
  - Known limits, reported to the owner: record prose (a tie's text, a conflict's status, the header badges)
    describes today and is not rewritten per year; bloc membership is today's list; 163 of 324 actor links and 177 of
    751 drivers have no date at all and drop out when the filter is on (the interface says how many).
  - Tests: `tests/time.test.tsx` (24 tests) and one more end-to-end test.
- **C3, done.** The ego network is the network view's default, and the path explorer is in the same view.
  - `src/data/paths.ts` is pure. `linkPool(db, clock)` gives every link in play as a `PathLink` (state ties and actor
    links together, ends as entity refs): today's links (nothing with `validTo`), or with the year on the ones in
    force that year. `egoOf(links, ref)` gives an entity's neighbours. `findPaths(links, from, to, opts)` is a
    breadth-first search for the shortest paths.
  - Rules of the search: a link with no source is refused and counted (`refused`); links are walked in either
    direction; the cap is 4 links per path and 5 paths shown (`PATH_MAX_STEPS`, `PATH_MAX_PATHS`), with the real
    total reported; `none` means not connected at all, `far` means connected only beyond the cap; paths with fewer
    assessment-only steps come first. The network's evidence chips (`relKinds`) narrow the walk too.
  - A step (`PathHop`) holds every link between its two ends, and each link keeps its kind, type, weight,
    confidence and sources. Actor links carry no weight and no confidence in the data, so both are `null` and the
    interface says "no strength score recorded": nothing is made up.
  - Decision taken and reported to the owner: the ego network includes actor links (a selected actor would
    otherwise have no network, and the links are sourced). The full network stays states only. Ego is drawn for a
    selected state or actor; other selections show the full network. Actors and blocs are squares, actor links are
    grey lines of one width. The ego network is a star: ties among the neighbours are not drawn.
  - The chart has three modes (`data-mode` on `.net-svg`): `path` when both ends are set and a path is found, else
    `ego` with a state or actor selected and `netScope` on `ego`, else `full`. `networkGraph.ts` draws all three:
    `netModel` (full), `egoModel` and `pathModel`. A path in Arabic is drawn right to left.
  - New filters, all in the link's `SPEC` table: `netScope` (`ego` or `full`), `pathFrom` and `pathTo` (entity refs
    of a state, actor or bloc the atlas knows; anything else is dropped).
  - The evidence list is now a shared component, `src/ui/Cite.tsx`; the dossier's `cite` calls it. A row of the
    network's list, and each link of a path's step, opens onto its text and that list: one click.
  - Wording: a path is "connected through" a chain of recorded links, with a standing note that it does not mean
    one party acts through another (rule 5).
  - Known limits: the path explorer's pickers offer states and actors, not blocs (a bloc can still be an
    intermediate step, or an end set by a link); bloc membership is not a link, so two members of a bloc are not
    connected by it; record prose describes today (as in C2).
  - Tests: `tests/paths.test.tsx` (28 tests: the search, the pool on real data, the ego and path models, the share
    link, the view) and one more end-to-end test.
- **C4, done.** The multi-layer map: lens layers over the active lens, a layers panel, a key per layer.
  - The rule: the active lens is the base and alone colours the states. A lens layer adds only its marks, never a
    fill, so two lenses never compete for the same polygons.
  - `src/features/map/overlays.ts` is the registry (`OVERLAYS`). Each entry names its lens, its form (`points`,
    `lines`, `arcs`, `outlines`, `hatch`), whether it is dated, whether its marks can be opened, and the files it
    needs beyond the first load. Eleven layers: `disputed` (hatching), `ethnic` and `borders` (outlines only, not
    interactive), `pipelines` (lines, fields, LNG), `industry`, `nuclear`, `resources`, `chokepoints`, `events`
    (the Timeline lens), `conflicts`, and `arcs` (the state relations). Overview and Religion are base lenses only
    (`BASE_ONLY`): they colour every state and have no other mark.
  - Drawing is `OVERLAY_DRAW` in `src/features/map/engine/scene.ts`. It runs the lens's own builder aside
    (`lensScene`) and takes only its marks, so no existing builder changed and a layer always matches its lens,
    filters and year included. The nuclear layer always draws reactors and sites; the relations layer always draws
    the network's ties. `buildScene` is the lens, then `drawOverlays`, then `emphasis`.
  - The keys are `src/features/map/LayerKeys.tsx` (`KEY`), shown in the lens card under the lens's own key, one
    foldable card per layer with its count and a remove button. `OVERLAY_DRAW` and `KEY` are records over
    `OverlayId`: **a layer added to the registry without its drawing or its key does not compile.** A layer whose
    data is loading, failed (with "try again") or empty for the year says so in place of its rows.
  - State and link: each layer is a boolean key of `layers` in the store, so the existing `ly=` parameter carries
    it (`#lens-religion?ly=chokepoints,pipelines`). `layers.arcs` and `layers.ethnic` existed unused and are now
    these layers. No new `SPEC` entry was needed.
  - Data on demand: `startOverlayData()` (started by the map stage) fetches a layer's files when the layer is on,
    from a link too. Each file is asked for once automatically; after a failure only the "try again" button asks
    again. Nothing is fetched for a lens alone. The initial bundle grew by about 5 KB compressed (code only).
  - The panel is the existing layers popover in `MapControls.tsx`, now in two groups: the base map, and the lens
    layers. The active lens's own layer is shown ticked and disabled.
  - Rule 5: the card carries one standing line (`map.ly.overlap`): the layers share a map and nothing more. No
    wording relates one layer's records to another's; a test checks the keys for causal words.
  - The saved image credits the datasets of every layer on the map (`sourcesFor`).
  - Changed on purpose: the disputed hatching is on by default, so its key now shows in every lens card; the
    conflicts layer's key moved from the infrastructure cards to the layers' keys (its chip stays in those cards).
  - Known limits, reported to the owner: a layer follows its lens's filters, which are changed from that lens's
    card; the ethnic, borders and disputed layers cannot be pointed at; colours are reused between layers (the
    categorical palette), so layers are told apart by mark form and by their keys; a layer's points stay at every
    zoom, so the power plants layer is about 28,000 dots at world zoom and was not measured on slow phones; the
    nuclear sites are not drawn for a set year (their states are today's); selecting a record of a layer does not
    dim the other points; the "In view" list counts layer records too; the saved image's key with layers on was
    not checked by eye.
  - Tests: `tests/layers.test.tsx` (53 tests: the registry, what each layer draws, the year, the share link, the
    loading, the keys in both languages, the panel) and one more end-to-end test.
- **C5, done.** Two reading panels shared by every place, as tabs of the dossier: "Across lenses" and "Why here?",
  with one evidence drawer.
  - Where: `src/features/dossier/insight.tsx` (`CrossPanel`, `WhyPanel`, the drawer, `withInsight`). The dossier adds
    the two tabs to a kind's own tabs (`index.tsx`); a kind with one unlabelled panel gains a tab strip, its own
    panel under `main`. In a conflict, "Why here?" stands where the Drivers tab stood (`whyTabDef` in
    `kinds/conflict.tsx`). Offered on: Across lenses for state, conflict, disputed area, chokepoint, event, people,
    actor, resource site, nuclear plant and nuclear site (`CROSS_KINDS`); Why here for the first seven of those
    (`WHY_KINDS`). A bloc and a religion stand on too many states to be a place, and keep their own panels.
  - "Why here?" model: `src/data/why.ts`, pure. The four tabs are the data's own four categories
    (`drivers.json` `categories`: historical, economic, political, strategic). A conflict shows its own drivers; any
    other record shows the drivers of any file that name it (`entities`). The sourced links between timeline events
    sit in a captioned section under the historical tab, each with its type and basis. A record no driver names says
    so and shows nothing else. Six `precededBy` links carry no evidence (sequence-only assessments): they are left
    out of the panel and counted in a note, and stay in the event's own file.
  - "Across lenses" model: `src/features/dossier/crosslens.ts`, pure. One section per layer of the registry
    (`OVERLAYS`), conflicts first. The place is the states the data puts the record in (`placeStates`; a disputed
    area stands on its holders and parties). A record is `linked` when the data enters it against the selection (a
    state's own lists, a `conflictIds` entry) and `place` when it only lies in the same states; the two are captioned
    apart. For a state, conflicts are split into party and outside power, disputed areas into held and claimed, as
    the data records them (rule 6). Ties carry their treaty or assessed pill (rule 4) and open their sources.
  - Rule 5: the panel has one standing line (`dz.xl.rule`): sharing a place is overlap on the map and nothing more.
    No other string of the panel may use a causal word; a test checks the strings and the rendered panel in both
    languages. A causal statement appears only in "Why here?", as the text of a sourced record with its basis pill.
  - The evidence drawer opens from an item's "Sources (n)" button: the claim, its basis, an assessment note where it
    is one, and the shared evidence list (`src/ui/Cite.tsx`). A conflict, then the tab, then the button: two clicks.
    A test does this for all 40 conflicts. Escape closes the drawer only and returns focus to the button.
  - Data on demand: nothing is fetched to fill the panel. Pipelines and Power & industry say "not loaded" until
    their data is in memory; each section has a button that puts that lens's layer on the map, which is what loads
    it. Power plants and industrial sites are counted, not listed. Historical borders are `unlinked`: a unit is
    matched to today's states only by label points (an approximation), so none is listed.
  - The year: dated lenses use batch C2's filters (conflicts begun, events happened, ties and blocs in force) and
    the map's own rules for reactors, pipelines and plants, and say how many records are outside the year or
    undated. Lenses the registry marks undated (disputed, peoples, resources, chokepoints) are shown as today and
    say so (`dz.xl.asToday`). Drivers and event links follow C2's rules.
  - Share link: two new filters in `SPEC`, `dzPanel` (`cross`, `why` or none) and `whyTab` (a category id). They
    are written only with a selection, and `whyTab` only with `dzPanel=why`. An open panel follows the reader from
    one record to the next; choosing one of a record's own tabs closes it. Left out of the link on purpose: the item
    open in the drawer, and which long lists are expanded.
  - Fixed on the way: a reference to a disputed area (`disputed:abu-musa`) did not resolve when the area is matched
    to a Natural Earth polygon, which keeps the polygon's index as its id. `refTarget` and `refName` now find it by
    record id (`disputedByRef` in `src/data/entities.ts`), so those chips open their file everywhere.
  - Known limits, reported to the owner: a conflict's place is its `countries` list, which for some files is wide
    (the Sudan file lists five states), so "recorded in the same states" can be long; nuclear sites follow their
    own dates in the panel while the map layer does not draw them for a set year; a driver that began before the
    year but whose text mentions later events still shows (C2's rule); actors are not a lens and have no section;
    the initial bundle grew by about 7 KB compressed (code and strings, no data); the drawer was checked by eye on
    desktop and phone widths in Arabic and English, not with a screen reader.
  - Tests: `tests/insight.test.tsx` (28 tests: each lens's contribution, the four categories on all 40 conflicts,
    the drawer, the year, the wording, the share link) and one more end-to-end test. Three existing tests were
    updated for the new tabs, none deleted.
- **C6, done.** The GeoEPR trial, the gap report update and the full checks. Phase C is complete.
  - What the trial is: GeoEPR 2021 (ETH Zurich, CC BY-NC-SA 4.0, the licence family the owner accepted for CShapes)
    as a second source of the Ethnic lens, beside the atlas's own indicative extents, which stay the default and
    are unchanged. Nothing is replaced.
  - Data: `public/data/ethnic/geoepr.topo.json` (about 990 KB, 245 KB compressed) and `geoepr.meta.json`, loaded
    only when the reader chooses the source. Built by `scripts/build-geoepr.ts` from the official GeoJSON (the
    command is at the top of the script; the source file is not in the repository). It keeps each row's group,
    state, type and period, simplifies outlines (0.05 degree tolerance, 0.01 degree grid, rings under 0.02 square
    degrees dropped) and stores an outline once when a group's rows share it. 1,685 source rows become 957 entries,
    762 with an area. No simplification tool was installed: the script does it itself, so there is no new dependency.
    Since 17 December 2026 statewide rows keep their state's outline and are drawn (the owner's choice, after the
    only area in Jordan read as the state's only group): 964 entries, 831 with an area, about 1,126 KB (280 KB
    compressed). The card no longer counts statewide among the groups with no area.
  - Model: `src/data/geoepr.ts` (`buildGeoEpr`, `eprAt`, `eprYear`, `eprName`, `eprState`, on-demand `loadGeoEpr`).
    New selection kind `epr` (`KINDS` in `src/config.ts`), with a dossier (`src/features/dossier/kinds/epr.tsx`).
  - Lens: filter `ethnicSource` (`atlas` or `geoepr`), in the link's `SPEC`. The card (`GeoEprCard` in
    `Legend.tsx`) counts the year's areas by settlement type, says how many groups are coded with no area of their
    own (statewide, urban, dispersed, migrant), and states the trial's terms, the source and the licence. The areas
    follow the shared year inside 1946 to 2021; outside it the nearest year is shown and the card says so. An
    area's link is `#epr-<id>`; it brings the lens and the source with it.
  - Names: the source names groups in English only. Arabic is shown only where an atlas group has exactly the same
    English name (26 of the atlas's 41); every other name stays as the source writes it, and the card and the
    dossier say so. State names are Arabic (the Historical borders' names for the same Gleditsch-Ward list). This
    follows what pipelines and power plants already do, and is reported to the owner as a limit of rule 8.
  - Matching: the dossier lists "the same name in other states" and "the atlas file with the same name". Both are
    matches by name only and are labelled so; the source codes each state separately.
  - The ethnic layer over other lenses stays the atlas's own extents. "Across lenses" lists the atlas's groups, not
    GeoEPR's.
  - Corrected: the sources list named GeoEPR as PRIO's; the source's page attributes it to ETH Zurich
    (`corrections.json`, now 95 entries). The dataset is registered as `geoepr-2021` in `sources.json`, and a saved
    image credits it when it is on the map.
  - Gap report: `scripts/gap-report.ts` now also writes three computed sections: records that cannot be placed in
    time (10 current ties, 163 actor links, 177 drivers), assessments that stand without a source (6 sequence-only
    event links, listed), and the GeoEPR trial's coverage (counts, the 26 identical names, the 15 without one).
  - Validator: `check-data` checks the GeoEPR file (fields, types, periods, unique ids, Arabic state names, counts
    against the meta file, canonical layout of the meta file).
  - Known limits, reported to the owner: group names are untranslated except the 26; one source row (Kashmiri
    Muslims in India, 1949) has only sliver geometry and 0 km2 in the source and is kept undrawn; small islands and
    enclaves are dropped (half the areas keep nearly all their area, five per cent lose a quarter or more); areas
    are coloured by settlement type, not by group, and carry no labels on the map (the pointer and the dossier
    name them); the source's states are not linked to the atlas's states; the trial was checked by eye on desktop
    and phone widths, not on a slow phone.
  - Decided by the owner: the trial stays as a second source; the atlas's own extents stay the default.
  - Tests: `tests/geoepr.test.tsx` (15 tests: the built file, the years, the map, the card in both languages, the
    dossier, the link) and one more end-to-end test. Two tests that count corrections were updated to 95.
  - One end-to-end test ("compare and tour links") failed once in a full run and passed on three reruns: a tour
    opening later than the five second wait. Watch it; it does not touch anything C6 changed.
    (Found and fixed 2026-12-14: not a slow tour. Starting a tour over an open view wrote `#lens-overview` to the
    address before `#tour-energy`, and the test's reload could land in between. The view now closes in the same
    change of state as the first stop, and the test waits for the tour before it reloads.)

## Phase D batches (plan sent to the owner, 2026-12-09)

Each batch is tested, committed and pushed before the next one starts.

What the repository holds, checked before planning:
- The country file showed no military spending and no actors, though `military.json` has a latest figure for 155
  states (constant US dollars and percent of GDP, one year each) and `actors.json` ties 146 actors to 53 states.
- The powers lens's spending mode shows the latest year only and does not follow the year. SIPRI's yearly series (as
  Our World in Data publishes it, the source already in use) downloads from
  `https://ourworldindata.org/grapher/military-spending-sipri.csv` and `...-as-a-share-of-gdp-sipri.csv`
  (`?csvType=full&useColumnShortNames=true`); checked reachable on 2026-12-09.
- Language data: one language per ethnic group (`langAr`/`langEn`, 41 groups) and `langs` for 54 states. There is no
  language map. The group rows of the Peoples tab already show each group's language.
- Nothing in the repository names the five sidebar categories or their order.

- **D1, done.** The country profile gains a defense spending section and an Actors tab, from data already loaded.
  - Where: `src/features/dossier/kinds/country.tsx` (`defense`, `milRank`, `actors`). Nothing was added to the
    initial load and no state was added, so the share link's `SPEC` is unchanged (a dossier's tab is remembered per
    kind, not in the link, as before).
  - Defense spending (in Summary, after the humanitarian section): SIPRI's latest figure and its share of GDP, each
    with its year and a link to the source page; then two figures worked out in the atlas and labelled so in a tip and
    a standing note: the state's place among the states with a figure, and its share of SIPRI's world total. The share
    is shown only when the state's figure is for the world total's year (150 of 155 are). A state with no figure says
    SIPRI publishes none since 2021 and shows no number. With a year chosen, a note says the figure is the latest one,
    not that year's (D2 replaces this with the series). A button opens the powers lens on its spending mode.
  - Actors tab (between Relations and Resources): the actors whose record lists the state (`countries`), grouped by
    the data's own types, each chip opening the actor's file; then the links that name the state itself
    (`linksFor('state:<iso>')`), drawn by the shared `linkRow` with basis pill, period and evidence. Links follow
    batch C2's year filter; actor records have no dates and show in every year, and a note says so. The list is
    captioned as not a census of everyone active in the state.
  - Known limits: the place is among latest figures that are not all for one year (the tip says so); actors recorded
    in a state are only those in the atlas's 40 conflict files; the Actors tab was checked by eye on desktop and phone
    widths in Arabic and English, not with a screen reader.
  - Tests: `tests/profile.test.tsx` (12 tests) and one more end-to-end test.
- **D2, done.** Defense spending is a lens of its own (`defense`), on each state's latest published figure.
  - Decided by the owner (2026-12-09): one figure per state is enough; SIPRI is not asked for permission to
    republish the yearly series. Why it mattered: SIPRI's terms
    (https://www.sipri.org/about/terms-and-conditions, read 2026-12-09) define fair use as a non-commercial purpose
    **and** "the reproduction of less than 10 per cent of a published data set"; more needs its permission. The
    yearly series since 1949 is 16,900 values, two whole tables of the database, so it is **not published and must
    not be added** without that permission. `curated/military.json` (the latest year, 312 values) is within fair
    use. A yearly view was written and tested in this batch and then removed after the owner's decision (it is in
    commit `ca0165c`, switched off, if it is ever wanted: `src/data/milseries.ts`,
    `scripts/build-military-series.ts`).
  - So the lens does not follow the year: with a year chosen the card says the figures are the latest ones
    (`map.ml.today`), as the powers lens's spending view did, and the country file says the same (`dz.df.today`).
  - The lens: `LENSES` in `src/config.ts` (last, so keys 1 to 9 and 0 keep their lenses; it has no key), the builder
    `defense` in `scene.ts`, `DefenseCard` and its phone key in `Legend.tsx`, `BASE_ONLY` in `overlays.ts` (it only
    colours states, so it is not offered as a layer), `LENS_SOURCES` (a saved image credits SIPRI).
  - The powers lens: `powersMode` is now `network` or `align`. Where its third view stood, the card has a button
    that opens the new lens. Old links still work: `#lens-powers/spend[/gdp]` and `l=powers&powersMode=spend` open the
    lens (`parseHead` and `parseHash` in `src/app/hash.ts`). The lens's own link is `#lens-defense` or
    `#lens-defense/gdp`; `milMeasure` was already in `SPEC`, so no new entry.
  - Data: Kosovo was missing from `military.json` because Our World in Data gives it its own code (`OWID_KOS`); its
    2025 figure is added (156 states now). All 155 other values were compared with a download of 2026-12-09: no
    difference. The dataset is registered as `sipri-milex` in `sources.json` (it was not registered at all), with
    SIPRI's terms and credit line.
  - Tests: `tests/defense.test.tsx` (8 tests) and one more end-to-end test. Updated, not deleted: the powers lens's
    spending tests (moved to the new file), two share-link tests, four tests that named the last lens on the rail or
    counted the base-only lenses.
  - Known limits: the latest figures are for 2021 to 2025, not one year; the lens was checked by eye on desktop and
    phone widths in Arabic and English.
- **D3, done.** The lens rail is in five collapsible categories, with three shortcuts and four entries under
  development.
  - The categories, adopted by the owner (asked "shall I adopt the proposed categories and start D3?", the owner
    answered "start D3" without changing them): 1 Basics: Overview, Timeline, Historical borders. 2 Conflict and
    security: Conflicts, Disputed territories, Separatist Movements*, Military Bases*. 3 Power and defense: Powers &
    alliances, Security Alliances (shortcut), Defense Spending, Nuclear, Defense Industries*. 4 People and identity:
    Religion, Ethnic groups, Languages*. 5 Energy and economy: Strategic resources, Chokepoints, Oil and Gas
    (shortcut), Pipelines, Power & industry, Industrial Supply Chains (shortcut). (* under development.)
  - Where: `src/features/shell/rail.ts` is the model (`RAIL_GROUPS`, with items of kind `lens`, `shortcut` or
    `soon`; `RAIL_LENSES`, `RAIL_SHORTCUTS`, `runShortcut`, `shownItems`, the fold store `useFolds`/`toggleFold`).
    `LensRail.tsx` draws it on desktop; `PhoneMenu.tsx` (`LensList`) lists it in the phone's menu sheet, above the
    views. **`LENSES` and its order are unchanged**: shortcuts and unbuilt entries are not lenses and are not in it.
  - Desktop: each category has a heading button (`aria-expanded`) that folds it. A folded category shows only the
    open lens, if it holds it, so the active lens is never hidden. Phone: the chip row is the 14 lenses alone in the
    new order (no headings, folds ignored); the menu sheet has the five categories with the same folds.
  - A shortcut has a dashed tile, an arrow badge and the tag "اختصار / Shortcut"; its tip and its row in the sheet
    say which lens it opens. What each sets beyond the lens: Security Alliances sets `powersMode` to `network` (the
    blocs and the relations web, not the alignment view); Oil and Gas sets nothing; Industrial Supply Chains sets
    `industryMode` to `industry` (mines and heavy industry, not the power plants). A shortcut closes an open view, as
    a lens button does. It is never shown pressed: the lens's own button is.
  - An entry under development has a lock, the tag "قيد التطوير / Under development" and a line on what the atlas
    lacks (`why` in `rail.ts`). It is `aria-disabled` (so it can still be focused and read), opens no lens, sets no
    state and shows no number. On desktop the line is in the tip and in a toast on click; in the sheet it is printed
    under the name. The lines say only what the atlas does not hold; they claim nothing about the world.
  - Decided here: Languages is shown as under development until D4, with a line saying it will be a display mode of
    the Ethnic groups lens and that the atlas has no language map. **D4 turns this entry into a shortcut** (kind
    `shortcut`, lens `ethnic`, `set` the new mode).
  - Keys: `LENS_KEYS` and `lensKey()` in `src/config.ts` fix the number keys by lens id (1 Overview ... 9
    Chokepoints, 0 Timeline), so they open what they opened before. `keyboard.ts`, the rail's tips and the palette
    read it. Arrow keys, Home and End walk every control that shows on the rail (headings, lenses, shortcuts,
    unbuilt entries), one tab stop at a time (`data-rove`).
  - Palette: lenses are listed in the rail's order, each with its own key (it showed "10" to "14" for lenses with
    no key: fixed), then the three shortcuts named as shortcuts. Unbuilt entries are not listed. Help dialog: the
    line on number keys no longer says "by position on the rail".
  - Preference: the folded categories are stored beside the other preferences (`folded` under `atlas-v2-prefs`;
    `loadFolds`/`saveFolds` in `src/app/prefs.ts`; `savePrefs` keeps them). They are not in the store's state and
    not in the share link.
  - Known limits: with every category open the desktop rail is about 1,500 px tall and scrolls (it already scrolled
    at 14 lenses); a shortcut's view stays chosen afterwards (the link then carries `industryMode=industry`); the
    palette does not find the unbuilt entries; a toast is the only way to read an unbuilt entry's line on a touch
    screen at desktop width; checked by eye on desktop and phone widths in Arabic and English, not with a screen
    reader. The initial bundle grew by about 2.5 KB compressed (code and strings, no data).
  - Tests: `tests/rail.test.tsx` (12 tests) and one more end-to-end test. Updated, not deleted: the rail's arrow-key
    test in `tests/shell.test.tsx` (new order), and three test titles that said "on the rail" for the order of
    `LENSES`.
- **D4, done, then removed.** Languages were a display mode of the Ethnic lens. **The owner had it removed on
  2026-12-09 ("delete it, there is no need for it", and chose "remove all of it"): see "Languages removed" below.
  What follows describes what was built, for the record; none of it is in the code now.** Phase D is complete.
  - What the data holds, checked first: 41 groups, each with one language entry in both languages (none without);
    39 distinct entries. Two are shared by two groups each (Arabic: Arabs and Druze; Punjabi: Punjabis and Sikhs).
    Two entries name two languages together, as the record writes them ("Amharic and Tigrinya", "Kinyarwanda and
    Kirundi"). Yazidis are recorded with "Kurmanji" and Kurds with "Kurdish": they are kept apart, nothing is merged
    or split. **No data was added or changed.**
  - The mode: filter `ethnicLabel` (`group`, the default, or `language`), in the link's `SPEC`.
    `ethnicByLanguage(filters)` in `scene.ts` is true only with the atlas's own extents. On the map the extents,
    their colours and their order are exactly the same; only the name written on each extent becomes its group's
    language. The pointer then leads with the language and says which group's record it is (`map.tip.langOf`).
  - Colours stay the language family's (the lens's eight classes), not one per language: 39 languages cannot have
    39 distinguishable colours, and reusing a colour between two languages would suggest a likeness the data does
    not state. Groups that share a language share a row of the key.
  - The card (`Legend.tsx`): a "Label the extents by" choice (group name, group's language); with the mode on, the
    component `EthnicLanguages` prints a standing line first (`map.et.langNote`: this is not a language map, the
    atlas holds none, the extent is the group's and does not say where the language is spoken or who speaks it),
    then the languages in the family classes' order, each with the groups recorded with it (a group's name opens its
    file) and its family, then the counts. The family chips narrow the list as they narrow the map. The list is
    built by `ethnicLanguages(DB, family, lang)` in `scene.ts`.
  - GeoEPR: with `ethnicSource=geoepr` the "group's language" choice is shown `aria-disabled` and unpressed, with
    the line `map.et.langOff` (GeoEPR carries no languages), and the map is GeoEPR's as before. The stored choice
    is kept, so going back to the atlas's extents brings the mode back. (`Chip` gained an `off` prop for this.)
  - Link: the mode is the lens's own view, `#lens-ethnic/lang` (as `#lens-defense/gdp`); `ethnicLabel=language` as a
    parameter is read too, and is what is written beside another lens or a selection
    (`#group-druze?l=ethnic&ethnicLabel=language`). An unknown suffix falls back to group names.
  - The rail: Languages is now a shortcut (`go-languages`, icon `lang`), tagged "Shortcut", no longer under
    development. It opens the Ethnic lens with `ethnicLabel: 'language'` **and sets `ethnicSource` to `atlas`**:
    decided so that the shortcut never lands on the switched-off choice. A shortcut may now carry `on` (the view it
    opens the lens on); `shortcutLine()` in `rail.ts` writes the line for the rail's tip, the phone menu and the
    palette ("Opens the Ethnic groups lens: extents labelled by each group's language"). Three entries remain under
    development: Separatist movements, Military bases, Defense industries.
  - Decided for the other places: the phone's closed sheet and the saved image say "Groups' languages, not a
    language map" under the lens's name in this mode (`map.et.langSub`); the saved image's key carries the pressed
    choice as a line and not the 39 rows (the list is `.lc-langs`, not `.lc-keys`, on purpose); the group's dossier
    is unchanged (it already shows the language as a fact, under the group's name); the ethnic layer over other
    lenses is unchanged (outlines of the atlas's own extents, no names); "Across lenses" is unchanged.
  - Known limits: a language shared by two groups is written on both extents (the map names each group's extent,
    it does not join them); where labels collide the smaller extent's name is dropped at world zoom, as with group
    names; `langs` of the 54 states is not used by the mode (it is state data, not the groups'); the mode's
    wording was checked by eye on desktop and phone widths in Arabic and English, and the saved image once in
    Arabic, not with a screen reader. The initial bundle grew by about 1.3 KB compressed (code and strings, no data).
  - Tests: `tests/languages.test.tsx` (14 tests: the data, the map, the pointer, GeoEPR, the card in both
    languages, the phone's sheet, the dossier, the link) and one more end-to-end test. Updated, not deleted: five
    tests in `tests/rail.test.tsx` and one end-to-end assertion that expected Languages under development.

## After the merge: the lens gallery (asked for by the owner, 2026-12-09)

The owner asked to review how the lenses are presented, was shown a picture of a proposed gallery, and said "build this
design". Merged by the owner on 2026-12-09 (pull request #72).

- What it is: a dialog (`#gallery`, `src/features/shell/LensGallery.tsx`) with the rail's five categories as columns and
  the 14 lenses as cards. A card shows the lens's name, its existing subtitle, the question it answers, a colour strip,
  its named views, and a button that puts the lens over the open lens as a layer. The open lens's card is marked and
  takes the focus. A search box narrows the cards (name, subtitle, question or view, either language). The three
  entries not built are listed apart at the foot with what the atlas lacks; they are not buttons. Escape or the scrim
  closes it and focus returns to the opener. It is not link state.
- **Nothing was added to `LENSES`, no data was added, the five categories and their order, the number keys and every
  link are unchanged.** The model is in `rail.ts`: `LENS_ASK` (a question per lens, a `Record` over `LensId`, so a new
  lens without one does not compile), `LENS_SWATCH` (colour tokens of the lens's palette: decoration, `aria-hidden`),
  `LENS_VIEWS` (the rail's four shortcuts, reused as they are, plus four named views that set filters the lens already
  has: Alignment, By group name, GeoEPR source, Power plants). The questions are editorial wording of what each lens
  already shows and state no figure; the owner may reword them.
- The rail: a filled "All lenses" button leads it (`all-lenses`; its own tab stop, outside the arrow-key walk). Each
  category heading gained its icon. **A reader with no saved preference now starts with all five categories folded**
  (`loadFolds()` returns `null` when nothing is stored), so the rail is the button, five categories and the open lens,
  and does not scroll. Folding and unfolding in place work as in D3, and a saved choice is kept.
- Phone: the button is pinned at the start of the chip row (the row brings the active lens clear of it); the gallery
  is a sheet from the foot in one column, the categories as tabs that jump to their section, and it opens on the open
  lens's category. The phone menu's lens list (D3) is unchanged, so the phone now has two lists of the lenses.
- "Add over the map" uses the layers of batch C4 (`OVERLAYS`), so the link's `ly=` carries it. The three lenses that
  only colour states (`BASE_ONLY`) offer no layer. The disputed layer is on by default, so its card shows it as on.
- The palette has an "All lenses" action. There is no keyboard key for the gallery.
- Decided here and reported to the owner: a category on the rail still opens in place (D3's fold) rather than opening
  the gallery; the shortcuts stay on the rail inside their categories as well as on the cards; the card's small line
  is the lens's existing subtitle, not a new count (the pipelines' count is not in memory before the lens loads, and
  nothing may be added to the first load).
- Known limits: the cards are of unequal height and the Energy column is the longest; on a desktop window under
  about 760 px tall the gallery scrolls inside; between 761 and 1180 px wide it is three columns; the colour strips are
  not each lens's exact key; checked by eye on desktop (light and dark), a 1000 px window and phone widths in Arabic
  and English, not with a screen reader. The initial bundle grew by about 3 KB compressed (code and strings, no data).
- Tests: `tests/gallery.test.tsx` (12 tests) and one more end-to-end test. Updated, not deleted: the phone chip-row
  test in `tests/rail.test.tsx`, the rail tests in `tests/shell.test.tsx` (they unfold the rail first), and two
  end-to-end tests that now start from an unfolded rail (`openRail`).

## Languages removed (the owner's decision, 2026-12-09)

After the gallery was merged (pull request #72) the owner asked to delete Languages as unnecessary, and, asked what to
remove, chose all of it. Built on the branch, **not merged yet: the owner decided (2026-12-09) that it is merged
together with Phase E, not on its own. Do not open a pull request for it alone.** Until then the live site still
shows the Languages entry.

- Removed: the rail's Languages entry (there is no such entry now, neither a shortcut nor "under development"), the
  gallery's "by the groups' languages" view, the "label the extents by" choice of the Ethnic lens's card and its
  language list, the filter `ethnicLabel` and its `SPEC` entry, the `/lang` link suffix, `ethnicByLanguage` and
  `ethnicLanguages`, the pointer's language-first line, the strings, the styles and `tests/languages.test.tsx`.
  The seven source files only D4 had touched were restored to their state before it (commit `57569cb`).
- Kept: the data (`langAr`/`langEn` on each group, untouched), the group's dossier and the pointer, which show a
  group's language as they did before D4, and the GeoEPR trial.
- Old links still open: `#lens-ethnic/lang` opens the Ethnic lens on group names, and a link carrying
  `ethnicLabel=language` drops that parameter. Tested.
- The gallery's views of the Ethnic lens are now its two sources (the atlas's indicative extents, GeoEPR), and its
  question no longer mentions languages. The rail has three shortcuts and three entries under development.
- **Do not rebuild Languages, as a lens, a mode or a shortcut, unless the owner asks.** The People and identity
  category holds Religion and Ethnic groups only.
- Tests: 781 unit tests (the 14 of the removed file are gone; rail, gallery and GeoEPR tests updated; a test now
  checks that the old links fall back). 20 end-to-end tests (the languages test replaced by one that checks the
  removal and the old links).

## Phase E: how to start (the owner gave the go-ahead on 2026-12-09)

The owner said to open a new session and start Phase E. Nothing of Phase E is built yet.

- The brief: new lenses **only where reliable data exists**. The three candidates are the rail's entries under
  development: Separatist movements, Military bases, Defense industries (`kind: 'soon'` in
  `src/features/shell/rail.ts`, with a `why` line each; the gallery lists them at its foot).
- First step, before any code: for each candidate, find whether a reliable, openly published dataset exists, read its
  licence and terms on the publisher's own page, and check what they allow on a non-commercial site (the SIPRI case
  in D2 shows why: a fair-use limit decided what could be published). Then send the owner a plan in Arabic saying
  which lenses can be built from which source under which licence, and which stay "under development" because no
  source can be relied on. **Build nothing until the owner agrees to the plan.** A licence question is explained in
  plain words with the exact decision needed.
- A lens that is built follows what D2 did for Defense spending: an entry in `LENSES` (last, so the number keys keep
  their lenses), a builder in `scene.ts`, a card and a phone key in `Legend.tsx`, a layer in `overlays.ts` or
  `BASE_ONLY`, `LENS_SOURCES`, the dataset in `sources.json`, the validator, `LENS_ASK` and `LENS_SWATCH` in `rail.ts`
  (both are records over `LensId`, so the build fails without them), and the rail entry turned from `soon` to `lens`.
  Data loads on demand, never in the first load (Phase F wants it under 500 KB).
- Each lens is its own batch: tested, committed and pushed before the next. Phase E and the removal of Languages go
  to `main` in one pull request at the end of the phase, opened only when the owner asks.

## Phase E research (2026-12-09): sources and licences read, plan sent, nothing built

Checks before the research: 781 unit tests, typecheck, lint, strict validator and build all pass on `a3b6c06`.
Every licence below was read on the publisher's own page or in the publisher's own file on 2026-12-09. **The plan was
sent to the owner.** The owner answered "start E1" (2026-12-09) and nothing else: **E1 is built (below).** The owner then
answered "start E2 with the Uppsala data, with the fighting points": **E2 is built (below).** Military bases became batch E3 (below). When SDM 2.0 is published (see above), tell the owner: it would allow a true separatist-movements lens.

**Separatist movements.**
- UCDP/PRIO Armed Conflict Dataset 26.1 (Uppsala University). https://ucdp.uu.se/downloads/ : "All datasets are
  free of charge and licensed under CC BY 4.0". CSV, 2,816 conflict-years, 1946 to 2025, no coordinates. It codes
  each conflict's `incompatibility` and a `territory_name`. Codebook: "Incompatibility concerning territory:
  Incompatibility concerning the status of a territory, e.g. the change of the state in control of a certain
  territory (interstate conflict), secession or autonomy (intrastate conflict)." Counted in the file: 133
  intrastate conflicts over territory (types 3 and 4), 1,329 conflict-years, 97 territory names, 58 states, 32
  active in 2025. **Limits that the lens must state:** only armed conflicts with at least 25 battle deaths in a
  year, so peaceful movements (Scotland, Catalonia, Quebec) are absent; UCDP's category is wider than
  "separatist" (the 2025 rows include "Islamic State" and "Palestine" as territories).
- UCDP Georeferenced Event Dataset 26.1, same page and licence, 1989 to 2025, each event with latitude and
  longitude and a conflict id; the CSV zip is 39 MB, so a build script must aggregate it. Not downloaded yet.
- SDM (Sambanis, Germann, Schädel 2018), https://michagermann.github.io/data/sdm : 1945 to 2012, group-years by
  state, no coordinates. **No licence is stated** on the author's page, in the University of Bath record
  (https://researchdata.bath.ac.uk/552/) or in the codebook: not publishable without the authors' written
  permission, and it ends in 2012.
- SDM 2.0 (Germann), https://michagermann.github.io/data/sdm2/ : 502 movements in 124 states, 1945 to 2020, with
  the claimed territories as geodata (GeoSDM). The page says: "SDM 2.0 will be made publicly available after the
  publication of the first article based on the new dataset." Its Harvard Dataverse record
  (doi:10.7910/DVN/VDSIH9) is marked CC0 1.0 but holds only a draft codebook. **This is the right source for a full
  lens (peaceful movements included) once released; check it again later.**

**Military bases: no source can be relied on today.**
- David Vine, "Lists of U.S. Military Bases Abroad, 1776-2021" (American University, doi:10.17606/7em4-hb13): the
  repository's record gives the licence as "In Copyright". Not publishable. US bases only.
- Man and Palmer, "Overseas Military Bases" (University of Hong Kong, doi:10.25442/hku.20438805.v1): CC BY-NC 4.0,
  210 points with coordinates, one source link per row, nine operating states. **Dated 30 November 2020** (it still
  lists five US bases in Afghanistan as existing); 36 rows cite Wikipedia alone (rule 3); the US has 112 rows.
- US Department of Defense "Military Bases" (NTAD, FY2024, updated 2025-11-11,
  https://catalog.data.gov/dataset/military-bases-0d6ee): licence CC0 on the record, and the service says "a work
  of the United States government ... available for unrestricted public use". The description says "world-wide"
  but all 824 features have `countryName` "usa" (states and territories): no base abroad.
- OpenStreetMap (`military=*`): ODbL (attribution and share-alike of a derived database). Crowd-sourced, uneven
  between states, no reliable field for the operating state; its own wiki warns that mapping such sites is
  illegal in some states. Not a reliable sole source.
- The two Figshare pages (Vine, HKU) refuse the fetch script (status 202); their licence and file lists were read
  from the repository's public API (`api.figshare.com/v2/articles/<id>`). acq.osd.mil did not answer.

**Defense industries.**
- SIPRI Arms Industry Database, the Top 100 arms-producing and military services companies
  (https://www.sipri.org/databases/armsindustry , Excel `SIPRI-Top-100-2002-2025.xlsx`): one sheet per year, 24
  years, 2,400 company-years; each row has rank, company, state of headquarters, arms revenue, total revenue. The
  2025 sheet has 100 companies in 24 states. No plants, no coordinates. Terms are SIPRI's (the same as D2): fair
  use is non-commercial **and** "the reproduction of less than 10 per cent of a published data set", with SIPRI
  named as the source. One year is 4.2 per cent of the file, so **the latest year alone is within fair use; the
  other years must not be added**, as with military spending.
- SIPRI Arms Transfers Database (https://www.sipri.org/databases/armstransfers , 1950 to 2025, same terms): a
  possible later addition (exports per state, latest year). Its download was not examined.

**Plan proposed to the owner:** E1 Defense industries (SIPRI Top 100, latest year, states coloured, companies
listed; about 10 KB, on demand). E2 Separatist movements from UCDP under an honest name (armed conflicts over
territory inside states), following the year; whether to add GED points is the owner's choice. Military bases stay
under development. Decisions asked of the owner: agree to the order; the E2 lens's name and whether to wait for
SDM 2.0 instead; GED points or not; bases stay locked (or a dated 2020 snapshot from HKU, not recommended).

## Phase E batch 1, done: the Defense industries lens (`arms`)

- What it is: SIPRI's Top 100 arms-producing and military services companies for **one year (2025)**. The states the
  companies are headquartered in are coloured by the sum of their companies' arms revenues, in five classes
  (`ARMS_BREAKS`, US$ m: 5,000, 20,000, 50,000, 100,000). 100 companies, 23 states, and three "Trans-European"
  companies the source assigns to no single state (listed in the card, not on the map).
- **One year only, and it must stay so**: SIPRI's fair-use limit (less than a tenth of a data set). The file holds
  the 2025 columns alone (rank, company, country, arms revenues, total revenues, footnote letters). The schema caps
  it at 100 rows.
- Data: `public/data/curated/arms.json` (20 KB, 4.6 KB compressed), **not in `FILES`**: loaded on demand
  (`src/data/arms.ts`: `buildArms`, `loadArms`, `getArms`, `subscribeArms`, `setArms` for tests). It loads when the
  lens opens (`startArmsData` in `src/features/arms/useArms.ts`, started by the map stage, so a link and a phone
  with the card closed load it too) or when the card mounts; the engine subscribes and redraws. Built by
  `scripts/build-arms.py` (Python with openpyxl: a helper, not a dependency of the site).
- Computed in the atlas and labelled so everywhere: a state's number of companies, the sum of their arms revenues,
  and the list's total. SIPRI publishes none of these per state.
- The lens: last in `LENSES` (no number key), builder `arms` in `scene.ts` (fills only; no point is ever drawn,
  the source has no plant locations), `armsFill`, the pointer's line, `ArmsCard` and its phone key in `Legend.tsx`,
  `BASE_ONLY`, `LENS_SOURCES` (`sipri-top100` in `sources.json`), `LENS_ASK`, `LENS_SWATCH`, and the rail entry is
  now `lens('arms')` in Power and defense. Two entries remain under development: Separatist movements, Military
  bases. No new filter, so the link's `SPEC` is unchanged; the link is `#lens-arms`.
- The card: the classes with counts, the 23 states as bars (a click selects the state), the companies (first 10,
  "show all 100"; with a state selected, that state's companies; a state with none says so), the footnotes of the
  rows shown, the note that sums are worked out here, the caveat that a company is placed by its headquarters, a
  line when a year is chosen (the list does not follow the year), the source and SIPRI's terms.
- Country file: a section "Arms companies" after Defense spending. **It fetches nothing by itself**: until the
  list is in memory it shows a "load the list" button and no figure; then the state's companies with rank and
  revenues, the count and the sum (labelled as worked out here), or a line that no company of the state is on the
  list.
- Company names stay as the source writes them (as pipelines and GeoEPR do); state names are the atlas's. The
  source's footnotes f, g, h, i are translated; each keeps the source's own text in `src`. Footnote j (about the
  change since 2024) is left out on purpose and recorded under `dropped`.
- **Periodic updates (asked by the owner during E1).** `.github/workflows/update-arms.yml` runs
  `python3 scripts/build-arms.py --refresh` on the 5th of each month, like the weekly indicators job (it commits to
  `main`, which redeploys; **it starts working only once this branch is merged**). It finds the workbook on SIPRI's
  page, reads the sheet of the year the file holds and rewrites the rows when SIPRI revised them. It never moves to
  a new year: a newer sheet, a footnote that is new or reworded, an unknown country or changed columns make the run
  fail with the reason and write nothing (a revision of the held year, if any, is still committed first). The
  yearly move (SIPRI publishes each December) is done by hand: run the script with the new year, translate any
  footnote it lists, update the year in `sources.json` and the README. Tested here against SIPRI's live page: no
  change; a wrong row is restored; a changed footnote text stops it with nothing written. **Not tested: the
  workflow itself on GitHub** (it cannot run before the merge), nor whether sipri.org answers GitHub's runners.
- The tests do not pin the rows' values (a revision by the publisher must not break them): they check the shape,
  the single year, the sums and the interface against whatever the file holds.
- Known limits, to report: the list is the 100 largest only and says nothing of a state's whole industry; most
  Russian companies are absent and Rostec stands for them (the source's footnote f); ten figures are uncertain
  estimates (footnote g); the lens does not follow the year; a company cannot be selected or linked to; the three
  Trans-European companies are not on the map; checked by eye on desktop and phone widths in Arabic, not with a
  screen reader and not in English by eye.
- Tests: `tests/arms.test.tsx` (16 tests) and one more end-to-end test. Updated, not deleted: the tests that count
  the lenses, the base-only lenses, the rail's and gallery's entries and the palette's rows.

## Phase E batch 2, done: the "Armed conflicts over territory" lens (`territory`)

- Decided by the owner (2026-12-09): "start E2 with the Uppsala data, with the fighting points". The name is the one
  proposed in the plan, **"النزاعات المسلحة على الأرض / Armed conflicts over territory", not "Separatist movements"**:
  the owner did not object to it, and was told. The rail's `separatist` entry is gone; one entry is left under
  development (Military bases).
- Data, both on demand (never in `FILES`): `public/data/ucdp/territory.json` (41 KB, 8 KB compressed: 133 conflicts,
  1,329 conflict-years, 58 states, 1946 to 2025) and `territory-points.json` (382 KB, 106 KB compressed: 23,149
  points, 1989 to 2025). Built by `scripts/build-ucdp.ts` from UCDP's two CSV files, version 26.1, CC BY 4.0 (the
  commands are at the top of the script; the 274 MB event file is not in the repository).
- What is kept: intrastate conflicts (types 3 and 4) whose incompatibility is territory (1) or government and
  territory (3), each year with UCDP's intensity level (1 minor, 2 war), type and side B, and its territory name.
  Events: the state-based events of those conflicts in the years the conflict is listed as active, summed per
  conflict, year and coordinate pair (2 decimals). **Only `where_prec` 1 to 3 become points** (a place, within 25 km,
  a second-order division); 13,608 events known only to a province or wider are counted per conflict-year (`coarse`)
  and never drawn, because their coordinates are a centroid. 1,592 events fall in years the conflict is not listed
  as active and are left out. The counts and sums are the atlas's; every other value is the source's.
- Names: the 97 territory names are translated to Arabic in the script (`TERR_AR`; a missing name stops the build).
  The sides stay as the source writes them. The state is the one whose government is a party, mapped from the
  Gleditsch-Ward number to today's state (`ISO` in the script: the Soviet Union's conflicts show on Russia,
  Yugoslavia's on Serbia, South Vietnam's on Vietnam), and the card says so.
- Model: `src/data/ucdp.ts` (`buildUcdp`, `ucdpYear`, `ucdpActive`, `ucdpPoints`, `ucdpEvents`, `ucdpPeriods`,
  `ucdpTerr`, on-demand `loadUcdp`). Loaded when the lens opens, its layer is turned on, or a conflict of it is
  selected (`startUcdpData` in `src/features/territory/useUcdp.ts`, and the layer registry's source).
- The lens follows the shared year: with the year on, that year's conflicts (clamped to 1946 to 2025, and the card
  says when it clamps); with it off, the last year of the data. States are filled by the year's highest level; each
  place with events is a dot sized by its number of events (`UCDP_SIZE`: 1, 5, 20, 100). Before 1989 there are fills
  and the list but no points, and the card says so.
- New selection kind `ucdp` (`KINDS`), id is UCDP's conflict id; link `#ucdp-<id>` brings the lens. Dossier
  `src/features/dossier/kinds/ucdp.tsx`: state, sides, active years, type, the shown year's level, events and deaths
  (sums labelled as worked out here), the periods of activity (a button moves the atlas to the period), the source
  with its three citations and licence. All of a conflict's points share its id, so selecting it keeps them lit.
- Layer `territory` in `OVERLAYS` (points, dated, interactive, source UCDP), its drawing, its key, the store's
  `layers.territory`, and a section of "Across lenses" (the conflicts whose state is the place's, for the year;
  "not loaded" until the data is in memory). `PointItem` gained `dot` (always a dot, never a pictogram).
- **Rule 5 and honesty of scope**: the card's standing caveat (`map.tr.scope`) says this is not a list of separatist
  movements, that peaceful movements are absent and that the source's category holds conflicts not usually called
  separatist (the 2025 rows include "Islamic State" and "Palestine"). A test checks that no other string calls the
  records separatist movements. Nothing is matched to the atlas's own 40 conflict files, and the dossier says so.
- **Periodic update (asked by the owner, 2026-12-09).** `.github/workflows/update-ucdp.yml` runs
  `scripts/refresh-ucdp.ts` on the 5th of each month. It reads UCDP's downloads page; when the Armed Conflict
  Dataset and the event dataset there carry a newer version than the atlas holds, it downloads both, takes the
  citations from each dataset's "Please cite" box, runs `build-ucdp.ts`, and the workflow checks and commits to
  `main`. It stops with exit 3 and writes nothing when the page no longer reads as expected, the two datasets carry
  different versions, or the new version has a territory name not in `TERR_AR` or a state not in `ISO` (a person
  adds it and runs again). Tested here end to end against the live page with `--force` (download, unzip, build):
  the files came out identical. **Not tested on GitHub** (it runs only after the merge). `sources.json` names no
  version and no counts for this dataset, so a rebuild does not leave it stale.
- Known limits, reported to the owner: interstate conflicts are out of scope (so Russia and Ukraine are not in
  it); the state fill uses today's borders; points are places of events, not the territory's limits; a point cannot
  be told apart from its conflict's other points when pointed at (the pointer gives the conflict's year totals);
  23,000 dots in all, a few thousand in a year, not measured on a slow phone; the sides' names are English; the
  lens was checked by eye on desktop and phone widths in Arabic only; the initial bundle grew by about 7 KB
  compressed in this batch, from 367 to 374 KB of script (code and strings, no data).
- Fixed on the way: the top bar's label for a selected actor and for a GeoEPR area was missing (`kind.actor`,
  `kind.epr`) and showed its key.
- Tests: `tests/territory.test.tsx` (21 tests) and one more end-to-end test. Updated, not deleted: the tests that
  count lenses, layers, the rail's and gallery's entries, the palette's rows and the "Across lenses" sections.

## Phase E batch 3, done: the "Military sites in OpenStreetMap" lens (`milsites`)

- How it came about: the owner asked whether bases could be taken from https://github.com/bilawalsidhu/gods-eye-view
  (read on 2026-12-09, commit `68a8708`). Its code is MIT, but its licence file says MIT "covers the source code
  only"; its military data is **OpenStreetMap, distributed by Overture Maps, under ODbL 1.0**, and its own notes say:
  "Mapped data does not establish current activity or complete coverage." The owner was told this is the
  OpenStreetMap option the research had weighed, was given two choices (keep the entry locked, or a lens honestly
  named), then asked for periodic updates of "both" datasets (2026-12-09). **That answer was taken as the choice to
  build the lens; the owner was told so.** The data is taken from Overture directly, not from that repository.
- The name and the standing caveat are the point of the design: **"مواقع عسكرية في OpenStreetMap / Military sites in
  OpenStreetMap", subtitle "what volunteers mapped, not a verified list of bases"**. The card's first element
  (`map.ms.scope`) says it is not a verified list, that coverage differs widely between states (more points mean
  more was mapped, not more bases), that the data cannot say who operates a site (so foreign bases cannot be told
  apart) and that it does not establish use today. The layer's key and each site's file repeat it. A test checks
  the caveat comes first and that no string says a state operates or hosts a site.
- Licence, read on the publisher's pages: https://docs.overturemaps.org/attribution/ gives the base theme as
  "License for theme: ODbL" with "© OpenStreetMap contributors. Available under the Open Database License." The
  credit line "© OpenStreetMap contributors, Overture Maps Foundation" is on the card, in each file and on a saved
  image; `public/data/milsites/` is a derived database and stays under ODbL (the README and `sources.json` say so).
- Data, on demand (never in `FILES`): `public/data/milsites/sites.json` (1.9 MB, 737 KB compressed, columnar) and
  `meta.json`. Built by `scripts/build-milsites.py` (Python with duckdb: a helper, not a dependency of the site)
  from Overture release 2026-11-18.0, base theme, `land_use`, subtype `military`: 102,261 areas, of which **28,031
  are kept**: those with a name and of one hectare or more. Left out and counted in the meta file: 62,472 unnamed,
  9,926 under a hectare, 1,832 of classes that mark a feature and not a site (trench, obstacle course, nuclear
  explosion site). The source's classes are folded into seven (`MIL_CLASSES`); 19,245 sites are "military land, not
  classed further" because their mapper gave no finer tag.
- Worked out in the atlas and labelled so: **the state a site lies in**, from its point against the atlas's own
  outlines (ray casting in the script; a coastal site just outside the simplified outline takes the one state found
  within about 20 km, and none where two are that near; 165 sites have no state). It is where the site is, never who
  operates it: every place that shows it says so.
- Names are as mapped, in their own languages (rule 8's limit, as with pipelines and GeoEPR). OpenStreetMap's
  Arabic names exist for only 685 areas and are of uneven quality, so they are not used.
- The lens: no state is ever filled and **no ranking of states is shown** (a count of mapped sites would be read as
  military strength; a test checks there is none). A dot per site, coloured by class, sized by mapped area
  (`MIL_AREA`: under 1, 1, 10, 100 km2). The classes are switches (filter `milsiteClasses`, in the link's `SPEC`).
  With a state selected the card says how many mapped sites lie inside it. It does not follow the year (the sites
  carry no dates) and says so. The card offers the "In view" list.
- New selection kind `milsite` (id is the OpenStreetMap object: n, w or r and its number), link `#milsite-<id>`,
  dossier `src/features/dossier/kinds/milsite.tsx` (class, the state it lies in, mapped area, position, a link to
  the object on openstreetmap.org, the caveat, the credit and licence). Layer `milsites` in `OVERLAYS`, its key, the
  store's `layers.milsites`, and a section of "Across lenses" that only counts the sites lying in the place's states.
- **No entry is left under development.** The rail, the phone menu and the gallery draw no locked entry; the
  gallery hides its "under development" section when it is empty. The model still supports `kind: 'soon'`.
- **Periodic update.** `.github/workflows/update-milsites.yml` runs `scripts/build-milsites.py --refresh` on the 6th
  of each month: it reads Overture's release catalogue (`https://stac.overturemaps.org/catalog.json`, field
  `latest`), and when the release is newer than the file's it scans the release (19 GB over HTTPS, about ten
  minutes here), rebuilds, and the workflow checks and commits to `main`. It stops with exit 3, writing nothing,
  when the catalogue cannot be read, the query fails, or the number of sites moved by more than a third. Tested
  here: the "nothing newer" path, and a full extraction through the script itself (`--release 2026-11-18.0`), which gave a
  byte-identical `sites.json`. **Not tested on
  GitHub** (it runs only after the merge); whether Overture's bucket answers GitHub's runners as fast is unknown.
- Known limits, reported to the owner: everything in the caveat; 28,000 dots at world zoom (as many as the power
  plants layer), not measured on a slow phone; the file is the largest of Phase E (737 KB compressed, on demand);
  a site's class is its mapper's tag (Naval Station Norfolk is "military land, not classed further"); the initial
  bundle grew by about 5 KB compressed (code and strings, no data); checked by eye on desktop and phone widths in
  Arabic only.
- Tests: `tests/milsites.test.tsx` (16 tests) and one more end-to-end test. Updated, not deleted: the tests about
  entries under development (they now check that none is left), and the tests that count lenses, layers, the
  palette's rows and the "Across lenses" sections.

## Phase F: how to start (the owner gave the go-ahead on 2026-12-10)

The owner said to open a new session and start Phase F. Nothing of Phase F is built yet.

- The brief (see "Remaining phase briefs"): performance and accessibility. The acceptance criterion is an **initial
  load under 500 KB compressed**; it was about 1.9 MB before Phase E (countries.json alone 594 KB; actors and drivers
  286 KB), and Phase E added only code and strings (the script is about 380 KB compressed). So most data must load
  on demand, as Phase E's datasets already do.
- Also in F, postponed from D by the owner: fetch SIPRI's latest military spending figure per state automatically
  inside the existing weekly refresh (`scripts/fetch-indicators.ts`); the latest year only (SIPRI's fair-use limit).
- First step, before any code: measure. Build, then list what the first load fetches and its compressed size, file by
  file (script, styles, each data file), on the live build. Then send the owner a plan in Arabic, in plain words: what
  would move out of the first load, in which batches, what the reader would notice (a lens or a file that says
  "loading" for a moment), what the risks are, and what accessibility work is proposed (the limits recorded in every
  batch above say what was never checked: a screen reader, a slow phone, English by eye). **Build nothing until the
  owner agrees to the plan.**
- Rule 7 holds: an enhancement, not a rebuild; no new dependencies; every lens, layer, link and feature keeps working.
  Every existing test must keep passing; a test is updated, not deleted.
- State of the three monthly workflows merged with Phase E (`update-arms.yml`, `update-ucdp.yml`,
  `update-milsites.yml`): **none has run on GitHub yet** (first runs on the 5th and 6th of the month, or by hand from
  the Actions tab). If the owner reports a failed run, read its log: each script says why it stopped.
- Each batch is tested, committed and pushed before the next. A pull request only when the owner asks.

## Phase F batch 1, done (2026-12-11): most data loads on demand

The owner agreed to the plan (four batches: 1 data on demand, 2 code splitting, 3 a lighter map of states, 4
accessibility) and said to start batch 1. Work is on branch `claude/project-thread-udnq49` (cut from `main` at
`bfe5c41`); nothing is pushed until the owner says so. SIPRI's automatic refresh is no longer part of F: it was merged
into `main` as pull request #74 before F began.

- **Measured** (everything the page fetches before it is idle, gzip level 9, fonts from Google not counted): 2.15 MB
  on `main`, **1.44 MB after this batch** (30 files instead of 33; brotli 1.00 MB). The script is 381 KB and
  `geo/countries.json` 592 KB of it: batches 2 and 3.
- **The first load** now holds what the overview map draws at rest: the states, the index, the weekly figures, the
  profiles, the borders, the disputed areas, the timeline and the five conflict files (the year bar marks events and
  conflicts, a state's tooltip says whether it has a profile). The first screen is pixel for pixel the one `main`
  draws (checked at desktop and phone widths, Arabic and English).
- **Three parts load on demand** (`src/data/files.ts` `PARTS`, fetched by `src/data/parts.ts`):
  - `world`: relations, religions, resources, nuclear, nuclear plants, sources, source classes, ethnic groups,
    chokepoints, military, figure notes. Fetched when the reader first leaves the overview at rest: another lens, a
    file, a view, a year, a lens layer, a tour, the search or the tours list. A share link brings it with the first
    load.
  - `graph`: actors and drivers. Fetched with the first file that reads them (the kinds of `WHY_KINDS`), the network
    view or the search; with the first load for a link that names an actor, a path or a "Why here?" category.
  - `corrections`: with the sources view.
- **How it works.** `build()` links the first load's files, then `linkWorld()` on empty stand-ins; `attachPart()` adds
  a part to the model IN PLACE and `refresh()` rebuilds the graph, the search index and the counts. A test checks
  that a model that receives the parts later, in any order, equals the full build. The model keeps its identity
  (`db.root`): the map, the store and the share links hold it; `Boot` hands features a new shallow copy each time a
  part arrives, so their memos are worked out again. The map rebuilds its scene on `subscribeParts`.
- **A state that needs the world before it is in is held** (`src/app/store.ts`): `useAtlas.setState` keeps it aside,
  features and the map go on seeing the last state they can draw, `atlas.get()` returns the held one, and it is
  applied whole when the data arrives. `features/layout/Hold.tsx` shows "loading" over the map meanwhile (after a
  quarter of a second), or the failure with Retry and Close. A file waiting for the graph keeps its heading and shows
  the line in place of its tabs (`ui/PartStatus.tsx`).
- **Tests:** `tests/parts.test.tsx` (19) and four end-to-end tests; both hold a ceiling on the first load that is to
  be lowered with each batch. 863 unit tests, 27 end-to-end tests, the strict validator and the build pass.
- **Known limits:** the wait was seen only with the files held back by the test, not on a slow phone; the keyboard
  still reaches the app under the waiting line (what it changes is held too); the first click after a fresh visit
  costs about 315 KB compressed in one go, and a first file another 380 KB for the actors and drivers; the first load
  is still 1.44 MB, so the 500 KB criterion stays open.
- **Open question put to the owner:** to reach 500 KB the timeline, the conflicts and the profiles (about 180 KB)
  must leave the first load too. Either the year bar's marks and the "has a profile" hint appear only after the
  first interaction, or the rest is fetched in the background right after the map is drawn (the page is usable at
  once, but the bytes are still downloaded).

## Phase F batch 2, done (2026-12-11): the file panel and the views load on demand

The owner merged batch 1 (pull request #75) and said to start batch 2. The branch was restarted from `main`.

- **Measured:** the first script goes from 381 KB to **281 KB** compressed; the first load from 1.44 MB to **1.34 MB**
  (gzip level 9, as in batch 1).
- **Two chunks leave the first load** (`src/features/layout/Layout.tsx`, through `src/app/chunk.ts`): the file panel
  (`features/dossier`, 64 KB compressed) with the first record selected, and the views (`features/views`, 36 KB) with
  the first view opened; `ui/Cite.tsx` is a third, shared by both (5 KB). Each is asked for as soon as the state that
  needs it is asked for, even while that state is held for its data, so code and data arrive together. Until the
  code is in, Layout renders the same hidden `#dossier` / `#viewpanel` it always rendered at rest.
- A failed fetch shows a toast and the next record or view asks again (React.lazy would have kept the failure).
- `src/app/opener.ts` records, from the start, whether the last input was the keyboard and what held the focus when
  the first record was selected: the file panel, which did this itself when it was always mounted, starts from it. An
  end-to-end test opens the first file by keyboard and checks the focus lands on its title.
- The year bar (`features/views/timeline` `Scrubber`) stays in the first script: it shows at rest.
- **Not done, and why:** the styles stay one file (21 KB compressed): the views draw evidence with the file panel's
  classes, so splitting the stylesheets by feature needs those rules moved first. What is left in the first script:
  react-dom (about 60 KB compressed, needed), d3 (needed by the map), `map/Legend.tsx` and `map/engine/scene.ts`
  (every lens's key and drawing in one file each), and the strings of every lens in both languages
  (`map/strings.ts` and the others, about 90 KB before compression). Splitting the key and the scene by lens, and the
  strings by language, would save perhaps another 60 to 70 KB compressed; each is a rewrite of how features register,
  not a move, and was left for the owner to weigh.
- **Tests:** two more end-to-end tests (29), 863 unit tests, the strict validator and the build pass. The first-load
  ceiling in `tests/e2e/smoke.spec.ts` is lowered to 1.38 MB.

## Phase F batch 3, done (2026-12-11): the map's shapes are fetched packed, nothing simplified

The owner merged batch 2 (pull request #76) and said to start batch 3.

- **Measured:** the first load goes from 1.34 MB to **891 KB** compressed (27 files; brotli 739 KB). The four shape
  files were 788 KB of it (`geo/countries.json` 592, `boundary_lines.json` 113, `disputed_areas.json` 78,
  `disputed_extra.json` 5); the one file that replaces them in the browser is **336 KB**.
- **`public/data/geo/world.topo.json`**, written by `scripts/build-geo.ts` (`npm run build-geo`): the four files
  laid out like TopoJSON. Every coordinate is kept exactly (the sources are in thousandths of a degree: they are
  stored as whole numbers and divided back by 1000, which gives the same number digit for digit); a border two
  shapes share is stored once; each point is written as its step from the one before; an arc is one flat list
  (hence the file's own type, `PackedTopology`, read by `unpackCollection` in `src/data/topo.ts`). The script
  refuses a coordinate finer than a thousandth of a degree instead of rounding it. No dependency was added: the
  packer is about a hundred lines.
- **The GeoJSON files stay the source.** Node scripts, the validator and the tests go on reading them; the browser
  fetches the pack (`PACKED` in `src/data/files.ts`, `src/data/load.ts`). `tests/geo-pack.test.ts` checks that the
  pack unpacks to exactly each source and that it is the pack the sources give today: after editing a shape file, run
  `npm run build-geo`, or that test fails.
- **Checked:** the model the browser builds from the pack equals the model built from the files (`tests/parts.test.tsx`);
  the first screen and five first interactions are pixel for pixel those of `main` on desktop in Arabic and English
  (on the phone width 8 pixels of the bottom bar differ, and they differ between two loads of the same build too).
  871 unit tests, 29 end-to-end tests, the strict validator and the build pass. The first-load ceilings are lowered
  (920 KB in the end-to-end test).
- **What the 500 KB criterion still needs**, for the owner to decide: the first load is now the script 281, the
  shapes 336, the timeline, conflicts and profiles 180, the rest of the first data 70, the styles 21. Without drawing
  coarser borders the shapes cannot go much lower. The two remaining levers are (1) fetching the timeline, the
  conflicts and the profiles in the background right after the map is drawn, and (2) drawing a coarser world first
  and fetching the full shapes right after it: both make the page usable sooner, neither lowers what is downloaded in
  the end, and (2) changes what is drawn for a moment.

## Phase F batch 4, done (2026-12-11): accessibility checked and its gaps closed

The owner merged batch 3 (pull request #77) and said to start batch 4.

- **How it was checked.** No dependency was added: axe-core was installed outside the repository (`/tmp`) and injected
  by a Playwright script into 30 screens (the first screen, a state, a conflict and an actor file, the four views,
  a tour, the search, the layers panel, the lens gallery, the tours menu, the help dialog and each of the 16 lenses'
  keys), in Arabic and English, at 1280 and 390 wide, in the light and the dark theme. A second script walked the Tab
  order and opened each dialog by keyboard; a third measured touch targets and sideways overflow at 320 and 390.
- **What was already right** (found, not built here): every dialog keeps the focus inside, closes on Esc and gives the
  focus back to what opened it; the Tab order follows the page; every control has a visible focus ring; the map says
  what its keys do; the file panel is headings, tabs, tables and lists; nothing scrolls sideways at 320; no touch
  target is under 24 px.
- **What was fixed.**
  - Contrast (4.5:1 for small text): the light theme's third text colour `--fg-3` is `#566979` (was `#5d7080`, 4.3:1
    on the page's background); the status colours have a text form, `--good-ink`, `--warn-ink` and `--critical-ink`
    (both themes), used by the pills and the source marks, so that `--good`, `--warn` and `--critical` stay as they
    were for the map and the keys; the subtitle of the open lens's card in the gallery uses `--fg-2`.
  - Names: the timeline's Reset button (icon only on a phone) had no name; the search button, the language button
    and the search's close button had a name that did not hold the words they show (a voice command says those
    words): their name now comes from their content, with the action in a visually hidden span.
  - The world bar of the Religion lens is one image: its segments carried `aria-pressed` on a `span`, which is not
    allowed; they carry `data-pressed` now (the key under the bar has the buttons).
  - A first Tab stop, "Skip to the map" (`skipMap`, `.skip`, in `Layout.tsx`): a button, not a link, because the
    address's hash is the share link.
- **After the fixes** axe reports nothing on those screens, except one rule left as it is: the gallery's cards are
  named "Open the X lens" while the card also shows the lens's subtitle and question (the name holds the lens's name).
- **English by eye:** twelve screens at both widths read correctly (no clipped or overlapping text). With a file open
  at 1280 wide the top bar's trail is cut short with an ellipsis, as in Arabic.
- **A slow phone, emulated** (Chromium, CPU slowed six times, 1.6 Mbit/s, 150 ms delay, files gzipped): the map shows
  after about **16 s**, against about **24 s** for `main` before Phase F (`bfe5c41`); the first paint (the loading
  screen) comes within a second in both. About 10 s of the 16 is the phone's own work (unpacking and building the
  model, the first draw), not the download: that is the next lever if the owner wants it faster, with the two listed
  under batch 3.
- **Checked:** 873 unit tests, 30 end-to-end tests (one new: the skip button, the names, the Religion bar, the phone's
  Reset button), the strict validator, `build-geo --check` and the build pass.
- **Known limits:** no real screen reader was run here (the tree a screen reader reads was inspected, and axe run);
  the slow phone is an emulation, not a device; the map itself offers a blind reader nothing but its instructions:
  states, conflicts and the rest are reached through the search and the lists.

## The military sites lens renamed (the owner's decision, 2026-12-11)

The owner asked for OpenStreetMap to leave the lens's name. The lens is now **"مواقع عسكرية / Military sites"**, and so
is its layer's label. The source moved into the subtitle ("What OpenStreetMap's volunteers mapped, not a verified list
of bases"); the card's caveat, the record kind's label, the credit and every other string are unchanged. Where this
file calls the lens "Military sites in OpenStreetMap" above, that is its earlier name. Do not put OpenStreetMap back
in the name unless the owner asks.

## After Phase F: the Ports lens (`ports`), asked for by the owner on 2026-12-11

The owner asked whether an API for the world's ports exists, then asked for a ports lens with a periodic update, and
agreed that the World Port Index is the best source. **Built on branch `claude/project-thread-sh8jhf`; whether it is
pushed and merged is in the project thread, not here.**

- Source: the **World Port Index (Pub. 150)** of the US National Geospatial-Intelligence Agency (NGA),
  https://msi.nga.mil/Publications/WPI . A work of the United States government, in the public domain. 3,809 ports
  under 195 country or territory names. Weighed and left out: IMF PortWatch (it has traffic figures, but the IMF's
  terms require written permission for systematic download: a third party's reading of them on 2026-12-07 was found,
  the IMF's own page did not open here, so it is **not verified first-hand**; ask the owner before using it) and
  UN/LOCODE (codes only, licence unclear).
- Data, on demand (never in `FILES`): `public/data/ports/ports.json` (430 KB, 120 KB compressed, columnar) and
  `meta.json`, built by `scripts/build-ports.py` (Python's standard library only). Every value is the source's. A
  blank, "Unknown" or zero is kept as **"not stated", never as "no"**: each Yes/No column is two bit masks (`fy`,
  `fn`). The one thing worked out here is the atlas's state for the source's country name (`LANDS` in the script);
  21 ports are in territories the atlas does not draw separately and show the source's name. Three index numbers
  are carried by two ports each in the source: the second gets a letter (`48277b`).
- Where the file comes from: the publisher's interface (`/api/publications/world-port-index?output=csv`); when the
  site is under maintenance it answers 503 with a notice that offers the same CSV as `apology_objects/WPI.zip`, and
  the script takes that. **On 2026-12-11 the site was under maintenance, so only the zip path was exercised; the
  interface URL is written from memory and was not seen answering.** The CSV in the zip was dated 2026-11-06.
- The lens: last in `LENSES` (no number key), in Energy and economy after Chokepoints. A dot per port, coloured and
  sized by the source's harbor size class (large ones drawn on top); no state is filled and no ranking is shown.
  Filters, both in the link's `SPEC`: `portSizes` (a set) and `portFacility` (one of `PORT_CARGO`, or none): with a
  facility chosen only the ports the source answers Yes for are shown, and the card says how many ports the source
  answers for at all. It does not follow the year and says so. Model `src/data/ports.ts`, hook
  `src/features/ports/usePorts.ts`, card `PortsCard` in `Legend.tsx`, builder `ports` in `scene.ts`.
- New selection kind `port` (link `#port-<number>`), dossier `src/features/dossier/kinds/port.tsx` with two tabs: the
  port (classes, country per the source, water body, depths, the Sailing Directions volume) and its facilities and
  services (each Yes, No or not stated). Layer `ports` in `OVERLAYS` with its key, `layers.ports`, and a section of
  "Across lenses" that counts the ports listed under the place's states.
- Honesty of scope (rule 5 and rule 6): the card's first element (`map.pt.scope`) says the index is a navigator's
  reference with no traffic or trade figure, so it does not measure how busy or important a port is, and that "not
  stated" does not mean "none". "Harbor size" is called the source's class everywhere. A port's country is called
  the source's attribution (it lists ports under Western Sahara, Taiwan and the Falkland Islands, among others). A
  test checks no string ranks ports by trade.
- Names of ports and water bodies stay as the source writes them, in Latin script (rule 8's limit, as with pipelines,
  GeoEPR and the military sites). Class names and every label are in both languages.
- **Periodic update.** `.github/workflows/update-ports.yml` runs `scripts/build-ports.py --refresh` on the 7th of
  each month: it downloads the index, and rewrites the files only when the data differs from what the atlas holds;
  the workflow then checks and commits to `main`. It stops with exit 3, writing nothing, when the source cannot be
  read, its columns changed, a value appears that the script does not know (a new country name, harbor type or
  class), or the number of ports moved by more than a third. Tested here against the live site: "unchanged, nothing
  to do". **Not tested on GitHub** (it runs only after the merge), and whether msi.nga.mil answers GitHub's runners
  is unknown.
- The cloud session reached msi.nga.mil only after the owner allowed that host in the environment's network
  settings (2026-12-11).
- Known limits, reported to the owner: no traffic or cargo figure; many entries not stated (container facilities
  are answered for 673 of 3,809 ports); some entries may be old; names untranslated; the column the source calls
  "Railway" is shown under that name because its meaning was not checked against the publication's text; checked
  by eye on a desktop width in Arabic and English, not on a phone and not with a screen reader.
- Tests: `tests/ports.test.tsx` (18 tests) and one more end-to-end test. Updated, not deleted: the tests that count
  lenses, layers, the rail's and gallery's entries, the palette's rows and the "Across lenses" sections, and the
  military sites test that said it was the last lens.

## Acceptance criteria

- Validator: zero broken references and zero unsourced records.
- 100% of timeline events and causal links sourced or labelled assessment.
- Each of the 40 conflicts has at least 8 structured, sourced drivers across four categories. Done: 12 to 23 each.
- Zero relations weighted 4 or 5 that rest on Wikipedia alone.
- Year 1980 shows only relations valid in 1980. Done for map, network, full timeline and dossiers (batch C2).
- Evidence within two clicks of any conflict. Done and tested for all 40 (batch C5).
- Initial load under 500 KB compressed (open, Phase F).
- No regressions. No lens appears functional without real data.
- Tests for the validator, path explorer, time filtering and share-link restore. The share-link restore tests exist
  (`tests/hash.test.ts`, and one end-to-end test), and so do the path explorer tests (`tests/paths.test.tsx`).

## Decisions the owner already made

- Ethnic polygons stay, labelled "indicative", and stay the default. The GeoEPR trial (batch C6) stays as a second
  source of the Ethnic lens: the owner decided this on 2026-12-09. Its group names are not translated to Arabic
  unless the owner asks for it.
- The site is non-commercial, so CShapes (CC BY-NC-SA) is acceptable.
- Saudi Arabia in BRICS: shown as invited, pending, not a formal member.
- Large research work is done in batches because of usage cost.
- Phase D (2026-12-09): military spending leaves the powers lens for a lens of its own, with the old view and links
  leading to it (the owner said yes to this). The five sidebar categories are adopted as proposed (see D3).
- Military spending is one latest figure per state; SIPRI is not asked for the yearly series (see D2). Fetching that
  latest figure automatically was postponed to Phase F by the owner (2026-12-09), then asked for by the owner on
  2026-12-10: `scripts/fetch-military.ts` (`npm run fetch-military`) now runs in the weekly refresh workflow and
  rewrites `curated/military.json` only when the figures changed.

## State after Phase B (commit `96c10f7`; C1 sits on top of it)

- **Knowledge graph:**
  - 146 actors and 324 actor links (`public/data/curated/actors.json`).
  - 751 drivers (`drivers.json`).
  - 113 timeline events, 27 of them founding events of current conflicts.
  - 79 causal links between events (`timeline.json` `links`).
  - Every conflict lists its parties as `actors` refs.
- **State network:**
  - `relations.json` holds 225 current ties and 120 ended ties (`validTo`): colonial rule, wars, border agreements,
    ended alliances.
  - 4 dissolved pacts are blocs with `validTo`.
  - Every tie has a computed `confidence` (criterion in `scripts/integrity.ts` `confidenceOf`; the validator enforces
    it).
  - 10 current ties still have no start date.
- **Model:** `src/data/entities.ts` (`<kind>:<id>` refs, `validIn`); `DB.graph`; `DB.relations` splits
  `edges`/`blocs` (today) from `pastEdges`/`pastBlocs`, and `allEdges`/`allBlocs` feed the year filter
  (`tiesInTime` in `src/features/map/engine/scene.ts`).
- **UI:** evidence lists with quotes (`cite` in `src/features/dossier/parts.tsx`); actor dossier; Drivers tab on
  conflicts; past ties in the country dossier; the network view follows the year.
- **Open items:** see `docs/gap-report.md`:
  - 4 records where a source differs from the record text.
  - Several conflicts' `status` prose is older than its sources; these are recorded in `docs/evidence-ledger.json`
    but not rewritten.
  - Court rulings in `disputed.json` still link to Wikipedia alongside other sources.
  - Coordinates are not independently checked.

## Commands

```bash
npm run typecheck && npm run lint && npm test
```

```bash
npm run format-data && npm run build-schemas && npm run gap-report && npm run check-data -- --strict
```

```bash
npm run build
```

After any data edit, run `format-data`. For the end-to-end tests, build first, then create a temporary
`pw.audit.config.ts` in the repo root and delete it afterwards:

```ts
import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: 'tests/e2e', use: { baseURL: 'http://localhost:4173', launchOptions: { executablePath: '/opt/pw-browsers/chromium' } }, webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false } });
```

```bash
npx playwright test -c pw.audit.config.ts --trace off
```

Last results (after Phase E, on `main` at `dd5719b`): 838 unit tests, 23 end-to-end tests, strict validator and build all pass.

The end-to-end run and the unit tests share one memory limit here: stop `vite preview` before running `npm test`.

## Research method (when new facts are needed)

- Read pages only with `python3 scripts/research/fetch.py "<url>" [words]`. It saves text to the git-ignored
  `.research/pages/` and prints matching lines. A page that fails or has almost no text is not cited, and blocks are
  never worked around.
- Quotes are at most 30 words and copied from the saved text. Check them with
  `python3 scripts/research/check_quote.py <file.json>` before merging.
- Evidence objects look like `{url, publisher, published|null, class, quote?}`.
- Hosts that refuse automated fetches include un.org, britannica.com, state.gov, refworld.org, reuters.com and
  apnews.com.
- Hosts that work include history.state.gov, avalon.law.yale.edu, nato.int, cfr.org, bbc.com, aljazeera.com and
  carnegieendowment.org.

## Commits

End every commit message with the session's attribution lines (`Co-Authored-By` and `Claude-Session`) as the
environment gives them. Do not put model names anywhere else.

## The Ports lens: ship traffic from IMF PortWatch (2026-12-11)

**What the owner asked.** After the Ports lens shipped (PR #79) the owner asked for a more informative source. IMF
PortWatch adds what the World Port Index lacks (ship traffic), but its terms need the IMF's permission. On 2026-12-11
the owner wrote that the IMF agreed ("لقد وافق صندوق النقد بامكانك العمل"). **The permission is as the owner reported
it: its text was asked for and had not been received when this was written, and nothing of it is kept in the
repository.** When the owner sends it, record its scope and any required wording in `sources.json` (`imf-portwatch`,
`license` and `restrictions`) and here.

**What was built.** A second view of the Ports lens, chosen on the card ("فهرس الموانئ" | "حركة السفن"), kept in the
link (`portView`, `portShip`):

- `scripts/build-portwatch.py` (`--refresh`, or `--rows file.json`) downloads PortWatch's ports table from the ArcGIS
  service the IMF publishes it on (`services9.arcgis.com/weJ1QsnbMYJlCHdG/.../PortWatch_ports_database`) and writes
  `public/data/ports/traffic.json` (columnar, about 75 KB gzip) and `traffic-meta.json`. 2,071 ports (ids `port###`
  and `fso###`, the latter offshore terminals). Values are the source's, unchanged.
- Per port: the yearly average number of ships calling over 2019-2025 (total and five ship types; the total is their
  sum, checked), the top three traded industries, the share of the country's maritime imports and exports. All are the
  source's estimates from AIS signals; the source says the trade estimates are not based on official statistics, and
  the card, the layer note, the pointer and the file all say "estimates, not official statistics" first.
- The one thing worked out here: the link from a PortWatch port to a World Port Index port, two ways only. Basis 0:
  the same UN/LOCODE within 100 km (1,183). Basis 1: each is the other's nearest port within 15 km under the same
  state (415). 473 have no counterpart. The basis and the distance are stored (`wb`, `wk`) and always shown. **A link
  by position is fuzzy** (PortWatch "Singapore" links to the index's "Jurong Island", 3.1 km; "Aqaba" to "Al Aqabah",
  8.3 km, because the two sources give different codes): the wording is "the nearest port, X km away, linked by
  position alone, so the two may not be the same port", never "the same port". The two sources' values are never merged.
- New record kind `pwport` (link `#pwport-<id>`, which brings the lens and the traffic view), file panel
  `src/features/dossier/kinds/pwport.tsx`; a port of the index shows a "Ship traffic (IMF PortWatch estimate)" section
  with the linked port's figure and the basis. Model and loader in `src/data/portwatch.ts`, hook in
  `src/features/ports/useTraffic.ts`. Loaded on demand only (traffic view, or a port of either source selected); not
  in `FILES`.
- Credit, as the publisher asks: "Sources: UN Global Platform; IMF PortWatch (portwatch.imf.org)." with a link to the
  IMF's terms of use. Dataset `imf-portwatch` in `sources.json`; an image saved in the traffic view credits it.
- Periodic update: the monthly job `update-ports.yml` (7th) now runs `build-portwatch.py --refresh` after the index
  (the links depend on `ports.json`). It stops for a person when the service cannot be read, a field is missing, an
  industry is unknown, or the port count moved by more than a third.
- Validator section 5f (`check-data.ts`); tests `tests/portwatch.test.tsx` (14) and one browser test.
- String keys: `map.shp.*` (card, map), `dz.pw.*` and `dz.pt.traffic*` (files). `map.tr.*` and `map.pw.*` belong to
  the territory and powers lenses; do not reuse them.

**Checked on 2026-12-11:** typecheck, lint, strict validator, 907 unit tests, build, 32 browser tests; the refresh
against the live service answered "unchanged".

**Not tested / open:** the monthly job has not run on GitHub; no phone or screen-reader pass of the new view; the
lens subtitle still names only the World Port Index while the traffic view is on (the card names the source); the
period "2019-2025" is the publisher's description on the retrieval date. It lives in the `source` block of
`traffic-meta.json`, which the script keeps as it finds it, so update it there by hand if the publisher changes it. Daily port activity and chokepoint transits (other
PortWatch tables) are not used.

## The Ports lens: container traffic from the World Bank, and its symbols redrawn (2026-12-11)

**What the owner asked** (2026-12-11): add the World Bank's container traffic, name it "حركة الحاويات", and review the
lens's symbology "to be more creative and professional". Built on `claude/project-thread-mykfl1` from main `5a26246`;
whether it is pushed and merged is in the project thread, not here.

**Container traffic, a third view** ("فهرس الموانئ" | "حركة السفن" | "حركة الحاويات"; link `portView=containers`):

- Source: the World Bank indicator **IS.SHP.GOOD.TU**, "Container port traffic (TEU: 20 foot equivalent units)", in the
  World Development Indicators; the data are UNCTAD's. **Licence CC BY-4.0**, read first-hand on 2026-12-11 in the
  indicator's own metadata (`License_Type`, at `api.worldbank.org/v2/sources/2/series/IS.SHP.GOOD.TU/metadata`).
  Dataset `wb-container-traffic` in `sources.json`.
- `scripts/build-containers.py` (`--refresh`, or `--rows` with `--economies`) writes
  `public/data/ports/containers.json` (26 KB, 11 KB gzip) and `containers-meta.json`. 168 economies, 2,232 figures,
  2005-2024 (before 2010 only a handful). Every value is the API's, unrounded (some carry fractions); a year without a
  figure is null and is never filled or carried forward. The World Bank's aggregates are left out by its own country
  list (`region.id == "NA"`).
- **One figure per state and year, for all of its ports together: never a port's.** The source counts transshipment
  twice and includes empty containers. The card's first element (`map.ctn.scope`), the pointer and the state's file
  all say so; a test checks the wording.
- The map fills each state by the class of its figure (`CT_BREAKS`: 100 thousand, 1, 5, 20, 50 million TEU). With the
  timeline's year off it is each state's **latest** figure, and the card says how many are older than the newest year
  (on the retrieval date 103 of 168 had 2024, 37 stopped at 2019). With the year on, only that year's figures colour
  the map. No port is drawn in this view. As a layer over another lens, the Ports layer draws the index's ports.
- The state's file has a "Container traffic" section (`containersSec` in `kinds/country.tsx`), like the arms
  companies': a button until the file is asked for, then the figure with its year, the yearly columns, the credit and
  the licence. Gibraltar has figures but is not a state the atlas draws, so it shows nowhere.
- Loaded on demand only (`src/data/containers.ts`, `src/features/ports/useContainers.ts`); not in `FILES`.
- Periodic update: `update-ports.yml` (the 7th) now also runs `build-containers.py --refresh`. It stops for a person
  when the API cannot be read, answers for another indicator, gives a value that is not a non-negative number, or the
  number of economies moved by more than a third. Validator section 5g. **Not run on GitHub yet.**
- String keys `map.ctn.*` and `dz.ctn.*`. (`map.tr.*`, `map.pw.*`, `map.shp.*` are taken.)

**The symbols** (`PORT_MARK`, `shipColor`, `trafficMark` in `scene.ts`; `PortGlyph` in `Legend.tsx`; `bubble` and
`core` on a `PointItem`, drawn in `engine.ts` `drawPoints`):

- Port index: each harbor size class has its own mark, so the classes differ in form and not in shade alone. Large: a
  disc with a light centre. Medium, small, very small: plain discs of falling size and tone. Size not stated: a grey
  ring. The colour ramp is unchanged.
- Ship traffic: graduated circles, translucent with a firm rim, so a crowded coast reads as many ports and not one
  blot; the top class (5,000 ships or more) carries a solid centre. One hue per ship type of the source (all ships
  navy, container green, dry bulk amber, general cargo violet, Ro-Ro pink, tankers orange), shown on the chips too.
  Size alone carries the figure; the hue says which ship type is counted.
- The key, the layer's key and the chips draw the same marks as the map. The lens's subtitle now names its three
  views instead of the World Port Index alone (the open point of the PortWatch section).

**Checked on 2026-12-11:** typecheck, lint, strict validator, 924 unit tests (`tests/containers.test.tsx` is new, 17
tests), build, 33 browser tests (one new). By eye in Arabic and English, on a desktop width and a phone width: the
three views, the state's file, the phone sheet. The refresh against the live API answered "unchanged".

**Not tested / open:** the monthly job has not run on GitHub with the new step; no screen-reader pass; the dark theme
was not looked at by eye for the new marks; the browser tests ran here with a temporary config pointing at the
container's Chromium (the repository's config asks for Edge locally). The cloud session reached `api.worldbank.org`
only after the owner allowed that host in the environment's network settings.

## The International blocs lens, batch 1: military alliances (2026-12-14)

Plan (owner-approved, Arabic): https://claude.ai/artifact/BbQCxPKFd5UN57nrgFv6yY — 99 blocs in 4 batches. Owner's decisions:
global organisations stay out except the ICC (batch 3, "non-membership is the news"); no observers or partners in v1;
small blocs kept; a standalone lens in "Power and defense" (the powers lens is unchanged).

- Data: `public/data/blocs/memberships.json` (dataset `atlas-blocs` in `sources.json`), loaded only when the lens opens
  (about 9 KB gzip). Each bloc has its evidence list (url, publisher, class) and membership spells per state
  (`from`, `to`, `status` member/frozen/suspended, `src` indexes into the evidence). `relations.json` is unchanged; the
  validator (`check-data` section 5h) checks that today's members equal the `blocs` members of `relations.json`.
- Batch 1: 20 military alliances, 172 spells. Live: NATO, CSTO (Armenia frozen since 2024-02), AUKUS, Five Eyes, Quad
  (2007–2008 and since 2017), US major non-NATO allies, AES (Sahel), the 2026 Mecca pact, Rio Treaty, ANZUS (NZ
  suspended since 1986), FPDA, JEF, RSS. Dissolved: Warsaw Pact, SEATO, CENTO, Tripartite Pact, Triple Alliance,
  Triple Entente, WEU.
- Left out, with reasons: IMCTC (no reachable official member list or dates); the Little Entente (only Romania could be
  coloured). Seven founding MNNA states (AUS EGY ISR JPN KOR NZL TWN) are listed undated: counted today, not placed in a
  year. Venezuela's 2019 return to the Rio Treaty carries a note on the disputed legitimacy.
- Heirs: the USSR is coloured as Russia; Austria-Hungary, Czechoslovakia, the GDR and Yugoslavia are not coloured.
- Lens: `blocs` in `LENSES` (last), filters `blocCat` / `blocPick` (in share links), card `BlocsCard` in `Legend.tsx`,
  scene builder `blocs`, module `src/data/memberships.ts`, hook `src/features/blocs/useMemberships.ts`.
- Checks: typecheck, lint, all unit tests (new `tests/blocs.test.tsx`), `check-data`, build; looked at by eye in
  Arabic and English, today and 1960, on desktop only.
- Next: batch 2 (economic), batch 3 (political + ICC), batch 4 (monthly check against Wikidata and review).

## The International blocs lens, batch 2: economic blocs (2026-12-14)

- 46 economic and trade blocs added to `public/data/blocs/memberships.json` (category `economic`, 721 spells); the
  lens now shows category chips (military / economic). The six blocs `relations.json` also lists (EU, BRICS, OPEC+,
  ASEAN, ECOWAS, EAEU) keep the same members there (validator 5h).
- New spell status `invited` (Saudi Arabia in BRICS): listed and hatched when the bloc is picked, never counted on the
  count map. Count classes are now per category: military 1, 2, 3, 4+; economic (and later political) 1–2, 3–4, 5–7, 8+
  (`CLASS_FLOORS` in `src/data/memberships.ts`), else nearly every state sat in the top class.
- Sources, by preference: the bloc or its depositary (EU countries page for EU/euro/Schengen years, the Dutch treaty
  register for every OECD date, ASEAN, ALBA, BIMSTEC, Australian Border Force for RCEP, NZ MFAT for CPTPP, Eurostat
  for the EEA, Germany's government for the G7); the African Union Handbook 2022 for the African RECs; academic
  (globalEDGE timelines, University of Toronto G7/G20 groups, ECFR, tralac for AfCFTA ratifications); news for recent
  exits and suspensions (Angola, UAE and Ecuador from OPEC, Venezuela in Mercosur, Guinea-Bissau in ECOWAS, Bolivia in
  ALBA, Eritrea from IGAD, Somalia into the EAC).
- Undated (counted today, not placed): the GECF's 12, GAFTA's 18, CEN-SAD's 25, OACPS's 79 (as its site lists them,
  which omits South Africa and South Sudan), most of COMESA and IGAD, and later joiners the sources do not date
  (SICA: Belize, Dominican Republic; ALADI: Cuba, Panama; SACU: Namibia; SADC: Comoros; AfCFTA: the 26 after the first 24).
- Not recorded, with notes in each bloc: ALBA's Honduras (2008–2010), Ecuador (2009–2018) and Bolivia's 2019–2020 break;
  the original 1992 CEFTA; the first EAC (1967–1977); earlier ECOWAS suspensions; Myanmar in RCEP (no entry into force).
- Checks: typecheck, lint, all unit tests (944, with new economic tests in `tests/blocs.test.tsx`), `check-data`,
  build, all 33 e2e; looked at by eye (economic today, EU, BRICS, 1980) on desktop only.
- Next: batch 3 (political organisations and the ICC), batch 4 (monthly check against Wikidata and review).

## The International blocs lens, batch 3: regional and political organisations, and the ICC (2026-12-14)

- 25 political blocs added to `public/data/blocs/memberships.json` (category `political`, 876 spells): the ICC, the
  Commonwealth, the OIC, the AU (with the OAU before 2002), the SCO, the Arab League, the Organization of Turkic
  States, the GCC, the CIS, GUAM, CICA, the OAS, the Council of Europe, the OSCE, the Nordic Council, the Visegrád
  Group, the Union for the Mediterranean, the Arctic Council, the OIF, the CPLP, the Pacific Islands Forum, the
  Melanesian Spearhead Group, IORA, MIKTA and the G77. Count classes for this category are 1–2, 3, 4, 5+
  (most states sit in three to six of them).
- New spell status `withdrawing`: notice to leave given, not yet in effect. Still a member, so counted on the count
  map; hatched when the bloc is picked. Used for the seven ICC states whose notice takes effect in 2027 (Niger,
  Burkina Faso, Mali, Venezuela, Chad, Nauru, Tajikistan), for the notices that took effect (Burundi 2017, the
  Philippines 2019) and those withdrawn before they did (South Africa and The Gambia 2016–2017, Hungary 2025–2026),
  and for Moldova in the CIS (effect 2027-04-08).
- New bloc field `view: "outside"` (only the ICC, the owner's "non-membership is the news"): picked, every sovereign
  state is coloured by its standing (`standingIn` in `src/data/memberships.ts`): never a party (warn tone), withdrew
  (critical), notice given (critical, light, hatched), party (the lens's own colour, light), as the nuclear lens draws
  the NPT. The states read are `Country.isState` (new in `build.ts`: the 193 UN members and the Holy See; Natural
  Earth calls Cuba and Kazakhstan a "Sovereignty" and Israel "Disputed", so the NPT's own test misses them) plus any
  state with a spell (Palestine, the Cook Islands). A territory says it is not counted.
- ICC dates are entry into force per article 126 (deposit by 2002-04-11 gives 2002-07-01; else the first day of the
  month after deposit + 60 days), from the UN Treaty Collection table (XVIII-10), checked against the ASP list of 125.
- `relations.json`: the Turkic bloc drops Hungary and Turkmenistan, which are observers (Daryo 2023 says so); the
  NATO overlaps in `tests/powers.test.tsx` change with it.
- Sources: the bloc's own site where reachable (Commonwealth country pages, OIC members page, AU member states, SCO,
  GCC charter page, CIS map, GUAM history, Council of Europe portal pages, OSCE, Arctic Council, UfM, IORA, PIF
  timeline, MSG, G77); depositaries and texts (UNTC for the ICC, the OAS Charter deposit table via the UMN human-rights
  library, the Helsinki Final Act for the 35 signatories); academic (Université Laval for the OIF, globalEDGE for the
  Arab League years); news for recent exits and suspensions (AU suspensions, Morocco back in the AU 2017, Venezuela and
  Nicaragua out of the OAS, Syria back in the Arab League 2023, Uzbekistan into the Turkic states 2019, Moldova out of
  the CIS, the Sahel three out of the OIF). coe.int, oas.org, norden.org and turkicstates.org refuse curl from the
  cloud; coe.int, gcc-sg.org and g77.org were read in a browser; norden.org shows a bot check and was not used
  (riksdagen.se instead).
- Undated (counted today, not placed): the G77's 134, the UfM's 43, the Nordic Council's 8, 25 OSCE states that joined
  after 1975, Czechia and Slovakia in the V4, Cameroon in the Commonwealth (its page gives 1960, the year of
  independence, which looks wrong, so it is left out until checked).
- Left out, with reasons: CELAC (no sourced member list), UNASUR (membership in flux, no official list), the
  Non-Aligned Movement (no secretariat list found), the League of Nations (the UN Geneva chronology gives withdrawals,
  not every admission), the Arab Cooperation Council (no sourced end date), BSEC (no sourced founding date; its page
  lists 13 of its members). Not recorded: Gabon's 2023–2025 AU suspension; former Commonwealth members that did not
  return (Ireland, Zimbabwe).
- Files (the plan's other half of batch 3): a state's file has a section "International blocs, with dates"
  (`blocDates` in `kinds/country.tsx`, `recordOf` in `memberships.ts`): every bloc it is in by category, today or in
  the year, with its dates and any status other than member, then those it left or that dissolved; each row opens the
  Blocs lens on the bloc. A bloc's file (the 24 of `relations.json`) has "Membership dates" (`datesSec` in
  `kinds/bloc.tsx`): every spell of every member, with the source named and the sources linked. Neither loads the
  memberships file by itself: until it arrives (that button, or the lens) the section shows a button, so the first
  load is unchanged.
- Checks: typecheck, lint, all unit tests (956, new political, ICC and file tests in `tests/blocs.test.tsx`),
  `check-data --strict`, `gap-report`, build, all 33 e2e; looked at by eye (political today, the ICC picked, Turkey's
  file, the Arab League's file) in Arabic and English on desktop only.
- Next: batch 4 (monthly check against Wikidata and review).

## The International blocs lens, batch 4: the monthly check against Wikidata, and a review (2026-12-14)

- `scripts/check-blocs.ts` (`npm run check-blocs`): asks Wikidata (SPARQL, P463 "member of" with P580/P582, statements
  with a role such as observer and deprecated ones left out) about every bloc's members and compares them with
  `blocs/memberships.json`: `only-wikidata ISO`, `only-file ISO`, `start ISO FILE/WIKIDATA` (the file's year is the
  start of the state's unbroken run of spells; no year in Wikidata is no difference). It never writes the data.
  Wikidata records the Netherlands (Q55, its code on the Kingdom Q29999) and the Kingdom of Denmark without a code
  of their own, and the Soviet Union as SUN: the script reads them as NLD, DNK and RUS.
- All 91 blocs now carry a `wikidata` id (eight were added: Quad, Mecca pact, OECD, OPEC, USMCA, UEMOA, CEN-SAD,
  BIMSTEC).
- First run (2026-12-14): 980 statements, 894 differences, nearly all Wikidata's gaps (members with no statement, no
  dates, exits not recorded: Angola and the UAE in OPEC, Nicaragua in the OAS, the Sahel three in the OIF). Reviewed
  and kept as known in `scripts/blocs-wikidata-known.json`. Settled after the review: Sudan joined the Arab League on
  19 January 1956 (its page on the League's own site, lasportal.org, which has every member's date and agrees with
  all the others; that site has no working https, so the file cites Britannica, which also says 1956; globalEDGE's
  1957 was wrong). Turkey stays 13 April 1950 in the Council of Europe, from its page on coe.int (Wikidata's 1949 is
  kept as known). Still worth a look: the undated OSCE and Nordic members, which Wikidata dates (a hint, not a
  source).
- `.github/workflows/check-blocs.yml`: on the 9th of each month (and by hand), runs the check and puts the report on
  the run's summary page. A new difference opens an issue (or comments on the open one) if the repository has issues
  turned on; issues are off today, so the run fails instead and GitHub notifies the owner. After a review:
  `npm run check-blocs -- --write-known`, then commit the known list.
- Review: the lens, the ICC picked and the files looked at on a phone (iPhone 13 emulation) and on desktop, in Arabic
  and English; nothing to fix. New e2e test "the International blocs lens: loaded on demand; the ICC shown from
  outside; a state's file lists its blocs with dates when asked" (34 e2e in all). Unit tests for the check in
  `tests/check-blocs.test.ts`.
- Checks: typecheck, lint, all 965 unit tests, `check-data --strict`, build, all 34 e2e.
- Still open from the plan: observers and partners (after v1, the owner's call).

## The Displacement lens (`displacement`), batch 1 of the World Monitor plan (2026-12-14)

The owner asked how the World Monitor connector could develop the atlas. Its free and Pro plans forbid republishing
its outputs (EULA section 5), so the plan (Claude Doc "خطة تطوير الأطلس عبر World Monitor") takes ideas from it and
fetches the open upstream sources directly. The owner said "ابدأ الدفعة 1".

- Source: UNHCR's Refugee Population Statistics Database through its keyless API (`api.unhcr.org/population/v1`),
  CC BY 4.0 per https://www.unhcr.org/terms-use-datasets (read 2026-12-14). Credit "UNHCR Refugee Population
  Statistics Database"; no UNHCR name or emblem as branding; no implied endorsement.
- `scripts/build-displacement.py` writes `public/data/displacement/displacement.json` (about 108 KB, 39 KB gzip, on
  demand) and `meta.json`. Per state (UNHCR's codes; UNK unknown and XXA stateless kept as origins) and year from 2000:
  `fled` (refugees + asylum-seekers + other people in need of international protection, by origin), `hosted` (the same
  three, by asylum), `idps` (UNHCR's IDPs only). `unrwa`: UNRWA's Palestine refugees by field, never added to the three.
  `routes`: the newest year's five largest origin-to-asylum routes each way. Stateless, returnees, host communities and
  others of concern are left out. The newest year is `midYear` when read before 1 July of the next year (the API
  gives mid-2026 as year 2026 with no flag; UNHCR releases end-year figures in June).
- Lens in "People and identity", base only, three counts (`dispMeasure`: fled / hosted / idps, in the link), six
  classes (`DISP_BREAKS`), the timeline's year when the year filter is on. Card: scope caveat first (UNHCR counts
  only, UNRWA apart, UNHCR's IDPs only), definition of the count, classes, largest states, a selected state's figure,
  routes and UNRWA line, licence. The state's file gets "النزوح واللجوء (المفوضية)" after "الأثر الإنساني", with a
  note that the World Bank figures above may differ (older; they add UNRWA and IDMC).
- Monthly job `.github/workflows/update-displacement.yml`, the 8th at 04:29 UTC; stops with exit 3 on a bad answer
  or when the states with a figure for the newest year move by more than a third.
- Validator section 5i in `scripts/check-data.ts`; dataset `unhcr-displacement` in `sources.json`; tests in
  `tests/displacement.test.tsx`; lens counts in the rail, gallery and e2e smoke tests are now 20.
- Checks: typecheck, lint, all 978 unit tests, `check-data --strict`, build, all 34 e2e.
- Not done: IDMC's fuller IDP figures (licence not read yet). Next batches in the plan: governance indicators and real
  chokepoint traffic, UCDP violence intensity, sanctions, critical minerals.

## Governance indicators and chokepoint transits, batch 2 of the World Monitor plan (2026-12-14)

The owner said "ابدا الدفعة 2". No new lens: both feed existing places and load on demand (not in the first load).

- Governance: the World Bank's Worldwide Governance Indicators, CC BY-4.0 per the indicators' metadata (`License_Type`,
  read 2026-12-14). `scripts/build-governance.py` reads `GOV_WGI_{VA,PV,GE,RQ,RL,CC}.{SC,SC_LB,SC_UB}` (API source 3)
  and writes `public/data/governance/wgi.json` (60 KB, 26 KB gzip) and `meta.json`: per economy and dimension
  `[score, lower, upper, year]`, newest year only (2025, 207 economies). The score is the source's absolute 0-100 score
  (larger is better), NOT a percentile; the bounds are its 90% confidence interval. Aggregates are left out; XKX is
  Kosovo. The state's file gets "مؤشرات الحوكمة (البنك الدولي)" after displacement: a button first, then six rows with
  score, range, a small range bar and a rank worked out here (labelled so), and a note that overlapping ranges are not
  a real difference. It does not follow the timeline (a note says so when the year filter is on).
- Chokepoint transits: IMF PortWatch "Daily Chokepoints Data" (item 3da2b9ca97684916b75c4013f95d18ab), used with the
  IMF's permission as for the ports table. The ArcGIS query service hit a shared quota (HTTP 429), so
  `scripts/build-transits.py` downloads the ArcGIS Hub cached CSV instead. A fixed map links 10 atlas chokepoints to
  PortWatch ids (danish-straits = Oresund only; turkish-caspian has none). It writes
  `public/data/chokepoints/transits.json` (12 KB): per chokepoint the newest 7-day average ships a day `[all, tankers]`,
  the 2019-2023 average, and each complete month's average since 2019-01. Stops (exit 3) when a column or chokepoint
  is missing or the newest day is over 45 days old.
  Shown in the Chokepoints lens card (a list, largest fall first, bar = ships, colour = size of the fall), in the
  hover line, and in the chokepoint's file ("عبور السفن (PortWatch)": week, baseline, change, tankers, monthly bars,
  credit and IMF terms). Loads when the lens opens or a chokepoint is selected (`startTransitsData`).
- Weekly job `.github/workflows/update-transits.yml` (Wednesdays 05:43 UTC; PortWatch updates on Tuesdays) runs both
  scripts and commits `public/data/chokepoints` and `public/data/governance` when they changed.
- Validator sections 5j (governance) and 5k (transits); datasets `wb-wgi` and `imf-portwatch-chokepoints`;
  `worldbank.org` added to `source_classes.json`; both metas in `format-data`; tests in
  `tests/governance-transits.test.tsx` (11).
- Checks: typecheck, lint, all 989 unit tests, `check-data --strict`, build, all 34 e2e.
- Ranges in Arabic text are isolated (U+2066/U+2069) so "2019–2023" does not flip.

## The ICC's notices of withdrawal run out by themselves, and the court is checked against the UN monthly (2026-12-14)

The owner asked whether the lens updates itself (it does not: the monthly check only reports), then chose to make the
seven ICC notices of withdrawal (Niger, Burkina Faso, Mali, Venezuela, Chad, Nauru, Tajikistan, all effective in 2027)
switch on their own day, and to check the court against its depositary every month.

- "Today" in `src/data/memberships.ts` is now a date, not "no end": a spell holds today when it has begun by today and
  not ended by it (`todayIso`, `reached`; tests pin it with `pinToday`). So a `withdrawing` spell recorded with the day
  it takes effect keeps the state a party until that day and then lets it go (standing "withdrew", the bloc moves to
  "left" in its file), with nobody editing the file. `leftIn` and `recordOf` ignore ends still ahead. With the year
  on, the year of effect still shows the notice.
- Data: the seven running notices carry their day of effect (the UN page's "date of effect") as `to`; their notes no
  longer say "remains a party until then" but give both days, so they read right after the day too.
- Validator 5h: a date still ahead must be a whole day; today's members for the relations check use the same rule.
- A state's file: among the blocs left, a last spell that was a notice now reads "Withdrew" (Burundi and the
  Philippines showed "Notice of withdrawal given, not yet in effect").
- `scripts/check-blocs.ts` also reads the UN Treaty Collection's page for the Rome Statute (reachable with curl): the
  participants' deposits and end note 1's table of notices (with "(Withdrawn)" for those taken back). It compares the
  parties today, the day of entry into force (article 126, computed from the deposit), and each running notice
  (NOTICE>EFFECT) with the file, under `icc-untc` in the same report and known list. On 2026-12-14: no difference. A
  page that yields under 100 deposits stops the run (layout changed). UN names the country index does not hold are in
  `UN_NAMES`; an unknown one is reported as `unknown-name`.
- Tests: the bloc tests pin today at 2026-12-14; the e2e blocs test pins the page's clock (`clock.setFixedTime`), and
  with the clock set to 1 July 2027 Niger's file shows "انسحبت" (checked by hand).

## The Organized violence lens (`violence`), batch 3 of the World Monitor plan (2026-12-14)

The owner said "start 3" (the plan's batch 3: violence intensity from UCDP). World Monitor is not a source.

- Source: UCDP's Georeferenced Event Dataset (GED 26.1, 1989 to 2025, final) and its Candidate Events Dataset (monthly,
  provisional: `GEDEvent_v26_01_26_09.csv` for January to September 2026 and `GEDEvent_v26_0_10.csv` for October). Both
  CC BY 4.0 per https://ucdp.uu.se/downloads/ (read 2026-12-14). **UCDP's API now answers 401 without an access token
  (`x-ucdp-access-token`), so it is not used**: the CSV files on the downloads page need no key and are reachable from
  the cloud session.
- `scripts/build-violence.ts` reads the downloads page, downloads GED's zip and every Candidate CSV listed, and writes
  `public/data/violence/` (all on demand): `violence.json` (109 KB, per state and year: events, best/low/high deaths,
  best by type state-based/non-state/one-sided, civilians), `cells.json` (790 KB, 232 KB gzip: per year the PRIO-GRID
  half-degree cells of events with where_prec 1-3, `[gid, stateIndex, events, sb, ns, os]`) and `meta.json` (versions,
  candidate file names, citations from the page's "Please cite" boxes, `finalLast`, `provisional {year, through}`, the
  events moved to a part of a split state, counts). Every event is counted. Candidate events count only for years after
  GED's last; an event in two Candidate files is taken from the newer (sorted by the last month in the file name).
- The state is UCDP's `country_id` mapped to today's code (`GW`), except a state of the time that has since split
  (`SPLIT`): an event falling inside the part's shape in `geo/countries.json` counts for the part (ISR>PSE 11,506
  events, SDN>SSD, SRB>KOS/BIH/HRV/SVN/MNE, RUS>AZE/GEO/ARM... before 1992, IDN>TLS, ETH>ERI, SOM>SOL). A pure
  point-in-shape rule was tried and rejected: it moved Crimea's events to Russia and Western Sahara's to Morocco by the
  map's shapes. Disputed areas stay with the state UCDP names.
- A few of UCDP's own events have low > best or high < best, so the sums keep that; the range is shown only when it
  brackets the best estimate (`hasRange`). The validator does not check it.
- Lens in "Conflict and security" after the territorial conflicts, with a layer (`violence`, dated points) and a filter
  `violType` (all/sb/ns/os, in the link). Fills: deaths classes at 25, 100, 1,000, 10,000 (`VIOL_BREAKS`); a state with
  events and no deaths gets the first class. Circles: one per cell, graduated (`bubble`), sized by deaths
  (`CELL_BREAKS` 1, 25, 100, 1,000), kind `country` with the cell's main state as id (no new record kind). The year:
  the timeline's when on, else the last final year (2025); 2026 is labelled "2026 حتى الآن" with a note on the month
  it runs to. Card: scope caveat, types, key, world sums, top states, selected state, about notes, source and the
  three citations. The state's file gets "العنف المنظّم (UCDP)" after "الأثر الإنساني": figures, a column per year,
  and a note on how it differs from the World Bank's battle deaths. "Across lenses" counts events and deaths.
- Monthly job `.github/workflows/update-violence.yml`, the 5th at 05:17 UTC (UCDP releases Candidate files around the
  20th). It rebuilds only when GED's version or the Candidate file list changed; stops (exit 3) on an unreadable page or
  file, a missing column, an unknown `country_id`, or the states with events in the last final year moving by more than
  a third. Not yet run on GitHub.
- Validator section 5l; dataset `ucdp-violence` in `sources.json`; `violence/` in LICENSE-CONTENT.md and
  `public/data/README.md`; tests `tests/violence.test.tsx` (16) and one e2e; lens counts now 22 (with the Critical minerals lens, merged first).
- **First load kept under the 920,000 ceiling**: the card (`src/features/violence/ViolenceCard.tsx`) and its long
  strings (`src/features/violence/strings.ts`) load with the lens through `React.lazy`; the first script keeps only the
  fills, the pointer's lines and the layer's key (about +2.4 KB gzip, from 302,540 to 304,981 bytes for `index`). The
  state's file imports the strings itself. Another lens landing at the same time may need the same treatment.
- **After merging main with the Critical minerals lens (2026-12-15)** the first load was over the ceiling again, so three
  older cards left the first script too: International blocs and Displacement (`src/features/map/PeopleCards.tsx`) and
  the Ports lens's ship-traffic and container views (`src/features/map/PortViewCards.tsx`), each behind `React.lazy`
  with the card's own loading line as the fallback. Then main with the Sanctions lists lens (PR 95) was merged in as well: first
  load 919,372 bytes (ceiling 920,000). Validator sections: violence 5l, minerals 5m, sanctions 5n; lens counts are 23,
  `violence` last in `LENSES`. **About 600 bytes of room are left**: the next addition to the first script needs
  another card moved out (the Ports index card and the Pipelines card are the next candidates).
- Checks: typecheck, lint, all 1040 unit tests, `check-data --strict`, build, all 35 e2e.
- Screenshots: project files `violence-lens/`.

## The Critical minerals lens (`minerals`), batch 5 of the World Monitor plan (2026-12-14)

The owner asked for batch 5 (a critical-minerals lens from USGS, refreshed yearly). World Monitor is not a source.

- Source: the US Geological Survey's Mineral Commodity Summaries 2026 data release on ScienceBase (item
  696a75d5d4be0228872d3bf8, https://doi.org/10.5066/P1WKQ63T). Its rights field says CC0-1.0 (read 2026-12-14). Files used:
  `MCS2026_Commodities_Data.csv` (Windows-1252) and `MCS2026_T4_Country_Export_Control.csv`.
- `scripts/build-minerals.py` writes `public/data/minerals/minerals.json` (18 KB, 5.6 KB gzip, on demand) and `meta.json`.
  Eighteen minerals (list fixed in the script and in `src/data/minerals.ts`): per state mine (gallium: primary) production
  for the edition's two years and reserves, with USGS's codes kept as strings (`W` withheld, `NA`, `-` zero, `small`,
  `>N`); "Other countries" as `other`; the world totals; the export-control table. Shares are worked out in the site from
  numbers only. A country name missing from `ISO` in the script stops the build (exit 3).
- `public/data/minerals/words.json` is hand-written: each mineral's uses (USGS table 6) and Arabic for USGS's units,
  world-total notes, control types and the 19 control texts of edition 2026 (a new text shows in English until added).
- Lens in "Energy and economy" after Strategic resources, base only: mineral picker (`mineral`), production or reserves
  (`minMeasure`), six share classes (`MIN_BREAKS`), a dashed critical-colour border on states whose export controls name
  the mineral (matched by `CONTROL_WORDS`, a reading of USGS's text, labelled so). The state's file gets "المعادن الحرجة"
  after container traffic: share and rank per mineral, reserves-only minerals, controls.
- First-load budget: main was at about 916.5 KB of the 920 KB ceiling. The card (`features/minerals/Card.tsx`, lazy) and
  its strings (`features/minerals/strings.ts`, loaded with the data, the hover line needs them) are outside the first
  load; the first load is now 919.0 KB. Batches 3 and 4 will need the same treatment or the ceiling test fails.
- Reserves are shown as shares only: the data release gives vanadium reserves in "metric tons" where the printed report
  says "thousand metric tons".
- Job `.github/workflows/update-minerals.yml`: the 15th of February, March and April at 05:41 UTC. ScienceBase search is
  slow (~50 s) and sometimes answers 502: `fetch` tries three times a minute apart.
- Validator section 5l; dataset `usgs-mcs-minerals`; tests `tests/minerals.test.tsx` (14); lens counts now 21.
- Checks: typecheck, lint, all 1009 unit tests, `check-data --strict`, build, all 34 e2e.
## The Sanctions lists lens (`sanctions`), batch 4 of the World Monitor plan (2026-12-14)

Batch 4 of the plan "خطة تطوير الأطلس عبر World Monitor": counts per state from official sanctions lists, with a
monthly refresh. World Monitor is not a source (its sanctions tool is subscription-only and its terms forbid
republishing); the lists are read from their publishers.

- Lists and terms (read 2026-12-14): OFAC's SDN list (US Treasury; a US government work, public domain, CC0 1.0 on
  data.gov), the EU's consolidated financial sanctions list (European Commission's Financial Sanctions Files; CC BY 4.0
  under the Commission's legal notice; "only the Official Journal is authentic"), the UK Sanctions List (FCDO; Open
  Government Licence v3.0; OFSI's consolidated list closed on 28 January 2026). **Left out: the UN Security Council's
  consolidated list**: scsanctions.un.org carries no terms of its own and the UN website's terms allow personal,
  non-commercial use "without any right to resell or redistribute" or to "compile or create derivative works". The EU
  and UK lists include the UN's designations and mark them (EU `unitedNationId`, UK `DesignationSource` UN), so each
  state's figure on those lists says how many came from the UN. Asking the UN (sc-sanctionslists@un.org) for
  permission would let the list come back.
- All three are keyless XML downloads, reachable with curl from the cloud session (OFAC 30 MB, EU 27 MB, UK 22 MB).
- `scripts/build-sanctions.py` (standard library only) writes `public/data/sanctions/sanctions.json` (40 KB, 7 KB gzip,
  on demand) and `meta.json` (sources per list; per list its own date, totals, listings with no country, and the
  places it names that the atlas has no state for). Per list and state: `n` listings linked, `p` individuals, `e`
  entities, `v` ships and aircraft, `un` (of n, the UN's; null for OFAC, which does not mark them), `r` the three
  largest programmes or regimes as the list names them (OFAC and EU codes, UK regime names shortened). **No names are
  kept.** "Linked" = nationality or citizenship, or an address in the state; places of birth and ships' flags are not
  links (so OFAC's vessels mostly link to nothing). Country names go through the country index plus `ALIASES` in the
  script; Gaza, West Bank and "Palestinian" are PSE; Crimea, Kashmir, Kafia Kingi, the CIS, Gibraltar, Netherlands
  Antilles and Serbia and Montenegro are reported as unplaced. The lists are never added together (no shared ids).
- Lens in "Power and defense" after the blocs, base only, `sanList` filter (ofac / eu / uk, in the link), classes
  `SAN_BREAKS` 10/50/100/500/1000. Card: scope caveat (not a measure of sanctions on the state; front companies link
  their host), list chips, definition, classes, sum line, top states, a selected state's kinds, UN count and largest
  programmes, notes (link rule, no-country count, unplaced places, the UN list left out), credit and licence of the
  list shown. The saved image credits only the list shown. The timeline does not move it. The state's file gets
  "قوائم العقوبات" after the governance indicators: a load button, then the three lists apart with each list's date.
- Monthly job `.github/workflows/update-sanctions.yml`, the 9th at 05:37 UTC (check-blocs runs at 05:17). Stops with
  exit 3 when a list cannot be read or parsed, is under its floor (OFAC 5000, EU 2000, UK 2000), is dated more than 90
  days ago, moved by more than a third, or has unplaced links over 3% (add the spelling to `ALIASES`).
- Validator section 5l; datasets `ofac-sdn`, `eu-fsf`, `uk-sanctions-list` in `sources.json` (shown on the Sources
  page); `treasury.gov` and `ec.europa.eu` added to `source_classes.json`; rows in LICENSE-CONTENT.md, README.md and
  public/data/README.md; tests in `tests/sanctions.test.tsx`; lens counts in the rail, gallery and e2e tests are 21.
- First load: the card (`src/features/sanctions/SanctionsCard.tsx`) and its strings (`src/features/sanctions/strings.ts`,
  also fetched with the data for the map's tip) are a chunk of their own, so the lens adds under 1 KB gzip to the first
  load (916 420 to 917 395 bytes) and the 920 000 ceiling stays. Do the same for any new lens. After merging main with
  the Critical minerals lens the first load is 919 818 bytes: 182 bytes under the ceiling, so the next lens must win room
  back (or make more of the first load lazy) before it adds anything.
- First build (2026-12-14): OFAC 19,635 listings dated 2026-12-10 (186 states), EU 6,443 dated 2026-12-10 (110),
  UK 6,476 dated 2026-12-14 (128).

## The Food insecurity lens (`food`), first of the second round of ideas (2026-12-15)

After the five World Monitor batches the owner asked for more lenses "with periodic refresh"; six were proposed and the
owner chose food security first (then, unbuilt: humanitarian needs and funding from OCHA, UN peacekeeping contributions;
sources and licences checked, see the thread and project memory `next-lenses`).

- Source: the IPC's global country file of latest acute food insecurity analyses on HDX (dataset
  `global-acute-food-insecurity-country-data`, resource `ipc_global_national_long_latest.csv`, 51 KB, no key), licence
  "Public Domain / No restrictions (CC0)" as HDX states it (read 2026-12-15). IPC's own API needs a key and is not used.
- `scripts/build-food.py` writes `public/data/food/food.json` (13 KB, 3.5 KB gzip, on demand) and `meta.json`: per
  state the month of its LATEST analysis, the population it gives (0 for some), and up to three periods (current,
  first, second projection; some states have projections only) with dates, people in phases 1 to 5 (`n`) and the
  source's "3+" count (`c`). It is not a history. Stops (exit 3) when the file or its licence on HDX changed, a column
  or phase is missing, "3+" differs from phases 3 to 5, or the states are under 20 or moved by a third.
- Reading for today (`foodFigure` in `src/data/food.ts`, today from `todayIso`, so tests pin it): the period in effect,
  else the last that ended. `age`: `now`; `ended` (within a year: coloured and hatched); `old` (over a year: not
  coloured, said in the tip and the file). The share is of the people ANALYSED (five phases added up, worked out here
  and labelled), because an analysis may cover part of the population (Sudan's projections cover about 17%); coverage
  under 90% is said. Phase 5 is "catastrophe"; the texts say a famine is declared by the IPC's review, not read here.
- Lens in "People and identity" after Displacement, base only, `foodMeasure` (share / people, in the link), last in
  `LENSES`. The state's file gets "الأمن الغذائي (IPC)" after displacement. The timeline does not move it.
- Weekly job `.github/workflows/update-food.yml`, Thursdays 05:47 UTC. Validator section 5o; dataset
  `ipc-acute-food-insecurity`; rows in LICENSE-CONTENT.md, README.md, public/data/README.md; `tests/food.test.tsx`
  (14); lens counts in the rail, gallery and e2e tests are 24.
- First load: the lens itself added about 1.4 KB and went over the 920 000 ceiling, so three more cards left the
  first script: the chokepoint transits list (`src/features/transits/ChokeTransits.tsx` with its strings), and the
  Military sites and Territorial conflicts cards (`src/features/map/ConflictCards.tsx`); the "failed" strings of the
  food, sanctions and transits cards moved to their lazy string files. First load is now 918 838 bytes. The owner was
  asked whether to raise the ceiling to 930 000 and has not decided.
- Checks: typecheck, lint, all 1054 unit tests, `check-data --strict`, build, all 35 e2e.

## The Humanitarian funding lens (`aid`), second of the second round of ideas (2026-12-15)

The owner said "start the next batch" right after the Food insecurity lens merged (PR #97). Still unbuilt from that
round: UN peacekeeping contributions (source checked), then internet outages, disasters, oil and gas production
(licences not read yet).

- Sources, both on HDX under CC BY-IGO (read 2026-12-15), no key: OCHA FTS `global-requirements-and-funding-data`,
  resource `fts_requirements_funding_global.csv` (486 KB; one row per plan, state and year, plus rows of funding outside
  any plan), and OCHA HPC `global-hpc-hno`, resource `hpc_hno_<year>.csv` (2026: 7 KB, national rows; 2024 and 2025 are
  about 30 MB with sub-national rows: the builder reads the national all-sector row only, in either layout).
- `scripts/build-aid.py` writes `public/data/aid/aid.json` (19 KB, 7.7 KB gzip, on demand) and `meta.json`: `year` (the
  year shown), `needYear`, and per state `y` = `[year, requirements, funding, plans]` for the year shown and the nine
  before it, and `n` = `[population, in need, targeted]` when the needs file has the state. Only plan rows WITH a
  requirement for the state are added up; a regional plan's row without a country amount is left out together with its
  funding, and so is funding outside the plans. Stops (exit 3) when a file or its licence on HDX changed, a column is
  missing, an amount is not a non-negative number, a plan repeats, under 15 states have a plan, or the states moved by
  a third. `--fts FILE --hno FILE --year Y` builds from saved files.
- The year shown is decided by the BUILD, not the page: this year from April, last year before (a new year's plans are
  barely funded in its first months). So from January to March 2027 the lens keeps showing 2026, and the first run in
  April 2027 switches to 2027 and needs `hpc_hno_2027.csv` or falls back to the newest needs file before it.
- `src/data/aid.ts`: `aidFigure` (funded share and gap worked out here and labelled), `aidClass` (for `funded` a
  darker class is a LESS funded plan), `aidRanked` (worst first), `AID_RANK_FLOOR` ($100 M: the "least funded" list
  leaves smaller plans out, since small shares of regional plans would fill it; the map still colours them).
- Lens in "People and identity" after Food insecurity, base only, `aidMeasure` (gap / funded / need, in the link),
  last in `LENSES`, icon `plus`. The state's file gets "التمويل الإنساني (أوتشا)" after food, with the ten years listed.
  The timeline does not move it. Card and strings are a lazy chunk (`src/features/aid/`).
- Weekly job `.github/workflows/update-aid.yml`, Fridays 05:51 UTC. Validator section 5p; dataset `ocha-fts-hpc`; rows
  in LICENSE-CONTENT.md, README.md, public/data/README.md; `tests/aid.test.tsx` (14); lens counts are 25.
- Known oddities of the source, kept as they are: a plan can be funded past 100% (Jordan 2019 shows 38 M required and
  526 M received); rich states appear with a small old row from a regional plan (France 2017).
- First load: the lens put it 135 bytes over the 920 000 ceiling, so the Defense spending and Defense industries cards
  left the first script (`src/features/map/DefenseCards.tsx`, lazy; `ARMS_SHOWN` is exported from there now; the
  defense card tests wait for the chunk). First load is now 918 741 bytes. The ceiling question (raise to 930 000) is
  still with the owner.
- Checks: typecheck, lint, all 1068 unit tests, `check-data --strict`, build, all 35 e2e.

## The Peacekeeping contributions lens (`peace`), third of the second round of ideas (2026-12-15)

The owner asked for it in a new session after the Humanitarian funding lens merged (PR #98). Still unbuilt from that
round: internet outages, disasters, oil and gas production (licences not read yet).

- Source: the UN Peace and Security Data Hub's "Historical Uniformed Personnel Contribution" file (Department of Peace
  Operations) on HDX, dataset `peacekeeping-uniformed-contributions-by-gender`, resource `dpo-uchistorical.csv` (13.6 MB,
  no key), CC BY-IGO as HDX states it (read 2026-12-15). One row per contributing state, mission, personnel type and
  month, men and women, from January 2010; the source adds a month about six weeks after it ends. The hub's own API
  (`api.psdata.un.org`) gives the same rows but its page links only the UN's general terms, so HDX is the one used.
- `scripts/build-peace.py` writes `public/data/peace/peace.json` (36 KB, 9.4 KB gzip, on demand) and `meta.json`:
  `month` (the latest), `types` (the source's five), per state `n` (personnel by type that month), `f` (the women among
  them), `m` (`[mission, personnel]`, largest first) and `y` (`[year, personnel in that year's last published month]`,
  years with none left out), plus `missions` (personnel per mission that month) and `world` (the states added up per
  year). An empty cell counts as zero (36 in the file). Stops (exit 3) when the file or its licence on HDX changed, a
  column is missing, a count is not a whole non-negative number, a type is unknown, a row repeats, a month is missing,
  the latest month went back, under 60 states contribute, or the world's total moved by a third. `--file FILE` builds
  from a saved CSV.
- What it is: who SENDS uniformed personnel (military and police), not where missions work and not who pays. Special
  political missions with uniformed personnel are in the file (UNSMIL, UNAMA, BINUH and others), so the texts say "UN
  missions". Missions are shown by their UN acronyms only: the file has no names, and none were written by hand.
- A new pattern for the first-load ceiling: `src/data/peace.ts` holds only the types, the loader and a slot
  (`setPeaceMap`, `peaceMap`); everything that reads the file (`peaceFigure`, `peaceClass`, `peaceRanked`, `peaceRank`,
  `peaceFill`, the map's `paint` and `tip`) is `src/features/peace/model.ts`, a lazy chunk fetched with the data and
  with the card, which registers itself. `scene.ts` only calls `peaceMap()?.paint(...)` and `peaceMap()?.tip(...)`.
  With the model in the first script the load was 920 077 bytes (over); with it lazy it is 919 561, so no other card
  had to move. The next lens should do the same. The ceiling question (raise to 930 000) is still with the owner.
- Lens in "Power and defense" after Defense industries, base only, `peaceMeasure` (total / police / women, in the
  link), last in `LENSES`, icon `flag`. The share-of-women list leaves out states under 100 personnel
  (`PEACE_RANK_FLOOR`; the map still colours them). The card also lists the six largest missions and the world's peak
  year. The state's file gets "المساهمة في بعثات الأمم المتحدة" after sanctions: personnel, military, police, women,
  rank, types, missions and a bar per year. The timeline does not move it.
- Weekly job `.github/workflows/update-peace.yml`, Saturdays 05:53 UTC. Validator section 5q; dataset
  `un-peacekeeping-contributions`; rows in LICENSE-CONTENT.md, README.md, public/data/README.md;
  `tests/peace.test.tsx` (13); lens counts are 26.
- Checks: typecheck, lint, all 1081 unit tests, `check-data --strict`, build, all 35 e2e.

## The Natural disasters lens (`disasters`), fourth of the second round of ideas (2026-12-15)

The owner said "start the next batch" after the Peacekeeping lens merged (PR #99). The next idea in line was internet
outages from IODA; its licence check failed, the owner was asked on a card and chose to move on to disasters.

- **Internet outages (IODA) not built.** IODA's API (`api.ioda.inetintel.cc.gatech.edu/v2/outages/...`, no key) stamps
  every answer "Copyright (c) 2021-2025 Georgia Tech Research Corporation. All Rights Reserved"; its site states no data
  licence, and the licence of its software allows academic research and education only. Using it needs Georgia Tech's
  written permission (as with IMF PortWatch). Alternatives seen: Cloudflare Radar's outage annotations (CC BY-NC 4.0,
  but a free API token is needed, so a repository secret from the owner); the Internet Society Pulse shutdowns API
  answers 401. Read 2026-12-15.
- Source used: the Global Disaster Alert and Coordination System (GDACS, United Nations and European Commission, run by
  the Commission's Joint Research Centre). Its site's copyright link is the European Commission's legal notice (reuse
  allowed with attribution, CC BY 4.0), and GDACS's own HDX organisation publishes its alert feed
  (`gdacs-rss-information`) under CC BY; its terms page is a disclaimer ("as is", not an official warning). Read
  2026-12-15. USGS's earthquake catalogue was not needed: GDACS's earthquakes come from USGS NEIC, with a level.
- API: `https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?fromDate=&toDate=&alertlevel=Orange;Red&eventlist=EQ;TC;FL;VO;DR;WF`,
  no key. It answers with at most 100 events and no paging that works (page 2 hung), and sometimes hangs for a minute:
  the script asks per half-year (at most 46 Orange and Red events so far), retries four times, and stops when an answer
  has 100. A full refresh took about five minutes.
- `scripts/build-disasters.py` writes `public/data/disasters/disasters.json` (19 KB, 4.3 KB gzip, on demand) and
  `meta.json`: `since` (the window's first day: the first of the month twelve months back, so the file moves once a
  month even with no new event), `types` (GDACS's six codes), `units`, `events` (every event still running on or after
  `since`, newest first: `[kind index, level 1 Orange / 2 Red, start, end, [lon, lat], name, states, size]`; the name is
  kept for cyclones and volcanoes only, the description text is not kept), `states` (per state `[year, events begun that
  year per kind]`) and `world`. Green events are not read. `--dir DIR` builds from saved answers, `--save DIR` keeps
  them, `--today` pins the day.
- What it is: an alert level is GDACS's mostly automatic estimate that international help may be needed, not a count
  of deaths or damage, and no official warning; the card, the file section and the dataset record say so first. The
  states are those GDACS lists as affected (one drought lists up to 28). The first Orange or Red drought in the data is
  in 2018 and the first forest fire in 2021, so the yearly bars are not comparable across that line (said under them).
- Lens in "People and identity" after Humanitarian funding, base only, `disType` (all or one of the six kinds, in the
  link), last in `LENSES`, icon `alert`. Fill = the class of the state's events in the window (1, 2, 3-4, 5-7, 8+). A
  point in the warning or critical colour marks earthquakes, floods, eruptions and fires at the source's place
  (`kind: 'country'`, so it answers as the first affected state the atlas knows); cyclones (a track) and droughts (a
  region) get none. The state's file gets "الكوارث الطبيعية" after the peacekeeping section. The timeline does not move it.
- Same pattern as the peace lens: `src/data/disasters.ts` holds the types, the loader and a slot (`setDisMap`,
  `disMap`); `src/features/disasters/model.ts` (lazy) reads the file and registers the map's paint and tip.
- First load: the lens put it 977 bytes over the 920 000 ceiling (920 977), so two more cards left the first script:
  the World Port Index card (`IndexCard`, now in `map/PortViewCards.tsx` with the other two port views) and the
  Pipelines card (`map/PipelinesCard.tsx`, with its `TubeGlyph`; `ConflictsChip` and `TimelineNote` are now exported
  from `Legend.tsx`). First load 918 938. Three pipelines tests now wait for the card. Little is left to move cheaply
  (Power plants and Industry sites cards, the religion card): the ceiling question (930 000) is still with the owner.
- Weekly job `.github/workflows/update-disasters.yml`, Sundays 06:07 UTC. Validator section 5r; dataset `gdacs-alerts`;
  `gdacs.org` classed official; rows in LICENSE-CONTENT.md, README.md, public/data/README.md;
  `tests/disasters.test.tsx` (15); lens counts are 27.
- Checks: typecheck, lint, all 1096 unit tests, `check-data --strict`, build, all 35 e2e.
- Still unbuilt from that round: internet outages (see above), real oil and gas production (EIA, licence not read).

## The Oil and gas production lens (`petro`), sixth of the second round of ideas (2026-12-15)

The owner said "start the next batch" after the Natural disasters lens merged (PR #100). Of the six ideas only this
one and internet outages (deferred by the owner, see above) were left.

- Source: the U.S. Energy Information Administration's (EIA) International Energy Data. EIA's "Copyrights and Reuse"
  page (read 2026-12-15): U.S. government publications are in the public domain; the data may be used and distributed;
  an acknowledgment with the source and the publication date is asked for ("Source: U.S. Energy Information
  Administration (Nov 2026)"), and a translation names who translated and links back. So the credit shows the bulk
  file's month, and the card says the Arabic terms are the atlas's. EIA's logo is not used.
- Access: the API (`api.eia.gov/v2`) needs a key (403 without one), so it is NOT used. The bulk file
  `https://www.eia.gov/opendata/bulk/INTL.zip` (24.7 MB, one JSON series per line) needs none, and
  `https://www.eia.gov/opendata/bulk/manifest.txt` says when it was last rebuilt: the weekly job reads the manifest and
  downloads the file only when that date moved. Both answered from the cloud session; from GitHub Actions not yet seen.
- Series read: `INTL.57-1-XXX-TBPD.A` and `.M` (crude oil including lease condensate, production, thousand barrels a
  day, by year and by month) and `INTL.26-1-XXX-BCM.A` (dry natural gas, billion cubic metres, by year), plus EIA's own
  `WORL` series. A series whose `geography` is not its own code is a region and is skipped. EIA's marks `--`, `NA`,
  `ie`, `W` become null. `XKS` (Kosovo) maps to `KOS`. Former states (no figure in any latest period) are left out.
- `scripts/build-petro.py` writes `public/data/petro/petro.json` (43 KB, 15 KB gzip, on demand) and `meta.json`:
  `month` (the latest month), `months` (25 kept), `year` / `gasYear` (latest years), `first` (2000), per state and for
  `world` three rows `o` (oil per year), `m` (oil per month), `g` (gas per year), null where EIA has no figure. Oil is
  rounded to 0.1, gas to 0.01. `meta.sourceUpdated` is the manifest's date. Stops (exit 3) when the manifest or file
  cannot be read, a world series is missing or has a gap, a value is unknown or negative, a latest period went back, a
  live state's annual series stops early, under 80 states produce, the states do not add up to the world figure
  (within 1%; today they match exactly), or the world's latest year moved by a third. `--file FILE` builds from a
  saved zip.
- What it is: production, not exports, reserves or capacity. "Crude oil including lease condensate" leaves out natural
  gas liquids and biofuels, so it is below "total liquids" figures; gas is marketed dry gas. Many figures are EIA's
  estimates (Sudan's month is flat at 30 for two years) and are revised; a month comes about four months late. The
  card, the file section and the dataset record say so.
- Lens in "Energy and economy" after the pipelines, base only, `petroMeasure` (`oil`: the latest month; `gas`: the
  latest year; in the link), last in `LENSES`, icon `derrick`. Strings `map.og.*`, `dz.og.*`. Fill = the class of the
  figure (oil 100 / 500 / 1,000 / 3,000 / 8,000 thousand barrels a day; gas 5 / 25 / 50 / 150 / 500 bcm). The card
  gives the world's figure, its change on the same month a year earlier (the previous year for gas), the eight largest
  producers and the selected state's figure, share, rank and change. The state's file gets "إنتاج النفط والغاز (EIA)"
  after the minerals section: oil (month, share, change, rank, year average), a bar per year, gas the same; a state
  not in the file gets no section. Shares, changes and ranks are worked out on the site. The timeline does not move it.
  The rail's "Oil and gas" shortcut still opens the pipelines.
- Same pattern as the peace lens: `src/data/petro.ts` holds the types, the loader and a slot (`setPetroMap`,
  `petroMap`); `src/features/petro/model.ts` (lazy) reads the file and registers the map's paint and tip.
- First load: 919 805 bytes of the 920 000 ceiling with no other card moved: 195 bytes are left. The next thing that
  adds to the first script must move something out (Power plants, Industry sites or religion cards) or the owner must
  raise the ceiling (the 930 000 question is still open).
- Weekly job `.github/workflows/update-petro.yml`, Tuesdays 05:49 UTC. Validator section 5s; dataset
  `eia-oil-gas-production`; rows in LICENSE-CONTENT.md, README.md, public/data/README.md; `tests/petro.test.tsx` (14);
  lens counts are 28.
- Checks: typecheck, lint, all 1110 unit tests, `check-data --strict`, build, all 35 e2e.
- Still unbuilt from that round: internet outages only (the owner has not chosen a source).

## The Province borders layer (`provinces`), a base layer (2026-12-17)

- Asked by the owner (province borders per state, or other basemaps). Tile basemaps were advised against (the engine is
  its own Canvas globe and Equal Earth map; tiles are Web Mercator, a third-party service, and break "save as image");
  the owner said to start on the borders.
- Source: Natural Earth 1:10m admin-1 polygons (public domain; 4,596 divisions, Arabic names from Wikidata for 4,589).
  `scripts/build-admin1.ts <file>` (`npm run build-admin1 -- <file>`) writes `public/data/geo/admin1/`: 194 state files
  (1.46 MB in all, the largest Russia at 145 KB) and `index.json`. Only the edges two divisions of the same state share
  are kept, so nothing has to sit on the atlas's coarser country shapes. The layout and the caveats are in
  `public/data/README.md`. The source is dated in places (Sudan 17 states, Morocco pre-2015 regions, Libya, Bahrain).
- Base layer `provinces`, off by default, in the layers menu after the country borders and in the link (`ly=provinces`).
  Borders (thin dashed lines in `fg3`) show for every state in view from 3 times the world view, and for the selected
  state at any zoom; names (italic, largest division first, where they fit) from 4.5 times. A state's file is fetched
  when the map rests, not during a flight or a drag.
- First load: everything but the switch is lazy. `src/features/map/provinces.ts` (the drawing) and `src/data/admin1.ts`
  (the loader) arrive the first time the layer is on; the engine passes its helpers as arguments to `makeProvinces`.
  First load 919 983 bytes: **17 bytes under the 920 000 ceiling**. The next addition to the first script must move
  something out or the ceiling must be raised (the owner's 930 000 question is still open).
- Validator: the admin1 block in section 9 of `scripts/check-data.ts`. Tests: `tests/admin1.test.ts` (7).
- Province areas and the shading by violence came next: see "Provinces shaded by the events known only to a
  province" below.

## The Gaza war's toll since 7 October 2023 (2026-12-17)

- Asked by the owner: the toll (over 50,000) did not show among the casualty figures. It was in the data three ways and
  in no place as one figure: Palestine's "battle deaths" was empty (the World Bank's series has no Palestine and puts
  the Gaza dead under Israel), the violence lens gave UCDP's deaths year by year only, and the Ministry of Health's
  figure was one line in the conflict's recent developments.
- `public/data/curated/tolls.json` (schema in `scripts/schema.ts`, links and dates in `scripts/check-data.ts`): the toll
  as UN OCHA's snapshot of 2 December 2026 carries it (74,808 killed and 176,416 injured in Gaza by the Ministry of
  Health; over 1,200 Israelis by the Israeli authorities). Updated by hand from the newest snapshot; see
  `public/data/README.md`, "War tolls".
- Shown as the section "Toll since 7 October 2023" in Palestine's file, the Gaza Strip's and the Israel–Palestine
  conflict's (`src/features/dossier/kinds/toll.tsx`), with the atlas's own UCDP sum for 2023 to the last year beside it
  and why it is lower. Palestine's empty "battle deaths" takes the atlas's UCDP state-based count for the series' year.
- First load: untouched. `src/data/tolls.ts` imports the JSON file, so it is built into the file panel's script (lazy)
  and opening a file still fetches nothing for it (three tests of other sections assert that). The one exception, in
  `src/features/dossier/index.tsx`: a file whose toll asks for the UCDP count (Palestine, the Gaza Strip, the
  Israel–Palestine conflict) fetches the violence figures by itself instead of asking. No first-load file was edited
  (the conflict and disputed files are in the first load, 17 bytes under the ceiling).
- Tests: `tests/tolls.test.tsx` (7).

## The Oil and gas production lens: an Exports tab (2026-12-17)

The owner asked for a tab in the lens that shows what states export in oil and natural gas.

- Same source and file (EIA's INTL.zip). Two more series per state: `INTL.26-4-XXX-BCM.A` (dry natural gas exports,
  current to the latest year, 2025) and `INTL.57-4-XXX-TBPD.A` (crude oil including lease condensate, exports).
- **EIA stopped its crude oil exports at 2018** for most states (2020 for some 36, last updated July 2021; its world
  series ends at 2018). The owner was asked on a card: (a) gas now and oil at 2018 with a clear warning, (b) gas only,
  (c) ask JODI for permission. Built on (a), the recommended one, while the card was open; see the thread for the
  answer. JODI-Oil (jodidata.org, keyless CSVs per year, monthly and current) was looked at: its user guide says the
  database is "freely available" and asks for a citation, but its terms of use say all intellectual property rights
  are reserved, so it is not used without written permission (as with IMF PortWatch and IODA). Read 2026-12-17.
- `petro.json` gains `expYear` (2018) and per state and world the rows `x` (oil exports per year, `first` to
  `expYear`) and `e` (gas exports per year, `first` to `gasYear`); 119 states now (a state with exports and no
  production is kept, e.g. Singapore); 65 KB, 22 KB gzip. The script stops when the gas exports end on another year
  than the gas production. `meta.counts` gains `oilExp`, `gasExp`, `worldOilExp`, `worldGasExp`.
- `petroMeasure` is now `oil | gas | oilx | gasx` (still one value in the link). The card has two chip rows: "العرض"
  (production / exports, `data-key="petroFlow"`) and the product; switching the tab keeps the product. On `oilx` a
  caveat says the figures are of 2018 and old. Exports are gross (re-exports count: the Netherlands), by pipeline and
  LNG together, and say nothing of destination: the card and the dataset record say so. The state's file gets its gas
  exports (figure, share, change, rank, a bar per year) and its oil exports of 2018 under a warning.
- First load 919 971 bytes of 920 000 (only the two measure ids were added to the first script): 29 bytes left.
- Checks: typecheck, lint, all 1127 unit tests, `check-data --strict`, build, all 35 e2e. `tests/petro.test.tsx` has 17.

## Provinces shaded by the events known only to a province (2026-12-17)

- The second step the owner agreed to with the borders layer. PR 102 (the borders) is merged.
- `scripts/build-admin1.ts` now builds a topology per state (`topology()`): every ring cut into edges stored once. The
  shared edges are the `lines` of the state's file as before; `admin1/areas/<ISO3>.json` adds `ids` (Natural Earth's
  `adm1_code`), the `outer` edges (thinned to 0.02 of a degree) and `rings`. 1.0 MB for the 194 area files.
- `scripts/build-violence.ts` places each `where_prec` 4 event in the province of the event's state that UCDP's point
  falls in (`provinceLocator`, `inRings`) and writes `violence/provinces.json` (95 KB, 27 KB gzip): 39,080 events in
  967 provinces; 498 fell in no province and are counted in `meta.counts.provinceUnplaced`. The other violence files
  did not change. The monthly workflow commits the whole `public/data/violence` folder, so the file follows it.
- On the map: with the provinces layer on and the Organized violence lens (or its overlay), `provinces.ts` hatches the
  provinces that have such events in the lens's year and type, in the circles' colour, stronger by the class of deaths
  (`SHADE_ALPHA`, the cells' classes), clipped to the state's own shape. Same zoom rule as the borders.
- The lens's card (`features/violence/ProvinceEvents.tsx`): with the layer off, the number of such events and a button
  that turns the layer on; with it on, the key of the hatching, what it means, and for a selected state its provinces
  with such events (the six with the most deaths). No tooltip on a province yet: the engine has no hit-test for them.
- First load 919 982 bytes after merging main with the Exports tab, **18 under the ceiling**. Two traps met on the way: importing anything from
  `engine/scene.ts` in the lazy `provinces.ts` splits the scene into its own chunk (+6 KB), and a module shared by two
  lazy chunks gets a chunk of its own whose name lands in the first script (+49 bytes), which is why the card reaches
  the data through `import('../map/provinces')` and why the swatch's style is inline and not in `map.css`.
- Tests: `tests/admin1.test.ts` (11). Validator: the provinces block in 5l and the areas in section 9.


## Search engines and the site's address (2026-12-20)

- `scripts/seo.ts` is a build step (wired in `vite.config.ts`): it adds the canonical link, the two language links, the
  link-preview tags and a `WebSite` record to `index.html`, and writes `robots.txt` and `sitemap.xml`.
- The address comes from `SITE_URL` when set, else from Vercel's `VERCEL_PROJECT_PRODUCTION_URL` (the shortest custom
  domain of the project), else `https://atlasofconflict.org`. A change of domain in Vercel needs a redeploy, no code edit.
- Since 2026-12-20 the site lives at https://atlasofconflict.org (bought at Cloudflare; DNS there, records set to DNS
  only). `www` and the old `anatomy-of-conflict.vercel.app` redirect to it (308), set in Vercel's Domains page.
- `?lang=en` (or `?lang=ar`) in the address sets the language over the stored choice, so the English page can be indexed.
- `public/og.png` (1200 x 630) is the picture shown when the link is shared.
- The head tags count in the first load: after this change it sits about 70 bytes under the 920 KB ceiling.

## Verifying the records carried over from the original atlas (started 2026-12-21)

The owner asked for the records that show the "not yet verified" mark to be checked against their sources, in batches,
one pull request each. A record is marked `verified: true` only after every statement in its text was read in a source
on the day in `lastChecked`; a statement no source read supports is removed or reworded to what the source says, and
the readings (URL, what it covers, the quote) go into `docs/evidence-ledger.json`.

- **Batch 1, done: the 11 chokepoints** (`curated/chokepoints.json`). Each record's risk text is as of 2026-12-21. The
  UAE left the Strait of Hormuz's bordering states (the sources place the strait between Oman and Iran).
- **Batch 2, done: the 8 Middle East conflicts** (`curated/conflicts/middle-east.json`). Each file's prose was rewritten
  from that conflict's sourced drivers (`curated/drivers.json`, whose evidence was read on 2026-12-08) and from pages
  read on 2026-12-21 for the present state. A checked conflict carries `sources` (the pages), shown in the file's
  status tab by the shared evidence section. Statements of the atlas's own reading (`dimensionNote`) say so.
  Corrections worth knowing: Bahrain has a Shia majority (the old text said minority); the Houthis left the parties of
  the Iran war, and the UAE and the Southern Transitional Council the current parties of Yemen; several outside
  powers' roles with no source were removed (Russia and Oman in the Iran war, France in Lebanon, Russia and Saudi
  Arabia in Syria).
- **Batch 3, done: the 9 African and 5 American conflicts** (`curated/conflicts/africa.json`, `americas.json`), by the
  same method. Corrections worth knowing: the UN mission in Western Sahara (MINURSO) lapsed on 31 October 2026 after
  Russia vetoed the US draft; Somaliland was recognised by Israel in December 2025; Ethiopia's war began on
  4 November 2020 and the Tigray Peace Force's capture of Alamata was a government-side gain; Haiti's attack at
  Croix-des-Bouquets was on 18 October 2026.
- **The first load and the conflict text.** The longer, sourced prose pushed the first load past the 925 KB ceiling
  (930.9 KB on main after batch 2; the e2e ceiling test failed there). At the owner's choice (2026-12-21) the
  conflicts' reading text (`CONFLICT_TEXT` in `src/data/files.ts`) now comes with the `graph` part, which a conflict's
  file and the tours ask for. The first load fetches `public/data/core/conflicts.json` instead: the five conflict files
  without that text, written by `scripts/build-conflict-core.ts` (`npm run format-data` runs it;
  `tests/conflict-core.test.ts` fails when it is stale). The first load's data went from about 609 KB to 501 KB gzip.
- **Batch 4a, done: the 10 Asian conflicts** (`curated/conflicts/asia.json`), by the same method. Corrections worth
  knowing: North Korea's March 2026 constitution no longer claims the whole peninsula; the International Court of
  Justice ruled on 19 November 2026 that Myanmar committed genocide against the Rohingya; the Permanent Court of
  Arbitration held on 31 August 2026 that the Indus Waters Treaty remains binding (India rejects it); the Yonaguni
  missiles were an exercise deployment, not basing.
- **Batch 4b, done: the 8 European conflicts** (`curated/conflicts/europe.json`), so all 40 conflicts are now checked.
  Corrections worth knowing: the fall of Pokrovsk was removed (CFR still lists it under assault); Transnistria's
  authorities declared Vitaly Nyagu their new leader on 13 December 2026; Bosnia's October 2026 election and Kosovo's
  October 2026 presidential vote are in the status. The tests that used an unverified conflict now use an event
  (`iran-war-2026`), and `tests/curated.test.ts` checks that every conflict is verified.
- **Batch 5, done: the 71 timeline events** (`curated/timeline.json`). Each summary now rests on the sources the
  ledger lists for it: interpretive claims no source makes were removed, and a day or month no source gives was
  reduced to the precision the sources support (`precision`). Notable: the Lausanne entry is now the 30 January 1923
  population-exchange convention; Pokrovsk is "the battle for Pokrovsk" (Russia's claim and ISW's assessment, while
  CFR still lists it under assault); the SDF dissolution is dated 25 August 2026 (Al Jazeera). The tests that needed
  an unverified record now use the country SYR, or flag a tour stop for the test itself.
- **Batch 6, done: the 37 country records** (`curated/country_intel.json`). Each statement the ledger listed as
  unsupported was either sourced (the new URLs are in the record's `sources` and the ledger) or removed. Corrections
  of fact: Qatar's Shura Council is no longer elected (2024 referendum); Somaliland has been recognised by Israel
  (December 2025); Saudi Arabia's BRICS entry was dropped from its blocs (invited, not joined); Haiti's 13 December
  2026 elections were postponed; Venezuela still has no election date; Myanmar's president is Min Aung Hlaing (April
  2026); Western Sahara adds resolution 2797. Labels such as "semi-presidential" were replaced by the constitution's
  own terms. The tests that needed an unverified country now flag one themselves.
- The badge only shows where `DB.isUnverified` reads the flag: disputed areas and ethnic groups keep `verified` on a
  record the DB object does not expose, so they never show it; resource sites (64), nuclear sites and blocs (7) do.
  The sources view now counts those three kinds as well.
- **Batch 7, done (2026-12-23): 26 nuclear sites, 64 resource sites, 7 blocs.** Site notes were cut to what the
  ledger's sources state (rankings such as "world's largest" replaced by the figure the source gives; unsourced
  operation names, distances and dates removed). The 7 blocs in `relations.json` matched the verified records of
  the blocs lens (`blocs/memberships.json`) member for member, so they took those records' pages as sources. After
  this batch no record the app can badge is unverified, and the sources view drops its note.
- **Batch 8, done (2026-12-28): 77 of the 84 disputed areas.** Notes were cut or reworded to what the ledger's
  sources state; the five areas never read before (Western Sahara west of the berm and the four Ukrainian oblasts)
  were rewritten from UN, MEI, HRW, Al Jazeera, CFR and RFE/RL pages and lost their Wikipedia sources; Chagos and
  Diego Garcia carry the December 2026 status. Seven stay unverified because no source read supports a field or the
  area itself: `ilemi-south`, `samdu`, `tirpani`, `dragonja`, `doumeira`, `lawa`, `isla-aves` (its `settled` status
  against a source that says the dispute continues). They need a source or removal, which is the owner's call.
- **Batch 9, done (2026-12-28): the 41 ethnic groups.** Notes were cut to what the ledger's sources state
  (rankings, interpretations and unsourced detail removed), and each country no source read places a group in was
  taken out of the group's `countries` list, so some lists are now shorter than the real spread.
- **Batch 10, done (2026-12-28): the seven disputed areas left over.** The owner asked for other sources. Found
  for six; `samdu` and `tirpani` are Natural Earth names whose match to Sumdo (Chuva-Chuje) and Nilang-Jadhang is
  read from the outlines' position and said so in the notes. `ilemi-south` has no source beyond Natural Earth, so
  its note attributes the strip to Natural Earth and the `control` field was dropped. `isla-aves` went from
  `settled` to `claim`. All 102 disputed areas are now verified.
- Still `verified: false` in the data, but never badged (see above): 70
  resource entries, 10 chokepoint bilateral notes, 5 nuclear zones, 4 relations (see `docs/gap-report.md`).
- Planned order: the other conflicts by region, timeline events, country records, disputed areas, groups.
- Working method for a conflict: `drivers.json` already holds sourced statements with quotes for every conflict, so
  write the prose from them, then read two or three current pages (the CFR tracker's latest news is readable from a
  cloud session) for `status` and `recent`.
- Some sites refuse the research helper (`scripts/research/fetch.py`) from a cloud session (EIA sometimes, UNCTAD,
  Britannica, Ahram Online); those pages were read through the session's web fetch instead.

## Written pages for search engines (2026-12-29)

`scripts/pages.ts` writes plain HTML pages at build time from `public/data`: an overview of the atlas (`/ar/`, `/en/`), and a page per conflict (`/ar/conflict/<id>/`) and per state (`/ar/country/<name>/`) named in its `PAGES` list (12 conflicts and 8 states to start), each in both languages. `scripts/seo.ts` emits them and lists them in `sitemap.xml`. The atlas loads none of it, so the first load is untouched by the pages; to add a page, add its id to `PAGES`. The atlas's own title now says what it is (`appTitle`), the description is fuller, and the Help dialog links the overview: about 230 bytes on the first load. Tests: `tests/pages.test.ts`, and "a written page" in the e2e smoke file.

## Every chokepoint PortWatch tracks (2026-12-30)

The owner asked why the Chokepoints lens had 11 passages and no Lombok Strait, then asked for all of them. IMF PortWatch
tracks 28 chokepoints; the atlas had 10 of them plus the Middle Corridor. The other 18 were added: Lombok, Sunda,
Makassar, Ombai, Torres, Balabac, Mindoro, Luzon, Korea, Tsugaru, Bohai, Dover, Kerch, Magellan, Yucatan, Windward,
Mona, Bering (29 records now).

- `curated/chokepoints.json`: each new record has a name, PortWatch's position, the bordering states, one or two
  sentences on what it lies between and connects, and a width where the source read gives one. Each statement was read
  on 2026-12-30 in the passage's Wikipedia article (tertiary; the quote is in `docs/evidence-ledger.json`). They carry
  NO oil-flow figure, alternatives, risk text or `status`: nothing was read for those. Kerch is tied to `russia-ukraine`.
- A record without `status` draws a neutral mark (`P.fg2`) and the lens key counts it as "not assessed (ship transits
  only)" (`map.ck.unrated`), so the status colours keep meaning what a source said.
- `scripts/build-transits.py` maps all 28; `transits.json` is 31 KB (10 KB gzip), loaded on demand as before. The
  chokepoints file is in the `world` part, not the first load.
- Still open: fuller records (risk, status, alternatives) for the 18, and passages PortWatch does not track (for
  example the Mozambique Channel, the Drake Passage, the Kiel and Corinth canals), which would have no transit figures.
- Checks: typecheck, lint, 1209 unit tests, `check-data --strict`, build, 39 e2e (first load under the 925 KB ceiling).
