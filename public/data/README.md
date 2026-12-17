# Data licences

| Folder | Content | Licence |
|---|---|---|
| `geo/` | Country, boundary and disputed-area shapes, rivers and cities from [Natural Earth](https://www.naturalearthdata.com/); `disputed_extra.json` holds four Ukrainian oblasts from Natural Earth's 1:10m admin-1 layer, `admin1/` the province borders and names inside each state from the same layer, and `disputed_pov.json` how 31 countries, the UN and the World Bank show each disputed area | Public domain |
| `live/` | Population, GDP, refugees, internal displacement and battle deaths from the [World Bank's open data](https://data.worldbank.org/), refreshed weekly | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — World Bank; each series keeps its original publisher (UN, UNHCR, IDMC, UCDP) |
| `history/` | Historical borders of states and dependent territories, 1886–2019, from [CShapes 2.0](https://icr.ethz.ch/data/cshapes/) (ETH Zurich), simplified; Arabic names and ruler colours in `meta.json` | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) — non-commercial, share-alike; cite Schvitz et al. (2022) |
| `ethnic/` | A trial: settlement areas of politically relevant ethnic groups, 1946–2021, from [GeoEPR 2021](https://icr.ethz.ch/data/epr/geoepr/) (ETH Zurich), simplified by `scripts/build-geoepr.ts`; counts, Arabic state names and the simplification settings in `geoepr.meta.json` | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) — non-commercial, share-alike; cite Vogt et al. (2015) |
| `curated/military.json` | Each state's latest military expenditure (constant 2024 US$ and share of GDP) and the world total, from SIPRI's Military Expenditure Database as published by [Our World in Data](https://ourworldindata.org/grapher/military-spending-sipri); refreshed by the weekly workflow (`npm run fetch-military`), which rewrites the file only when the figures changed, so `retrieved` is the date of the last change | Cite as the file's `citation`. [SIPRI's terms](https://www.sipri.org/about/terms-and-conditions) (read 9 December 2026) allow non-commercial use of under 10 per cent of a data set with SIPRI named as the source; this file is within that |
| `curated/arms.json` | SIPRI's Top 100 arms-producing and military services companies for 2025 only (rank, state of headquarters, arms and total revenues), from the [SIPRI Arms Industry Database](https://www.sipri.org/databases/armsindustry), built by `scripts/build-arms.py`. One year is within SIPRI's fair-use limit (less than a tenth of the data set); the other years must not be added. A monthly workflow (`.github/workflows/update-arms.yml`) runs `scripts/build-arms.py --refresh`, which rewrites the held year's rows when SIPRI revises them and stops for a person when a new year or footnote appears. Loaded on demand by the Defense industries lens. |
| `ucdp/` | Armed conflicts over territory inside states, 1946–2025 (`territory.json`), and the places of their fighting events, 1989–2025 (`territory-points.json`), from the [UCDP/PRIO Armed Conflict Dataset and UCDP Georeferenced Event Dataset 26.1](https://ucdp.uu.se/downloads/) (Uppsala University, CC BY 4.0), built by `scripts/build-ucdp.ts`; `scripts/refresh-ucdp.ts` (monthly workflow `update-ucdp.yml`) rebuilds them when UCDP publishes a new version and stops for a person when a territory name has no Arabic translation. Loaded on demand by the Armed conflicts over territory lens and its layer. |
| `violence/` | Organized violence by state and year since 1989 (`violence.json`: events and the best, low and high estimates of deaths, by UCDP's three types) and the half-degree cells where located events happened (`cells.json`), from the [UCDP Georeferenced Event Dataset and the provisional monthly Candidate Events Dataset](https://ucdp.uu.se/downloads/) (Uppsala University, CC BY 4.0), built by `scripts/build-violence.ts` (monthly workflow `update-violence.yml`). The newest year is provisional and partial (`meta.json` `provisional`). Loaded on demand by the Organized violence lens and the state's file. |
| `ports/` | The ports of the [World Port Index (Pub. 150)](https://msi.nga.mil/Publications/WPI) of the US National Geospatial-Intelligence Agency: position, the source's harbor classes, depths, and the facilities and services it answers for (Yes, No or not stated), built by `scripts/build-ports.py`, which a monthly workflow (`update-ports.yml`) reruns and which rewrites the files only when the index changed. A navigator's reference with no traffic or trade figure; a port's country is the source's attribution. Loaded on demand by the Ports lens | Public domain (a work of the United States government); credited as the file's `source.credit` |
| `ports/traffic.json` | The ports table of [IMF PortWatch](https://portwatch.imf.org/datasets/acc668d199d1472abaaf2467133d4ca4) (the International Monetary Fund with the University of Oxford): for each port the average number of ships calling in a year (2019-2025) by ship type, its top traded industries and its share of its country's maritime trade, all the source's estimates from ship tracking signals and not official statistics. Built by `scripts/build-portwatch.py`, which the same monthly workflow reruns; it also links each port to a port of the World Port Index (same UN/LOCODE, or nearest by position within 15 km) and records the basis. Loaded on demand by the Ports lens's ship traffic view | Used with the IMF's permission, as the atlas's owner reported it; the IMF's [terms of use](https://www.imf.org/external/terms.htm) apply; credited as the file's `source.credit` |
| `ports/containers.json` | The World Bank indicator [Container port traffic (TEU)](https://data.worldbank.org/indicator/IS.SHP.GOOD.TU) (`IS.SHP.GOOD.TU`, World Development Indicators), with data from UNCTAD: one figure per state and year for all of its ports together (not per port), 2005-2024, every value as the API gives it and a missing year left empty. Transshipment is counted twice and empty containers are included. Built by `scripts/build-containers.py`, which the same monthly workflow reruns. Loaded on demand by the Ports lens's container traffic view and the state's file | CC BY-4.0; credited as the file's `source.credit` |
| `milsites/` | Named military land-use areas of one hectare or more mapped in OpenStreetMap, as distributed by the [Overture Maps Foundation](https://docs.overturemaps.org/guides/base/) (base theme, `land_use`, subtype `military`; **ODbL 1.0**, © OpenStreetMap contributors: this derived file is under the same licence), built by `scripts/build-milsites.py`, which a monthly workflow (`update-milsites.yml`) reruns for each new Overture release. Volunteer-mapped: not a verified list of bases, and the state kept for a site is where it lies, not who operates it. Loaded on demand by the Military sites in OpenStreetMap lens and its layer. |
| `curated/nuclear_plants.json` | Nuclear power plants and their units, derived from [GeoNuclearData](https://github.com/cristianst85/GeoNuclearData) with documented updates | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) — a derived database; contents under the [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/) |
| `curated/nuclear.json` → `warheads.history` | Each nuclear-armed state's military stockpile for every year since 1945, and the world total, from the [Federation of American Scientists](https://fas.org/initiative/status-world-nuclear-forces/)' "Estimated Global Nuclear Warhead Stockpiles", taken from [Our World in Data](https://ourworldindata.org/grapher/nuclear-warhead-stockpiles) | © Federation of American Scientists, with no open licence; shown with attribution, and not covered by this project's licence |
| `curated/religions.json` → the 2020 baseline | Each state's share of Christians, Muslims, Jews, Hindus, Buddhists, other religions and the religiously unaffiliated in 2020, from the [Pew Research Center](https://www.pewresearch.org/religion/2025/06/09/global-religious-change-methodology/)'s "Global Religious Composition Estimates for 2010 and 2020", taken from [Our World in Data](https://ourworldindata.org/grapher/share-of-population-by-religious-affiliation) | © Pew Research Center; used with attribution under Pew's [terms of use](https://www.pewresearch.org/about/terms-and-conditions/), and not covered by this project's licence |
| `energy/` | Oil, gas and NGL pipelines (operating, under construction, and halted as an optional layer), LNG terminals, and oil and gas fields, from [Global Energy Monitor](https://globalenergymonitor.org/)'s gas and oil infrastructure trackers and its oil and gas extraction tracker, simplified; Arabic names and sourced notes in `meta.json` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — Global Energy Monitor |
| `power/` | Power plants of eight types (operating, under construction, and mothballed as an optional layer), from [Global Energy Monitor](https://globalenergymonitor.org/)'s Global Integrated Power Tracker; a map file and one detail file per state | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — Global Energy Monitor |
| `industry/` | Coal and iron ore mines, coal terminals, and iron and steel, cement and chemical plants, from six [Global Energy Monitor](https://globalenergymonitor.org/) trackers | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — Global Energy Monitor |
| `food/` | Acute food insecurity: each state's latest [IPC](https://www.ipcinfo.org/) analysis (people per phase, for the current period and its projections), from the IPC's global country file on the [Humanitarian Data Exchange](https://data.humdata.org/dataset/global-acute-food-insecurity-country-data), built by `scripts/build-food.py` and refreshed weekly (`update-food.yml`) | CC0 as stated on HDX — credit IPC |
| `aid/` | Humanitarian response plans by state: what the plans that ask an amount for the state require and received, per year (ten years), and the people in need and targeted, from OCHA's [Financial Tracking Service](https://data.humdata.org/dataset/global-requirements-and-funding-data) and [Humanitarian Programme Cycle needs file](https://data.humdata.org/dataset/global-hpc-hno) on the Humanitarian Data Exchange, built by `scripts/build-aid.py` and refreshed weekly (`update-aid.yml`) | [CC BY-IGO](https://creativecommons.org/licenses/by/3.0/igo/) — credit OCHA |
| `peace/` | Uniformed personnel (military and police) each state contributes to United Nations missions: the latest month by type, women and mission, and each year's end since 2010, from the UN Peace and Security Data Hub's [Historical Uniformed Personnel Contribution](https://data.humdata.org/dataset/peacekeeping-uniformed-contributions-by-gender) file on the Humanitarian Data Exchange, built by `scripts/build-peace.py` and refreshed weekly (`update-peace.yml`) | [CC BY-IGO](https://creativecommons.org/licenses/by/3.0/igo/) — credit the United Nations |
| `disasters/` | Natural disasters that [GDACS](https://www.gdacs.org/) (a framework of the United Nations and the European Commission) rated Orange or Red: every event still running in the last twelve months (kind, level, dates, place, affected states, the source's size figure), and per state and kind the events that began in each year since 2015, from GDACS's event API, built by `scripts/build-disasters.py` and refreshed weekly (`update-disasters.yml`). An alert level is an estimate of the need for international help, not a count of deaths | [CC BY 4.0](https://commission.europa.eu/legal-notice_en#copyright-notice), © European Union ([CC BY on HDX](https://data.humdata.org/dataset/gdacs-rss-information)) — credit GDACS |
| `petro/` | Oil and gas production and exports by state (exports of dry natural gas per year since 2000, and of crude oil per year from 2000 to 2018, the last year EIA published for most states): crude oil including lease condensate (the latest month and 24 before it, and every year since 2000, in thousand barrels a day) and dry natural gas (every year since 2000, in billion cubic metres), with the source's own world figures, from the U.S. Energy Information Administration's [International Energy Data](https://www.eia.gov/international/data/world) bulk file (`https://www.eia.gov/opendata/bulk/INTL.zip`, no key), built by `scripts/build-petro.py` and refreshed weekly (`update-petro.yml`) | Public domain (a U.S. government work), see EIA's [Copyrights and Reuse](https://www.eia.gov/about/copyrights_reuse.php) — acknowledge "Source: U.S. Energy Information Administration" with the file's date; the Arabic terms are the atlas's translation |
| `sanctions/` | Counts only, no names: per state, how many listings on three official sanctions lists are linked to it by nationality or address (individuals, entities, ships and aircraft, and the three largest programmes among them), built by `scripts/build-sanctions.py` and refreshed monthly (`update-sanctions.yml`, the 9th). The lists are never added together. The UN Security Council's list is not used: the UN website's terms forbid redistribution. | US Treasury [OFAC SDN List](https://ofac.treasury.gov/specially-designated-nationals-and-blocked-persons-list-sdn-human-readable-lists): public domain (US government work); EU [consolidated financial sanctions list](https://finance.ec.europa.eu/eu-and-world/sanctions-restrictive-measures/overview-sanctions-and-related-resources_en): [CC BY 4.0](https://commission.europa.eu/legal-notice_en), © European Union, only the Official Journal is authentic; [UK Sanctions List](https://www.gov.uk/government/publications/the-uk-sanctions-list) (FCDO): [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| `curated/` | The atlas content: conflicts, ethnic groups, religions, relations, resources, chokepoints, timeline, sources | The atlas's own texts, assessments and selection: [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/), see [LICENSE-CONTENT.md](../../LICENSE-CONTENT.md). The material from the original compilation «الأطلس الجيوسياسي والعرقي الديني العالمي» stays [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) as published there; versions of this folder before 14 December 2026 were CC BY 4.0 |

Changes this project made to the compiled content are listed in `curated/corrections.json` and on the atlas's Sources page, as the original compilation's CC BY 4.0 licence asks. Each record names its own sources in `sources.json`; those sources keep their own terms.

When you reuse the curated data, credit "Anatomy of Conflict (تشريح الصراع), © 2026 Abdallah Bani Faris" and the original compilation, and link to the licence. Under CC BY-NC-ND 4.0 you may share it unchanged and not commercially; anything else needs written permission (see [LICENSE-CONTENT.md](../../LICENSE-CONTENT.md)). Third-party data in the table above keeps its own licence.

## The packed map (`geo/world.topo.json`)

The browser does not fetch `geo/countries.json`, `boundary_lines.json`, `disputed_areas.json` and `disputed_extra.json` one by one: `npm run build-geo` (`scripts/build-geo.ts`) packs the four into `geo/world.topo.json`, laid out like TopoJSON. Nothing is simplified. Coordinates are kept exactly, as whole thousandths of a degree; a border two shapes share is stored once; each point is written as its step from the one before. The four GeoJSON files stay the source, and scripts and tests read them. After editing one of them, run `npm run build-geo`: a test fails while the pack is not the one the sources give.

## Record provenance and verification

Every claim record in `curated/` (conflicts, timeline events, chokepoints, country profiles, relations, blocs, bilateral
narratives, resource records and sites, ethnic groups, disputed areas, religion and nuclear records) carries:

| Field | Format | Meaning |
|---|---|---|
| `verified` | `true` / `false` | Whether this edition checked the record against its sources. `true` needs a source and a `lastChecked` date |
| `lastChecked` | `YYYY-MM-DD` or `null` | The day the record was last checked against its sources; `null` when it never was; never in the future |
| `sources` | list of `https://` links | Where the record's facts can be checked: primary and official texts first, then academic work, then reporting |
| `since` | `YYYY`, `YYYY-MM` or `YYYY-MM-DD` | Optional: when the agreement, arrangement or relationship the record describes began |

Conflicts name their sources by id (`sourceRefs`, into `sources.json`). The atlas shows a "not yet verified" mark on every
record with `verified: false`.

### Source classes (`curated/source_classes.json`)

Every domain a record links to has a class: `primary` (treaty text, UN resolution, court ruling, official gazette),
`official` (a government or intergovernmental body, or the organisation the claim is about), `academic` (peer-reviewed
work, universities, research institutes and research NGOs), `news` (news organisations, trade press, press releases) or
`tertiary` (encyclopaedias and data aggregators, Wikipedia included). A link to a domain that is not in the file fails the
check: classify the domain when you add the source. Wikipedia may not be the only source of a relation weighted 4 or 5.

### The gap list (`curated/gaps.json`, `docs/gap-report.md`)

`npm run gap-report` writes the ids of the records that still have no source into `curated/gaps.json`, and a readable
report with coverage per collection into `docs/gap-report.md`. `npm run check-data` fails on any unsourced record that is
not on that list, and on a listed record that has since been sourced or removed, so the list can only shrink.
`npm run check-data -- --strict` also fails while the list is not empty: that is the acceptance run.

### What `npm run check-data` fails on

A broken reference (country code, conflict id, bloc id, source id, resource type, mission, shape), a record without a
source that is not on the gap list, a link that is not a valid `https://` URL or whose domain has no source class, a text
with only one of Arabic and English, a date that is not a real `YYYY`, `YYYY-MM` or `YYYY-MM-DD` date, a span that ends
before it starts, and a check date in the future. JSON Schemas for every file are in `schemas/` (`npm run build-schemas`
regenerates them from `scripts/schema.ts`; a unit test keeps the two in step).

### Country codes

The curated files use Natural Earth's ISO3 codes only: Kosovo is `KOS`. Files generated from sources that spell it `XKX`
(`power/`, `industry/`, and the World Bank download) keep or map the source's spelling; `src/data/iso.ts` holds the map.

## Open-data figures (`live/indicators.json`)

`scripts/fetch-indicators.ts` (`npm run fetch-indicators`) fetches seven World Bank series and writes `live/indicators.json`. The workflow `.github/workflows/update-indicators.yml` runs it every Monday and on demand, validates the result with `npm run check-data`, and commits the file to `main` when it changed.

The same workflow runs `scripts/fetch-military.ts` (`npm run fetch-military`), which downloads SIPRI's two military expenditure series from Our World in Data and rebuilds `curated/military.json`: each state's latest year since 2021, that year's share of GDP, and SIPRI's world total. The source is published once a year, so the script leaves the file untouched, `retrieved` included, unless a figure or the source's own details changed. It writes nothing when the download fails, covers fewer than 120 states, has no world total, or a figure is off by orders of magnitude; the workflow then marks the step failed and carries on with the World Bank series. The hand-written `source` and `note` are kept as they are, so check `note` after a new edition: it names the base year of the dollars and some states without a figure.

| Key | Series | Original source | A country keeps its latest value within |
|---|---|---|---|
| `pop` | `SP.POP.TOTL` population | UN World Population Prospects | 10 years of the series' newest year |
| `gdp` | `NY.GDP.MKTP.CD` GDP, current US$ | World Bank and OECD national accounts | 10 years |
| `gdpPc` | `NY.GDP.PCAP.CD` GDP per person, current US$ | World Bank and OECD national accounts | 10 years |
| `refOrigin` | `SM.POP.RHCR.EO` + `SM.POP.RRWA.EO` refugees by country of origin | UNHCR (its mandate) + UNRWA (Palestine refugees) | 2 years |
| `refAsylum` | `SM.POP.RHCR.EA` + `SM.POP.RRWA.EA` refugees by country of asylum | UNHCR + UNRWA | 2 years |
| `idps` | `SM.POP.IDPC` internally displaced people | UNHCR and IDMC | 2 years |
| `battleDeaths` | `VC.BTL.DETH` battle-related deaths | UCDP | the newest year only (no value means no conflict reached UCDP's threshold that year) |

Where a key sums two series, a country counts only years in which both have a value. In October 2026 the World Bank moved `SM.POP.REFG`, `SM.POP.REFG.OR` and `VC.IDP.TOCV` to its archive (source 57, no longer served), so the keys above use their WDI replacements.

`values` maps each ISO3 code to `[value, year]` per series. The atlas shows every figure with its year and a link to the series. Where population or GDP has no value it falls back to Natural Earth's estimate and says so. Population and GDP are required: if one fails, covers too few countries or fails a sanity check (China and India above 1 billion people, US GDP above $10 trillion), the script writes nothing and the last good file stays in place. A humanitarian series that fails keeps its previous values, each with its own year, and the run shows a warning on its GitHub summary page. Before the first run the file lists the series with empty `values`.

## Notes on figures (`curated/figure_notes.json`)

Some open-data figures measure something narrower than they seem. For example, refugees "hosted" counts only people UNHCR recognises or UNRWA registers, so it says little about states that do not grant refugee status. `figure_notes.json` holds a short note per country and series (`countries.<ISO3>.<key>`, where the key is one of those in the table above), with `ar`, `en`, `sources` (https links) and a `verified` date. The dossier shows each note under the figures with its sources. `npm run check-data` checks the country codes and that no date lies in the future. Add a note only when its sources support it fully.

## War tolls (`curated/tolls.json`)

The yearly series never add a war up into one figure, and UCDP counts only deaths it can tie to an event. `tolls.json` holds the toll of a war since it began as a named body reports it: today the Gaza war since 7 October 2023, as the Ministry of Health in Gaza and the Israeli authorities report it, taken from UN OCHA's "Reported impact snapshot". Each toll has `since`, the `countries`, `disputed` areas and `conflicts` whose files show it, its `figures` (`value`, `label`, `by` and `asOf`; `atLeast` for "over"), a `caveat`, `sources` and `lastChecked`; `ucdp` (`iso3`, `from`) asks the file to show the atlas's own UCDP count for those years beside it. The figures are the source's and are updated by hand: replace `value` and `asOf` from the newest snapshot at <https://www.ochaopt.org/> and set `lastChecked`. The file is not fetched: it is built into the file panel's script (`src/data/tolls.ts`), which is not part of the first load, so a change to it shows after the next build. A file that shows a toll with `ucdp` fetches the violence figures by itself. In Palestine's file the empty "battle deaths" (the World Bank's series records Gaza under Israel) shows the atlas's count of UCDP's state-based deaths for the series' latest year once the violence figures are loaded.

## Religion (`curated/religions.json`)

The Religion lens covers 195 states and territories: every one on the atlas's map that the Pew Research Center estimates for 2020. Pew's figures (published in June 2025) were taken from Our World in Data's download of 6 December 2026, and the Wikipedia pages below were read the same day. Very small states Pew does not estimate (such as Andorra, Liechtenstein and Tuvalu) and units it does not estimate separately (such as Somaliland, Northern Cyprus and Greenland) have no record.

`baseline` names Pew's dataset, its sources and its terms of use. Each record in `countries.<ISO3>` has:

- `year`: 2020, the year of Pew's estimate.
- `groups`: each tradition's share in percent, or `[low, high]` where the sources disagree. The map, the totals and the bars use a range's midpoint. The traditions roll up to Pew's seven groups (`RELIGION_FAMILIES` in `src/config.ts`):
  - Islam: `muslim` (branch not specified), `sunni`, `shia`, `islam_other`;
  - Christianity: `christian` (denomination not specified), `catholic`, `protestant`, `orthodox` (Eastern and Oriental);
  - `jewish`, `hindu`, `buddhist`, `other` (other religions, including folk and traditional religions) and `nonreligious`.
- `sect`: who gives the Sunni/Shia split, and its `basis`. The basis is one of three:
  - `muslims`: shares of Muslims, applied to Pew's Muslim share;
  - `population`: shares of everyone;
  - `citizens`: shares of citizens, applied to the citizens' share of residents (`citizens`, in percent, from the census of `citizensYear`).

  Most splits come from each state's "Islam in …" page on Wikipedia, which names the estimate's author (the CIA World Factbook, the US State Department, Pew and others). Fourteen states have one. Elsewhere Muslims stay "branch not specified".

  Saudi Arabia's census does not ask about religion, so there is no official count of Sunni and Shia Muslims. Its split is the CIA World Factbook's estimate for citizens (85–90% Sunni, 10–12% Shia). It is applied to citizens, who were 58.4% of residents in the 2022 census of the General Authority for Statistics; both figures were read on Wikipedia's Demographics of Saudi Arabia page. The Muslims who are not citizens, about a third of residents, keep no branch. Kuwait and the UAE have estimates for citizens only and no citizens' share at hand, so theirs stay in the note.
- The Christian denominations come from Wikipedia's by-country tables for the Catholic Church, Protestantism, Eastern Orthodoxy and Oriental Orthodoxy. They are kept where they add up to no more than Pew's Christian share plus a tenth. When they come to more than Pew's share, they are scaled down to fit it, and `denScale` records the factor. Any Christians left over are "denomination not specified".
- `estimates`: for a contested total, other estimates beside Pew's. Each has who gave it (`by`), its `year`, its shares by family (`islam`, `christianity` …) and a `source`. These are Egypt (the US State Department and the Coptic Orthodox Church) and Nigeria (the 2024 DHS and Afrobarometer surveys). The country file lists them in a table with the range they span.
- `communities`: figures for communities that matter in the region's conflicts, where a source gives one. Each is a list of estimates as the source gives them, with:
  - `share`: percent of the population;
  - `count`: the number of people, where that is what the source gives. It is turned into `share` with the UN population of its `year` (or of 2020, Pew's year, where the source gives none), from Our World in Data (`popSource`).
  - `of`: a share of Muslims, applied to Pew's Muslim share.
  - `max`: the share is only an upper bound. Yemen's Zaydis have no separate figure: they are most of the Shia, who are 35–40% of Muslims.
  - `by`, `year`, `note` and `source`: the Wikipedia page the estimate was read on.

  The community list at the top of the file (`communities`) names each one, with its page. `RELIGION_COMMUNITIES` in `src/config.ts` gives the tradition each is drawn under, for its colour and its religion family:
  - Alawites, Ibadis, Alevis and Ahmadis are drawn under other Islamic traditions, Zaydis under Shia Islam, and Maronites under Catholic Christianity;
  - the Druze and Yazidis are drawn under other religions.

  Community figures sit beside Pew's groups and do not change them. Where every estimate is above Pew's total for the community's religion, the country file says so. For example, Pew puts 0.1% of Iraqis under other religions, while the Yazidi estimates come to 0.9–1.9%; Pew counts them under another group.
- `contested`: the figures are disputed or cannot be checked independently. The map marks the state with a "!".
- `note`: context in Arabic and English.
- `sources` (Pew's methodology page, Our World in Data, then every Wikipedia page used) and `lastChecked`, the date the figures were last checked against them.

Where the two largest traditions are branches of one religion and their ranges overlap, neither can be named the largest. The record's majority is then the religion's own entry ("Muslims"), and the country file says why. This applies to Lebanon and Bahrain.

`npm run check-data` checks the following:

- the country codes;
- that every tradition belongs to a family;
- that the communities match `RELIGION_COMMUNITIES`, each under a known tradition;
- the family ids in `estimates`;
- that ranges run from low to high;
- that each record's shares add up to between 98% and 100.6%.

### Conflicts with a religious dimension (`curated/conflicts/*.json`)

Seventeen conflicts carry the `religious` dimension ("religious or sectarian"). It is added only where the conflict's Wikipedia pages support it. Each of them has a `religion` record, and `npm run check-data` checks that the dimension and the record go together. The record has:

- `kinds`: how religion enters the conflict (`RELIGION_CONFLICT_KINDS` in `src/config.ts`):
  - `sectarian`: between branches of one religion;
  - `interreligious`: between religions;
  - `armed`: armed groups with a religious programme;
  - `repression`: state repression of a religious community;
  - `sacred`: holy sites and religious institutions.
- `traditions`: the traditions, families or communities named, by id. `check-data` checks each against `religions.json` and `RELIGION_FAMILIES`.
- `current`: false where the religious dimension belongs to the conflict's history rather than its present phase (Bosnia, Northern Ireland, and the Islamic State's genocide of the Yazidis in the Iraq file).
- `note` (Arabic and English): what the sources say, kept within the reading of the conflict's own `dimensionNote`.
- `sources`, `lastChecked` and `verified`.

Some conflicts are left without the dimension. For four of them, the notes say the conflict's lines do not follow religion: Armenia–Azerbaijan, Iran–US–Israel, Gulf security and Sudan. Two others are left out for now: Balochistan, whose note names a sectarian side in Iran, and the Tamil conflict in Sri Lanka. No page read for this edition supports a record for either.

The Religion lens draws these conflicts at their location. Its card lists them, and the country file and the tradition panels name the ones that concern them.

## Disputed territories (`curated/disputed.json`, `geo/disputed_extra.json`)

The Disputed territories lens draws Natural Earth's disputed-areas layer (`geo/disputed_areas.json`, 99 areas). `curated/disputed.json` holds the atlas's own record of each of them as of `asOf` (2 December 2026), and adds three areas the layer lacks. Each record in `areas` has:

| Field | Meaning |
|---|---|
| `id` | A stable id. The areas Natural Earth has keep its position in the layer as their id in links; the areas the atlas adds use this id |
| `ne`, `neAdmin` | The Natural Earth area the record describes: its `brk_name`, and its `admin` where two areas share a name (Western Sahara). check-data reports a record that matches no area, or two records for one area |
| `shape`, `coords` | For an area the atlas adds: a shape in `geo/disputed_extra.json`, or a point for islets. `shape` on a Natural Earth area replaces its shape |
| `ar`, `en` | The names. They replace Natural Earth's, whose Arabic names had errors (Rockall as «روكال الأولى», the Southern Patagonian Ice Field as «قل الثلج الباتاغوني الجنوبي», Spratly and Wake under one name, both halves of the Korean DMZ under one name) |
| `status` | The state of the dispute today, one of `DISPUTE_STATUS` in `src/config.ts`: `fighting`, `occupied` (occupation or annexation not recognised internationally), `frozen` (ceasefire line or frozen conflict), `recognition` (self-governing, its recognition disputed), `claim` (diplomatic claim), `court` (before a court or arbitration), `arrangement` (lease, buffer zone), `unclaimed`, `settled` |
| `control`, `selfAdmin` | Who holds it (ISO3), or `selfAdmin` for its own de facto authorities (Abkhazia, South Ossetia, Transnistria) |
| `parties` | The states party to the dispute |
| `since` | The year the dispute or the present situation began, where the source gives it |
| `rulings` | International court steps on the dispute: `year`, `court` (`icj`, `pca` for an arbitral tribunal, `itlos`; see `COURTS` in `src/config.ts`), `kind` (`opinion`, `judgment`, `award`, or `pending` for a case still before the court), the text in both languages and its `source`. 17 entries on 15 areas, from the 1975 opinion on Western Sahara to Vanuatu's 2026 request on Matthew and Hunter |
| `missions` | The UN missions on the ground, by id in the file's top-level `missions` (name in both languages, `from`, `to` when ended, `sources`): UNDOF and UNTSO (Golan buffer zone), UNFICYP (Cyprus), MINURSO (Western Sahara, ended 2026), UNISFA (Abyei), UNMIK (Kosovo), UNMOGIP (Kashmir) and the UN Command (Korea). check-data reports an id the file does not define |
| `conflictIds` | The atlas's conflict files the dispute is part of, where that file speaks of the area (Kashmir, Western Sahara, Russia–Ukraine and others). The conflict's file lists the area back |
| `note`, `sources` | A short account in Arabic and English, written from the sources, and the sources: mostly the English Wikipedia page for the area, read in November and December 2026, and news reports for the latest events |

No record is verified (`verified: false`, `lastChecked: null`): the accounts follow Wikipedia and news reports, not the primary documents behind them. Where Natural Earth is out of date, the record says so and keeps the shape: Hans Island was split between Denmark and Canada in 2022; Tiran and Sanafir went back to Saudi Arabia in 2016; the International Court of Justice gave Mbanié to Equatorial Guinea in 2025; and Azerbaijan has held all of Nagorno-Karabakh since 2023.

On the map each area is tinted and hatched in the colour of its state, taken from the conflict-severity palette so that the same colour means the same thing in the conflicts lens (fighting in the war colour, a frozen dispute in the frozen one; settled and unclaimed areas are muted). The card has a chip per state that shows or hides its areas. Each area's name appears on the map from mid zoom, the largest areas first (the largest also in the far view), and the card's "In view" list names the areas in the frame, the largest first, with their state and holder. With a state selected, the map outlines the areas it holds and dashes those it is a party to without holding them, and the state's file lists both.

### The map as a state sees it (`geo/disputed_pov.json`)

Natural Earth also records how 31 countries, the UN and the World Bank each show every disputed area on their maps (the `ADM0_A3_XX` fields of its 1:10m `admin_0_disputed_areas` layer, downloaded from the `natural-earth-vector` repository on 2 December 2026; public domain). `povs` lists the 33 points of view: a country by its ISO3, or the UN and the World Bank by name. `areas` gives, for each area in the order of `geo/disputed_areas.json`, the state each point of view shows it as part of, as an ISO3 the atlas knows. Natural Earth's own codes are mapped (PSX → PSE, SAH → ESH, SDS → SSD, DEN → DNK, GIB → GBR, UMI and USG → USA). `""` means the map shows the area on its own: Natural Earth gives the area its own unit code, a breakaway-unit code, or none (the UN and the World Bank show every area this way). `sovereign` names the sovereign state of the dependencies that appear (the Falklands, South Georgia and the Chagos → GBR), so an assignment can be compared with who holds the area. A test checks that every row has 33 entries and that every owner is a state the atlas knows.

On the card, "Point of view" recolours the areas by how the chosen map shows them: as the viewer's own (the accent), as the holder's (muted), as a state other than the holder's (blue), or on its own (violet). Each area's file lists, for every state it is shown as part of, the maps that show it so. The three areas the atlas adds have no point-of-view data. The data reflects each country's official stance as Natural Earth reads it; it depicts positions and does not judge them.

The three added areas are the Greater and Lesser Tunbs (a point between the two islands; Natural Earth has only Abu Musa), and the Zaporizhzhia and Kherson oblasts. Russia declared the annexation of these, and of the Donetsk and Luhansk oblasts, in 2022. The records for Donetsk and Luhansk replace Natural Earth's 2014 shapes of the two "People's Republics" with the whole oblasts. All four oblasts are drawn whole, as Russia claims them, not along the line of control, and their notes say so. Their shapes come from Natural Earth's 1:10m admin-1 layer (public domain), simplified to 0.005° and rounded to 3 decimals like the rest of the layer.

## Nuclear status (`curated/nuclear.json`)

The Nuclear lens reads this file. `countries.<ISO3>` holds:

| Field | Values | Meaning |
|---|---|---|
| `weapons` | `npt-nws`, `non-npt`, `undeclared`, `host`, `host-claimed`, `contested`, `relinquished` | Military status, one per state (see `NUCLEAR_STATUS` in `src/config.ts`) |
| `host` | ISO3 | Whose weapons a host state holds |
| `civil` | `operating`, `building`, `phased-out` | Power reactors |
| `npt` | `nws`, `non-party`, `withdrawn` | Only the exceptions; UN member states default to `party` |
| `note`, `sources`, `lastChecked`, `verified` | | As for other records |

`warheads` holds SIPRI's per-state estimates for one year, as total inventory. They must sum to SIPRI's world total for that year, and a test checks this. `zones` lists the nuclear-weapon-free zones with the states inside each treaty's scope. Membership of a zone does not mean a state has ratified the treaty.

`warheads.history` holds the Federation of American Scientists' yearly estimates (Hans M. Kristensen, Matt Korda, Robert S. Norris, Eliana Johns and Mackenzie Knight-Boyle), taken from Our World in Data's download of 25 November 2026. `values.<ISO3>` is a state's military stockpile, one number a year from `from` (1945) to 2026. The stockpile is the warheads assigned to military forces, without retired warheads awaiting dismantlement, so its last year is lower than the total inventory in `values` for the United States, Russia and France. Russia includes the Soviet Union up to 1991. `world` is the world total for each year, which does count retired warheads. With the timeline on, the military mode draws these figures for the chosen year, and years after 2026 show 2026. The figures are FAS's, not this project's, and are shown with attribution. FAS's 2026 table on the source page matches the series' last year.

`treaties` holds each state's status under three treaties, keyed by ISO3, with the year of the step that set it. The data comes from Wikipedia's lists of parties as of 11 November 2026, which follow the UN depositaries' records; the URLs are in `sources`.

- `npt` (Non-Proliferation Treaty): `[status, year]`. The status is `nws` (one of the five recognised nuclear-weapon states), `party`, `abiding`, `withdrawn` or `non-party`. Taiwan is `abiding`: it ratified as the Republic of China before 1971 and says it abides by the treaty. North Korea is `withdrawn` (2003). India, Israel, Pakistan and South Sudan are `non-party`.
- `ctbt` (Comprehensive Nuclear-Test-Ban Treaty): `[status, year, annex2]`. The status is `ratified`, `signed`, `revoked` or `none`. `annex2` is 1 for the 44 states whose ratification the treaty needs before it can enter into force. Russia is `revoked` (2023). The Wikipedia page warns that it may not have been updated since June 2025.
- `tpnw` (Treaty on the Prohibition of Nuclear Weapons): `[status, year]`, where the status is `party` or `signed`. States not listed have neither signed nor joined.

`sites` lists 35 fuel-cycle, weapons and test sites: Iran's enrichment, conversion and heavy-water sites; the arsenal states' main complexes, laboratories and test sites; and reactors destroyed by air strikes (Osirak, Al Kibar). It is a selection of the best-known sites, not a full inventory. Each entry has:

| Field | Values | Meaning |
|---|---|---|
| `type` | `enrichment`, `conversion`, `reprocessing`, `reactor`, `complex`, `weapons`, `test` | What the site does (see `NUCLEAR_SITE_TYPE` in `src/config.ts`). It sets the marker's shape |
| `status` | `active`, `building`, `struck`, `destroyed`, `closed`, `dormant` | Its state. `struck` means hit by air strikes but not destroyed; `dormant` means a test site with no testing under way. It sets the marker's colour |
| `iso3`, `coords` | | The state it lies in, and `[lon, lat]` from the source page's coordinates |
| `from`, `to` | year | When it opened, and when it closed or was destroyed, where the source gives them |
| `note` | | A short account in Arabic and English, written from the source |
| `conflictIds` | | Conflicts it is tied to (the sites struck in 2025 and 2026 belong to `iran-us-israel`) |
| `sources` | | The English Wikipedia page each note is written from |

None of the sites is verified (`verified: false`, `lastChecked: null`): the notes follow the Wikipedia pages as of November 2026, not the primary records behind them. For Natanz and Isfahan, whose pages give no coordinates, the coordinates come from the Wikipedia page summary. Four points are approximate, and their notes say so: Novaya Zemlya (the middle of the archipelago), Lop Nur (the dry lake, with the test site to its north-west), and Pokhran and Reggane (the towns near the test areas).

## Nuclear power plants (`curated/nuclear_plants.json`)

This file is derived from GeoNuclearData 0.17.17 (3 March 2024) and stays under that database's ODbL 1.0 licence. It holds one plant per site, and each plant lists its units with:

- `status`: `operating`, `suspended`, `building` or `shutdown`
- `type` and `model`
- `mw`: design net capacity
- `from` and `to`: years of service
- `iaea`: the PRIS id

The file holds every unit of the base data that is operating, idle, under construction or permanently shut, so the timeline can show the fleet as it stood in any year. Three shut units have no start year (Lucens, Saxton and Shoreham), and the timeline leaves them out.

Units whose status changed since March 2024 carry `changed` with the year and the sources. The yearly Reactor Atlas tables cover grid connections and shutdowns in 2024–2026; separate sources cover the Japanese restarts and the Zaporizhzhia cold shutdown. Units under construction missing from the base data were added from the Reactor Atlas plant pages (November 2026), so each state's count of units under construction matches the 2026 table. Each added unit carries its construction-start year and a link to its page. Russia's Baltic 1 is left out because it is no longer counted as under construction. Per-state totals come from the Reactor Atlas 2026 table (`fleet` in `nuclear.json`), and a test checks that each state's civil status agrees with both.

## Historical borders (`history/`)

The Historical borders lens loads these two files on demand:

- **`cshapes.topo.json`** is CShapes 2.0 (Gleditsch–Ward version), taken from the official `cshapes` 2.0 R package. Only that release carries the `status` and `owner` fields. The geometry is simplified to 4 % with mapshaper (`keep-shapes`, quantisation 1e5). Each geometry is one country-period with these fields:
  - `gwcode`, `country_name`
  - `start`, `end`
  - `status`: `independent`, `colony`, `protectorate`, `mandate`, `occupied` or `N/A`
  - `owner`: the ruling state's gwcode
  - `capname`, `caplong`, `caplat`
  - `b_def`: 1 if the borders are defined
  - `fid`
- **`meta.json`** holds:
  - Arabic names for every `country_name`
  - period names for a few states that changed name (Russian Empire, Soviet Union, Russia; Ottoman Empire, Turkey; Persia, Iran; German Empire, Germany; Qing China; Empire of Japan)
  - the colonial powers with fixed colours
  - the source, licence and citation

The data is under **CC BY-NC-SA 4.0**: attribution, non-commercial use, and share-alike. This folder is therefore licensed apart from the rest of the atlas, and the layer must not be used commercially.

Cite: Schvitz, Rüegger, Girardin, Cederman, Weidmann and Gleditsch (2022), *Mapping the International System, 1886–2019: The CShapes 2.0 Dataset*, Journal of Conflict Resolution 66(1): 144–61.

`npm run check-data` checks that every unit has the fields the lens reads, an Arabic name and a start that does not fall after its end.

## Pipelines, LNG terminals and fields (`energy/`)

The Oil & gas pipelines lens loads these four files on demand. They come from the official downloads of Global Energy Monitor's trackers, which are under **CC BY 4.0** (stated on the Copyright sheet of each file):

- Gas pipelines: Global Gas Infrastructure Tracker, November 2025 release
- Oil and NGL pipelines: Global Oil Infrastructure Tracker, June 2026 release (the corrected file of 21 July 2026)
- LNG terminals: Global Gas Infrastructure Tracker, October 2026 release
- Oil and gas fields: Global Oil and Gas Extraction Tracker, March 2026 release

- **`pipelines.topo.json`** (object `pipelines`) keeps the segments that are operating, under construction, idle or mothballed and have a mapped route. Pieces that meet end to end are joined, stubs under 5 km are dropped, and the lines are simplified with mapshaper (`-simplify interval=2500`, no topology, quantisation 1e5); lines crossing the antimeridian are split. Each geometry is one GEM project row (a line, or one phase or branch of a larger system) with these fields:
  - `id`: GEM ProjectID
  - `n`: PipelineName (segments of one system share it); `sg`: SegmentName
  - `f`: `gas`, `oil` or `ngl`; `st`: `operating`, `construction`, `idle` or `mothballed` (the last two form the optional halted layer)
  - `boe`: capacity in barrels of oil equivalent a day (GEM's conversion); `bcm`: capacity in bcm a year (gas)
  - `km`: length (GEM's published length, or its estimate from the route)
  - `c`: states on the route, in order, as ISO3 codes
  - `y`: start year (or expected start); `z`: year operations stopped (halted lines, where GEM gives it)
  - `o`: owner, with shares other than 100 %
  - `w`: GEM.wiki page
  - `acc`: route accuracy (`exact`, `high`, `medium`, `low`)
  - `a`, `b`: start and end locations; `d`: diameter
- **`lng.json`** has one entry per terminal and type (export or import), summing its operating and under-construction units: `id`, `n` (name), `t` (type), `st` (status), `iso`, `lon`, `lat`, `op` and `con` (capacity in million tonnes a year), `units`, `y` (first year in service), `yc` (planned start), `loc`, `o` (owner), `w` (GEM.wiki page), `fl` (floating), `approx` (approximate location).
- **`fields.json`** (minified) has one entry per extraction unit that is producing (`operating`), in development (`construction`) or mothballed and has coordinates, from the main, production and reserves sheets. GEM tracks fields, and also projects that group several fields under one development (Ghawar, North Field, South Pars); a project is an entry of its own (`pj: 1`) with its fields in `u`, and each such field points back to it in `p`. GEM reports some production only for the project, so both are kept, and a project's figures overlap its fields'. Fields:
  - `id`: GEM Unit ID or Project ID; `n`: name as GEM gives it, with the place in brackets
  - `f`: `o`, `g` or `og` (oil, gas, both); `st`: status
  - `lon`, `lat`; `approx`: the location is approximate; `c`: ISO3 code of the state
  - `op`: operator; `b`: basin; `sea`: 1 offshore, 0 onshore; `unc`: unconventional
  - `dy`, `fy`, `py`: years of discovery, final investment decision and production start (or expected start)
  - `lq`: liquids in million barrels a year; `gs`: gas in million m³ a year; `y`: the year of both (the latest GEM publishes; projects give none). Where GEM splits the output (crude, condensate, NGL; associated and non-associated gas), liquids are summed and gas takes the most general row. A recorded zero is dropped, leaving `y`.
  - `boe`: the atlas's sum of both in million barrels of oil equivalent a year, at 164.2 m³ of gas to the barrel (5.8 thousand cubic feet, the SPE convention), used only to size the dot
  - `rs`: the latest reserves figure as `[fuel, class, quantity, unit, year]`, verbatim; classes vary from source to source (2P, remaining, in place, Russian A+B+C1...) and do not compare directly
  - `w`: GEM.wiki page, stored only when it is not the name with underscores; `''` when GEM gives none
- **`meta.json`** holds:
  - the four sources with their licence and citation
  - `landmarks`: the atlas's short Arabic and English names of 57 prominent fields and projects (Ghawar, North Field, Rumaila, Kirkuk …), by GEM unit id: labels on the map from mid zoom, and the field's Arabic name in its dossier, tooltip and search
  - the atlas's Arabic names for prominent systems
  - sourced notes on fourteen strategic lines, each linked to chokepoints and conflicts and checked against the sources on the date given: nine active (East–West, Habshan–Fujairah, SUMED, Kirkuk–Ceyhan, Druzhba, TurkStream, Greater Nile, Arish–Ashkelon, the Myanmar–China lines) and five halted (Nord Stream 1 and 2, Yamal–Europe, IPSA, Kirkuk–Baniyas, Masila–al-Shihr)

Idle and mothballed lines (Nord Stream, Yamal–Europe, Kirkuk–Baniyas, for example) are a layer of their own, off by default and drawn dotted; proposed, shelved, cancelled and retired lines are not included. GEM's status is as of each release; actual flows can differ, and the notes say so where they were checked. Some routes are only straight lines between the ends (`acc: low`), and the dossier says so.

Cite: Global Energy Monitor, Global Gas Infrastructure Tracker (November 2025 release for pipelines, October 2026 for LNG terminals); Global Oil Infrastructure Tracker - Oil/NGL Pipelines - June 2026 release; Global Oil and Gas Extraction Tracker, 2026 release (March 2026).

Fields follow GEM's coverage: units producing 1 million boe a year or more, or holding 25 million boe of reserves. Discovered but undeveloped fields, abandoned ones and the 465 fields without coordinates are left out. Mothballed fields go with the halted layer. Names stay in English as GEM gives them.

`npm run check-data` checks that every segment is a line with a known fuel and status, a unique id and known states, and a stop year only if it is halted; that LNG terminals have a type, status and valid coordinates; that every Arabic name and note points to a line in the data, with known chokepoints and conflicts and at least one https source; and that fields have a unique id, a known kind, status and state, valid coordinates and positive production, and that projects and their fields point to each other.

## Power plants (`power/`)

The Power & industry lens loads these files on demand. They come from the official download of Global Energy Monitor's **Global Integrated Power Tracker** (September 2026 V2 release, **CC BY 4.0**), which brings together GEM's eight power trackers: coal, oil and gas, nuclear, hydropower, utility-scale solar, wind, bioenergy and geothermal.

There is one entry per GEM location (a plant, or a project of several phases). Its units that are operating, under construction or mothballed are summed. A location whose units are all retired is kept as a retired plant when GEM gives its start and retirement years, for the timeline only (GEM tracks coal retirements since 2000, others in part). The plant takes the type with the most capacity, and the location of its largest unit. Proposed, cancelled, shelved and retired units are left out. Solar, wind and bioenergy plants under 50 MW and other plants under 20 MW are dropped; every nuclear and geothermal plant is kept. GEM's own thresholds come first (coal from 30 MW; oil and gas from 50 MW, or 20 MW in the EU and UK; wind from 10 MW; hydropower from 30 MW; bioenergy from 20 MW). Units with a TransitionZero id (`TZ:`) are left out: GEM sourced them partly from TransitionZero's Solar Asset Mapper, which is under CC BY-NC 4.0.

- **`plants.json`** (minified) holds what the map, tooltip and search need, as parallel columns:
  - `id`: GEM location id less 10¹¹ (`L100000601194` is 601194)
  - `n`: name as GEM gives it
  - `t`: one letter per plant: `c` coal, `g` oil and gas, `n` nuclear, `h` hydropower, `s` solar, `w` wind, `b` bioenergy, `e` geothermal
  - `s`: one letter per plant: `o` operating, `c` under construction, `m` mothballed, `r` retired (shown only with the timeline)
  - `mw`: capacity of those units in MW
  - `x`, `y`: longitude and latitude × 1,000
  - `c`: index into `iso` (the ISO3 codes), or −1
  - `y0`: first year in service of its operating or mothballed units (for a plant under construction, its expected year), 0 when unknown; `y1`: the year a retired plant closed, 0 otherwise. With the map's year filter on, a plant shows from `y0` until `y1`.
  - `pa`: index into `parents`, the company each plant answers to (its first, largest parent, else its first owner, without the share), or −1; it lights up a company's sites across the infrastructure lenses
  - `ar`: `[position, Arabic name]` for plants in Arab League states whose GEM local name is in Arabic (not Persian or Urdu)
- **`detail/<ISO3>.json`** (minified, `_` for the one plant without a state) maps each plant id to the rest:
  - `op`, `con`, `mb`, `ret`: MW operating, under construction, mothballed and retired
  - `mix`: `[type, MW]` for the 200 plants that mix types
  - `approx`, `c`, `sub`: approximate location, states (two for binational dams) and province
  - `y`, `yc`, `ry`: first year in service, expected year of the first unit under construction, and earliest planned retirement
  - `tech`, `fuel`: technology and fuel as GEM gives them (the dossier translates the common ones)
  - `u`: number of units
  - `o`, `par`: owner and, where different, parent
  - `riv`: river (hydropower)
  - `chp`, `ccs`, `cap`: combined heat and power, carbon capture, and the industry a captive plant serves
  - `w`: GEM.wiki page, stored only when it is not the name with underscores; `''` when GEM gives none
- **`countries.json`** (minified) holds each state's capacity by type in MW, `op` in operation and `con` under construction, summed over every unit GEM lists however small (TransitionZero-sourced units still left out; binational dams split by each state's share). It feeds the country summary the lens shows when zoomed out (capacity in operation, renewable share, coal share, capacity under construction) and the electricity section of the country dossier. Rooftop (distributed) solar is not in the tracker's units, so solar's share is below the real one in some states.
- **`meta.json`** holds the source with its licence and citation, and `landmarks`: the atlas's short Arabic and English names of 54 prominent plants (dams, nuclear and solar plants, the region's largest stations), by location id. They label the map from mid zoom, and give a plant its Arabic name where GEM gives none.

Cite: Global Energy Monitor, Global Integrated Power Tracker, September 2026 release.

`npm run check-data` checks that the columns line up, that type and status codes and states are known and coordinates valid, that every plant is in the detail file of its state, and only there, and that the state totals have known states and types and positive capacities.

## Mines and heavy industry (`industry/`)

The industry mode of the Power & industry lens loads these files the first time it opens. They come from the official downloads of six Global Energy Monitor trackers, each under **CC BY 4.0** (stated on its About sheet):

- Coal mines (`cm`): Global Coal Mine Tracker, August 2026 release (non-closed mines)
- Coal terminals (`ct`): Global Coal Terminals Tracker, December 2024 release
- Iron ore mines (`io`): Global Iron Ore Mines Tracker, September 2026 (V1) release
- Iron and steel plants (`st`): Global Iron and Steel Tracker, September 2026 (V1) release (plant data, capacities and production)
- Cement plants (`ce`): Global Cement and Concrete Tracker, July 2026 (V1) release
- Chemical plants (`ch`): Global Chemicals Tracker, November 2026 (V1) release (ammonia, methanol, olefins and aromatics)

Sites that are operating, under construction or mothballed and have coordinates are kept. A coal mine counts as under construction when GEM lists it as proposed with the detail "Construction". A mine's expansions (rows under the same mine id) and a terminal's units are grouped, taking the status of the most advanced. A steel plant's status and capacity come from the capacities sheet ("operating pre-retirement" counts as operating), and its output is the latest year of crude steel on the production sheet. A chemical plant's capacity is the sum of its operating products.

- **`sites.json`** (minified) has one entry per site:
  - `id`: GEM id (`M…` mine, `T…` terminal, `P…` plant or asset), unique across layers; `l`: layer
  - `n`: name; `ar`: GEM's local name when it is Arabic (not Persian or Urdu)
  - `st`: `operating`, `construction` or `mothballed`
  - `lon`, `lat`, `approx`; `c`: ISO3 code of the state (French overseas regions under FRA); `sub`: province
  - `cap`: capacity in operation; `capc`: capacity under construction (expansions, units, plants); `prod`, `py`: output and its year. Units are million tonnes a year for coal mines, terminals and cement, and thousand tonnes a year for iron ore, steel and chemicals.
  - `o`, `par`: owner and parent; `y`: first year in operation; `ccs`: carbon capture or use; `w`: GEM.wiki page when it is not the name with underscores, `''` when GEM gives none
  - Coal mines: `mt` mine type, `ct` coal type, `res` proven and probable reserves (Mt), `ch4` GEM's methane emissions estimate (million tonnes a year), `wf` workforce, `cf` coalfield, `dest` main consumer
  - Coal terminals: `port`, `tt` terminal type, `pt` cargo, `src` coal source
  - Iron ore mines: `res` reserves (thousand tonnes)
  - Steel: `iron` iron capacity, `eq` production equipment, `prd` products, `wf` workforce
  - Cement: `clk` clinker capacity, `pt` plant type, `kil` kilns
  - Chemicals: `pc` capacity by product, `prd` products, `fs` feedstock, `pt` plant type
- **`meta.json`** holds the six sources with their licence and citation.

Cite each tracker as its About sheet recommends, for example: Global Energy Monitor, Global Coal Mine Tracker, August 2026 release.

`npm run check-data` checks that every site has a unique id, a known layer with a source, a known status and state, valid coordinates and positive capacities.

## Events known only to a province (`violence/provinces.json`)

`scripts/build-violence.ts` writes it with the lens's other files. `provinces` lists `[state, Natural Earth code]`;
each year holds five numbers per province: its index in `provinces`, the number of events UCDP locates no more
precisely than the province (`where_prec` 4), and the best estimate of their deaths by type (state-based, non-state,
one-sided). The province is the one of `geo/admin1/areas/` that UCDP's point for the event (the province's centre)
falls in, among the provinces of the state the event counts for; `meta.json` counts the events placed
(`provinceEvents`) and those whose point fell in no province (`provinceUnplaced`), which stay in the state's sums only.
Natural Earth's divisions are older than UCDP's in places, so a few events sit in a neighbouring or a former province.

## Provinces inside the states (`geo/admin1/`)

The borders between first-order divisions (provinces, governorates, states, regions) and their names, from Natural
Earth's 1:10m "Admin 1 – States, Provinces" (public domain), built by `scripts/build-admin1.ts` (the commands are at the
top of the script; the 41 MB source file is not in the repository). The map's "Province borders" layer reads them, a
state at a time.

- `admin1/index.json`: the source, the counts and `states`, the number of divisions of each state that has a file.
- `admin1/<ISO3>.json`: `per` (1000), `lines` and `names`. A line is the border two divisions of the same state share,
  as whole numbers to divide by `per`: its first point, then the step to each next one. A state's outer border and
  coast are not in the file (the map draws them from its own country shapes). `names` rows are
  `[Arabic, English, lon, lat]`, the largest division first.
- A division belongs to the state of the atlas's map that its label point lies in. Lines are thinned to 0.003 of a
  degree. The generic first word of an Arabic name ("محافظة", "ولاية"…) is dropped and a few names are corrected by
  hand; the script lists both.
- `admin1/areas/<ISO3>.json`: the divisions' areas, for what shades a division (the Organized violence lens). `ids` are
  Natural Earth's codes (`adm1_code`) in the order of `names`; `outer` the edges only one division has (coast and state
  border, thinned to 0.02 of a degree: the map clips a shaded division to its own country shape); `rings` each
  division's rings as lists of edges: `n` is `lines[n]` of the state's file, `lines.length + n` is `outer[n]`, and
  `-1 - n` is edge `n` backwards.
- The source is not current everywhere: Sudan has 17 states in it, South Sudan 10, Morocco its regions of before 2015.
  A state of one division, or of islands that do not touch (Palestine's two parts), has no file.

## Rivers, cities and water names (`geo/rivers.json`, `geo/cities.json`, `geo/water.json`)

Two optional base layers from Natural Earth 1:50m, version 5.2.0-pre of the `natural-earth-vector` repository. They are public domain. Each file loads the first time its layer is turned on in the map's layers menu.

- `rivers.json` holds rivers and lake centrelines, one row per Natural Earth feature: `[scalerank, lines]`.
  - `scalerank` runs from 1 (the largest) to 6. The map shows ranks 1–2 in the world view and more as it zooms in.
  - `lines` is a list of `[lon, lat]` lines, simplified with a 0.02° tolerance and rounded to 2 decimals.
  - The 1:50m file has no Arabic names. The names of the major rivers are in `water.json`.
- `cities.json` holds populated places, the most populous first, without scientific stations and historic places: `[name, name_ar, lon, lat, pop_max, scalerank, capital]`.
  - `capital` is 1 for national capitals (`Admin-0 capital` and `Admin-0 capital alt`).
  - The map places cities after every other name: a dot and its name where both fit, larger ranks as it zooms in, capitals from the regional view.
  - Populations (`POP_MAX`) are Natural Earth's approximate estimates and are only used for ranking.
- `water.json` holds the names the map sets on the water, in two lists:
  - `seas`: `[name_ar, name, featurecla, scalerank, lon, lat]` for 116 oceans, seas, gulfs, bays, straits and channels, with Natural Earth's own Arabic names. Each sits at the point inside its water farthest from the coasts. The points for the Persian Gulf, the Red Sea, the Mediterranean and the Gulf of Aden were set by hand, because the computed ones fall among other names. The layer "Sea and ocean names" is on by default.
  - `rivers`: `[name_ar, name, scalerank, places]` for 59 major rivers. Natural Earth has no Arabic river names at this scale, so these names are the atlas's own. `places` lists up to three places along the river's longest line (half way, then a third and two thirds of the way). Each place is `[lon, lat, lon2, lat2]`, the place and a point further on that gives the line's direction. The map uses the first place where the name fits, and shows river names with the rivers layer.

### Evidence ledger

`docs/evidence-ledger.json` records, for every source added in the December 2026 sourcing pass, what part of the
record the page supports, the verbatim quote it was checked against, the parts of the record no source read
supports, and anything a source says differently. A record from that pass is `verified: true` only when every
part is supported and nothing differs; otherwise it keeps its sources and stays unverified. `npm run gap-report`
lists the open differences and unsupported parts in `docs/gap-report.md`.
