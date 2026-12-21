# تشريح النزاع — Anatomy of Conflict

A bilingual (Arabic / English) interactive atlas that links geography to ethnicity, religion, conflicts, resources and alliances.
أطلس تفاعلي يربط الجغرافيا بالعرق والدين والنزاعات والموارد والتحالفات، بالعربية والإنجليزية.

**Live:** https://atlasofconflict.org

## Run it locally / التشغيل على الجهاز

Requires Node 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type-check and build to `dist/` |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser smoke tests (Playwright; uses your installed Edge locally) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run check-data` | Validates every curated data file: shapes, links between records, sources, dates, both languages, unique ids, layout (`-- --strict` also fails on any record without a source) |
| `npm run check-recent` | The gate of the daily "recent developments" update: passes only when the change is new dated entries in the conflicts' `recent` lists and nothing else (`docs/daily-developments.md`, `scripts/update-recent.ts`) |
| `npm run format-data` | Rewrites curated JSON in the one canonical layout |
| `npm run gap-report` | Lists the records that still have no source (`curated/gaps.json`, `docs/gap-report.md`) |
| `npm run build-schemas` | Regenerates the JSON Schemas in `schemas/` from `scripts/schema.ts` |

## How it is built / البنية

React 19 + TypeScript + Vite. The map is a canvas engine on d3-geo (globe and flat projections); state lives in one Zustand store and the URL hash holds a share link such as `#country-SAU`, `#conflict-sudan` or `#compare-USA-CHN`.

```
src/app        state, share links, preferences, event bus
src/data       data types and the linked model built from the JSON files
src/features   map, shell (top bar, rail, search), dossier, views, timeline, tours
src/ui         shared helpers, icons, charts, colour palette
public/data    geo/ (Natural Earth) and curated/ (the atlas content)
scripts        data checks and formatting
docs           design and plans
```

## Fixing or adding data / تصحيح البيانات

The atlas content is plain JSON in `public/data/curated/`. Edit the file, then run `npm run format-data` and `npm run check-data`; CI runs the same check on every pull request. Every claim needs a source and a date, disputed things are described as disputed, and every record says whether this edition verified it (`"verified": true` or `false`) and when it was last checked (`"lastChecked"`). After adding sources run `npm run gap-report`.

## Deploying / النشر

Vercel builds the `main` branch automatically (settings in `vercel.json`: Vite, `npm run build`, output `dist`). Other branches get preview links.

## Licence / الترخيص

© 2026 Abdallah Bani Faris. All rights reserved. / جميع الحقوق محفوظة.

- Code: proprietary, all rights reserved. No permission to copy, modify, deploy or redistribute it without written permission: see [LICENSE](LICENSE). The repository is public so it can be read and so developers can contribute to it, not so the code can be reused elsewhere: see [CONTRIBUTING.md](CONTRIBUTING.md). Versions before 14 December 2026 were MIT; parts of the original Fault Lines Atlas code keep their MIT notice.
- The atlas's own content (texts, analysis, assessments, translations, design): [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/), see [LICENSE-CONTENT.md](LICENSE-CONTENT.md).
- Third-party data keeps its source's licence (World Bank, UNHCR, UCDP and Global Energy Monitor CC BY 4.0; OCHA's humanitarian funding and needs files and the UN's peacekeeping contributions file CC BY-IGO; CShapes and GeoEPR CC BY-NC-SA 4.0; OpenStreetMap-derived data ODbL 1.0; Natural Earth, NGA and the OFAC sanctions list and EIA's oil and gas production figures public domain; the EU sanctions list and GDACS's disaster alerts CC BY 4.0; the UK Sanctions List Open Government Licence v3.0; Wikidata and the IPC's country file CC0; IMF PortWatch by permission; SIPRI, FAS and Pew under their terms): see [public/data/README.md](public/data/README.md).
- الكود: جميع الحقوق محفوظة، ولا يجوز نسخه أو تعديله أو نشره دون إذن كتابي. المساهمة في تطويره مرحّب بها عبر طلبات الدمج: انظر [CONTRIBUTING.md](CONTRIBUTING.md). محتوى الأطلس الأصلي: CC BY-NC-ND 4.0. بيانات الجهات الأخرى تبقى برخص مصادرها.
