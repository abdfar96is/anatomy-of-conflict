# Handoff: atlas upgrade, Phases C to F

Read this file fully before any work. It carries the owner's standing rules, what Phases A and B delivered, and what
remains. The owner writes in Arabic: always reply in Arabic.

## The mission

Upgrade "Anatomy of Conflict" (live: https://anatomy-of-conflict.vercel.app/) into an evidence-based geopolitical
intelligence atlas, in phases: audit, A (data integrity), B (knowledge graph and time), C (cross-layer and multi-layer
map), D (country profiles and sidebar), E (new lenses), F (performance and accessibility), then a final pull request.
A and B are done. **Next: Phase C.**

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
Separatist Movements, Military Bases and Defense Industries are shown as "under development".

**E. New lenses**, only where reliable data exists.

**F. Performance.** Initial load under 500 KB compressed. It is about 1.9 MB today (countries.json alone is 594 KB;
actors and drivers add 286 KB), so most data must load on demand.

**Final deliverables (with the PR, when asked):** branch name, modified files, new components and architecture notes,
implemented vs incomplete, datasets with sources and licences, gap report, test and build results, limitations.

## Acceptance criteria

- Validator: zero broken references and zero unsourced records.
- 100% of timeline events and causal links sourced or labelled assessment.
- Each of the 40 conflicts has at least 8 structured, sourced drivers across four categories. Done: 12 to 23 each.
- Zero relations weighted 4 or 5 that rest on Wikipedia alone.
- Year 1980 shows only relations valid in 1980. Done for map and network.
- Evidence within two clicks of any conflict.
- Initial load under 500 KB compressed (open, Phase F).
- No regressions. No lens appears functional without real data.
- Tests for the validator, path explorer, time filtering and share-link restore. The path explorer and share-link
  restore tests are still to write.

## Decisions the owner already made

- Ethnic polygons stay, labelled "indicative"; a GeoEPR trial is planned for Phase C.
- The site is non-commercial, so CShapes (CC BY-NC-SA) is acceptable.
- Saudi Arabia in BRICS: shown as invited, pending, not a formal member.
- Large research work is done in batches because of usage cost.

## State after Phase B (branch head `96c10f7`)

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
  - The share link does not yet store the year.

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

Last results: 568 unit tests, 8 end-to-end tests, strict validator and build all pass.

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
