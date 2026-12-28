# Gap report

Generated 2026-12-08 by `npm run gap-report`. Do not edit by hand.

A record is *sourced* when it names at least one source, and *verified* when this edition has also checked it
against that source (`verified: true` with a `lastChecked` date). Everything else is shown in the atlas with the
"not yet verified" mark.

## Coverage

| Collection | Records | Sourced | Verified | Wikipedia only | Tertiary only |
|---|---:|---:|---:|---:|---:|
| conflicts | 40 | 40 | 40 | 0 | 0 |
| events | 113 | 113 | 113 | 0 | 0 |
| chokepoints | 11 | 11 | 11 | 0 | 0 |
| countries | 54 | 54 | 54 | 0 | 0 |
| relations | 320 | 320 | 316 | 0 | 1 |
| blocs | 24 | 24 | 24 | 0 | 0 |
| bilateral | 11 | 11 | 1 | 0 | 0 |
| resources | 220 | 220 | 150 | 0 | 5 |
| sites | 155 | 155 | 155 | 0 | 1 |
| groups | 41 | 41 | 0 | 0 | 9 |
| disputed | 102 | 102 | 95 | 0 | 5 |
| religion | 195 | 195 | 195 | 0 | 0 |
| nuclear | 42 | 42 | 41 | 0 | 19 |
| nuclear-sites | 35 | 35 | 35 | 0 | 2 |
| nuclear-zones | 5 | 5 | 0 | 0 | 0 |
| actors | 146 | 146 | 146 | 0 | 0 |
| actor-links | 324 | 324 | 324 | 0 | 1 |
| drivers | 751 | 751 | 751 | 0 | 0 |
| event-links | 79 | 79 | 79 | 0 | 0 |
| **All** | **2668** | **2668** | **2530** | **0** | **43** |

## Source links by class

| Class | Links |
|---|---:|
| primary | 98 |
| official | 694 |
| academic | 1615 |
| news | 2140 |
| tertiary | 948 |

## Records without a source

None.

## Records that cannot be placed in time

With the year filter on, a record with no start date is left out and counted, never placed.

| Collection | Records | No date |
|---|---:|---:|
| relations in force today | 225 | 10 |
| actor-links | 324 | 163 |
| drivers | 751 | 177 |

## Assessments that stand without a source

Links between timeline events labelled an analytical assessment of sequence, with no source attached: 6 of
85. The event's own file shows them with that label; the "Why here?" panel leaves them out and says how many.

| From | To | Type | Basis |
|---|---|---|---|
| `gaza-ceasefire-2025` | `gaza-ceasefire-year` | precededBy | assessed |
| `syria-uprising-2011` | `assad-fall` | precededBy | assessed |
| `halabja` | `kurdish-safe-haven-1991` | precededBy | assessed |
| `rohingya-2017` | `myanmar-coup` | precededBy | assessed |
| `srebrenica` | `dayton` | precededBy | assessed |
| `first-congo-war` | `m23-goma` | precededBy | assessed |

## Ethnic extents: the GeoEPR trial

The atlas's own 41 group extents remain indicative and unverified. GeoEPR 2021 (CC BY-NC-SA 4.0) is shown beside
them as a second source of the Ethnic lens, not in their place.

| Measure | Count |
|---|---:|
| Rows in the source (a group in a state in a period) | 1685 |
| Entries stored (rows sharing one area merged) | 964 |
| Entries with an area drawn | 831 |
| Entries coded for 2021, the last year | 738 |
| Of those, with an area in the file | 638 |
| Distinct group names in the source (English only) | 614 |
| Atlas groups whose English name is identical to a source name | 26 of 41 |

Identical names: `arabs`, `kurds`, `persians`, `turks`, `armenians`, `georgians`, `chechens`, `russians`, `ukrainians`, `tatars`, `tibetans`, `mongols`, `pashtuns`, `baloch`, `fulani`, `hausa`, `yoruba`, `igbo`, `zulu`, `serbs`, `albanians`, `bosniaks`, `basques`, `catalans`, `druze`, `jews`.

No identical name: `azeris`, `uyghurs`, `han`, `punjabis`, `bengalis`, `tamils`, `rohingya`, `hutu-tutsi`, `somalis`, `oromo`, `amhara-tigray`, `berbers`, `irish`, `yazidis`, `sikhs`.

What is open: the source names its groups in English only, so they are shown untranslated except for the identical
names above; a match of names is not a match of groups, since the source codes each state separately under its own
definition of political relevance; the data ends in 2021; and the outlines are simplified for a world map.

## Where a source says something different

From `docs/evidence-ledger.json`. These records stay unverified until the text is corrected or the difference is
resolved; the corrections already applied are listed in `public/data/curated/corrections.json`.

| Collection | Record | What the source says |
|---|---|---|

## Differences already resolved

| Collection | Record | Outcome |
|---|---|---|
| choke_bilateral | `bilateral:ARM|AZE` | corrected: Corrected the dates of the first Karabakh war to 1988–1994, as given by the Council on Foreign Relations. |
| choke_bilateral | `choke:bab-al-mandab` | corrected: Rechecked on 2026-12-21. The bordering states are now sourced, and the risk text was brought up to date: government forces withdrew from the area overlooking the strait on 15 November 2026, leaving the Houthis in control. |
| choke_bilateral | `choke:bosphorus` | corrected: Rechecked on 2026-12-21. The width is now given as the EIA gives it (less than half a nautical mile) and the unsourced statements on grain were removed. |
| choke_bilateral | `choke:cape-of-good-hope` | corrected: Rechecked on 2026-12-21. The days added are now given per source (UNCTAD about 12, EIA about 15 for tankers from the Arabian Sea) and the unsourced mention of insurance was removed. |
| choke_bilateral | `choke:danish-straits` | corrected: Rechecked on 2026-12-21. The unsourced alternatives and the mention of environmental safety were removed; the insurance checks are dated and attributed. |
| choke_bilateral | `choke:hormuz` | corrected: Rechecked on 2026-12-21. The UAE was removed from the bordering states (the sources place the strait between Oman and Iran), the UAE pipeline is named as the EIA names it, the LNG share is the EIA's figure, and the risk text now gives the state of the strait in mid-December 2026. |
| choke_bilateral | `choke:malacca` | corrected: Rechecked on 2026-12-21. The 'Malacca dilemma' wording and the unsourced list of dependants were replaced with the EIA's description and its figure for China's share. |
| choke_bilateral | `choke:panama` | corrected: Rechecked on 2026-12-21. The El Niño link is now sourced, the unsourced statement on grain exports was removed, and the dispute over control of the canal was added. |
| choke_bilateral | `choke:suez` | corrected: Rechecked on 2026-12-21. 'Parts of it widened to allow two-way transit' was removed, the trade shares are UNCTAD's, and the risk text now gives the canal authority's November 2026 revenue. |
| ethnic | `armenians` | corrected: Removed the unsupported end year 1917 from the dating of the Armenian genocide, keeping the 1915 start on which the sources agree. |
| ethnic | `igbo` | corrected: Corrected the Biafran war death toll from 'hundreds of thousands' to 'more than a million people', per the BBC. |
| ethnic | `persians` | corrected: Persians are now described as the majority in Iran (about 61% per Al Jazeera) rather than a plurality. |
| ethnic | `tatars` | corrected: Corrected the return of the Crimean Tatars: they were allowed back as the Soviet Union collapsed in 1991, according to the BBC. |
| ethnic | `zulu` | kept: The body of the EBSCO page read says isiZulu is the most prevalent of the country's twelve official languages; the 'eleven' in its summary and in the BBC profile is the older count, so the record stands. |
| intel | `COD` | corrected: Rechecked on 2026-12-21: Added that, according to the Council on Foreign Relations, the AFC and M23 have been merged into the Front for the Refoundation of the Nation led by Joseph Kabila. Katanga currents and the Lake Edward border claim removed (no source). System label follows the constitution (president "elected by direct universal suffrage"; provinces and "decentralized territorial entities"). |
| intel | `PRK` | corrected: Rechecked on 2026-12-21: Corrected the disputes entry: North Korea's constitution as revised in March 2026 bounds its territory by South Korea and drops unification, according to The Korea Times. System wording sourced to Freedom House: "a one-party state led by a dynastic totalitarian dictatorship". |
| intel | `SAU` | corrected: Rechecked on 2026-12-21: Saudi Arabia stays listed under BRICS, marked in the bloc record as invited and not formally joined (pending). "Absolute monarchy" is now sourced to Freedom House ("Saudi Arabia's absolute monarchy restricts almost all political rights"). BRICS was removed from the country's blocs, since the CFR backgrounder says Saudi Arabia has delayed officially joining; the blocs lens still shows it as invited. |
| intel | `SSD` | corrected: Rechecked on 2026-12-21: The system description was updated: President Kiir dissolved the transitional unity government in September 2026 and appointed a caretaker administration. Juba Arabic and other border sections removed (no source). |
| intel | `SYR` | corrected: Rechecked on 2026-12-21: Reworded the description of Syria's parliament: it was chosen by indirect vote in October 2025, not by universal suffrage, according to Al Jazeera. Kurdish removed from languages (BBC lists Arabic). The Suwayda wording now follows the EU Asylum Agency's Syria guidance (December 2026): 30 to 40 Druze factions formed the National Guard Forces in August 2025, pledged to al-Hijri, who rejected talks with the transitional government. |
| resources | `entry:ARE:gas` | corrected: Updated the UAE's gas reserves to about 297 Tcf for 2025 (US EIA) and changed 'mostly sour' to 'including large sour deposits'. |
| resources | `site:groningen` | confirmed: Rechecked on 2026-12-23: 'Closed in 2024' matches the permanent closure date the sources give (wells shut permanently on 1 October 2024); that extraction had already stopped on 1 October 2023 is a nuance the one-line note does not contradict. the note matches the sources read; nothing changed. |
| resources | `site:kalahari-manganese` | confirmed: Rechecked on 2026-12-23: Replaced “the world's largest reserves” with the US Geological Survey's figures: about 70 percent of identified resources and about a quarter of reserves. the note matches the sources read; nothing changed. |
| resources | `site:sharara` | confirmed: Rechecked on 2026-12-23: Added Euronews's capacity estimate for El Sharara (about 350,000 b/d) alongside the 300,000 figure, and clarified that the valve shut on 21 September 2026 was on the pipeline to Zawiya. the note matches the sources read; nothing changed. |
| resources | `site:uyuni` | corrected: Rechecked on 2026-12-23: Already corrected: the record now says 'among the world's largest identified lithium resources', which holds under both USGS editions (Bolivia tied first at 23 Mt in MCS 2025, second to Argentina in MCS 2026). the note was rewritten to state only what the sources read support. Removed or reworded as unsupported: that the resource figure is for the Uyuni salt flat specifically (USGS gives a national total); "world's largest" as of the latest USGS edition. |
| timeline | `afpak-open-war` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. Previously unsupported: That Qatari, Turkish and Saudi mediations 'followed' the February 2026 open war (see discrepancy). |
| timeline | `aleppo-sdf-deal` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. |
| timeline | `arab-spring` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: The unseating of Egypt's ruler (no page read states it explicitly); Libya's ruler being unseated by the protest wave (BBC timeline read records Gaddafi "ruled until he was killed in 2011" only in a caption). |
| timeline | `armenian-genocide` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: "founding event of the global Armenian diaspora"; "continuing historical point of contention" (not stated explicitly in pages read); end year 1917. |
| timeline | `assad-fall` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: The figure 'fifty-three years' of Assad family rule is not stated by any source read (BBC: Hafez al-Assad 'seized power in 1970', which gives 54 years to December 2024; 53 years if counted from his 1971 presidency); Severing of Iran's land corridor toward Lebanon (CFR mentions only the weakening of Iran's 'strategic depth' in Syria). |
| timeline | `bamako-blockade` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: Fuel blockade 'begun in September 2025' (see discrepancy); Characterisation as 'a shift from military assault to economic strangulation' (interpretive; the blockade declaration followed coordinated military attacks on 25 April 2026). |
| timeline | `biafra` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: exact start date 6 July 1967 (sources read give 1967 and the 30 May 1967 declaration only). |
| timeline | `cuban-missile` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: exact start date 16 October 1962 (page read gives U-2 photographs on 14 October, presented to the White House "the next day"). |
| timeline | `darfur-2003` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. |
| timeline | `el-fasher` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: Siege length of 'around thirty months' (all three sources say 18 months); Fall on 26 October 2025 exactly (CFR: 27 October; UN News: 'late October'; AP: killings 25–27 October). |
| timeline | `ethiopia-2026` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: The specific start date 24 September 2026 (sources read give 23 September for the 'defensive war' statement and 20 September for the alliance). |
| timeline | `gaza-ceasefire-year` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. |
| timeline | `gulf-war-1991` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. |
| timeline | `halabja` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: Lower bound of 3,200 deaths (sources read give "an estimated 5,000" / "as many as five thousand"); Classification as genocide "in several jurisdictions" beyond Iraq (no page read lists the other jurisdictions). |
| timeline | `holocaust` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: that the Holocaust was "the decisive impetus" for the 1948 Convention (page read credits "the tireless efforts of Raphael Lemkin"). |
| timeline | `houthi-sanaa` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: "Long attrition" characterisation is paraphrase (CFR speaks of stalemate / intractable civil war). |
| timeline | `india-partition` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. Previously unsupported: death toll of "hundreds of thousands" (source read gives a higher figure). |
| timeline | `iran-iraq-war` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. |
| timeline | `islamabad-memorandum` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: Co-mediation by Qatar and Oman (sources read name only Pakistan as mediator); Collapse on 8 July 2026 exactly (see discrepancy). |
| timeline | `israel-1948` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. |
| timeline | `korean-war` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: characterisation as "a proxy war between the blocs". |
| timeline | `lausanne` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: treaty date 24 July 1923; that the treaty drew modern Türkiye's borders; "more than a million people" as the number moved by the exchange. |
| timeline | `lebanon-war-2026` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. |
| timeline | `pokrovsk` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: That Russia's territorial gains for (all of) 2026 'remained close to nil' — sources read cover only January–April 2026 and show sharply slower gains and one month of net loss, not a full-year near-zero figure; Offensive 'begun in July 2024' (see discrepancy). |
| timeline | `rohingya-2017` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. |
| timeline | `russian-revolution` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: exact day 7 November 1917 (sources read give "November 1917" and 6 November for the start of the seizure); "first socialist state"; reincorporation of the Caucasus and Central Asian republics specifically. |
| timeline | `saudi-foundation` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: that the 1938 oil discovery "transformed the region's position in the world economy" (interpretive). |
| timeline | `soviet-collapse` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: That the republic borders were never drawn to be international boundaries; That these borders are the source of most subsequent post-Soviet conflicts. |
| timeline | `srebrenica` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. |
| timeline | `tigray-war` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. Previously unsupported: Start date of 3 November 2020 (sources read give 4 November). |
| timeline | `twelve-day-war` | corrected: Rechecked on 2026-12-21: the summary and, where needed, the date were rewritten so that each statement rests on the sources read; statements no source supports were removed, and a day or month no source gives was reduced to the precision the sources support. Previously unsupported: The exact ceasefire date of 24 June 2025 (see discrepancy); That the ceasefire 'held' continuously until 28 February 2026 is implied, not stated, by the sources read. |
| timeline | `venezuela-intervention` | corrected: Rechecked on 2026-12-21: the summary already matched the sources read (earlier corrections); nothing further changed. Previously unsupported: 'The start of a US-sponsored transition' — see discrepancy. |
| disputed | `jammu-kashmir` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "about 70% of its people" live in the Indian-controlled part (Newsweek gives about 7 of 13 million; BBC gives about 10 million of roughly 16 million); most of Ladakh as Indian-controlled (not stated explicitly). |
| disputed | `israel` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "169 of the other 192 UN member states recognise Israel, and 23 have never recognised it or have withdrawn recognition" as of February 2026 - no source read gives 169/23; Natural Earth marking Israel as disputed. |
| disputed | `ilemi` | corrected: Rechecked on 2026-12-28: text unchanged; every statement is in the sources read. |
| disputed | `arunachal` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "nearly four-fifths" of the state claimed (Al Jazeera 2020 says China claims 90,000 sq km, "nearly all" of the state); China occupied parts in 1962 "and then withdrew" (war confirmed, withdrawal not read); 2024 satellite imagery of Chinese villages along and inside the disputed territory. |
| disputed | `gilgit-baltistan` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "about 1.7 million people (2023 census)" - no source read gives this figure. |
| disputed | `brazilian-island` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: uninhabited; location at the Uruguay-Quaraí confluence and tripoint with Argentina; "Neither has tried to enforce its claim". |
| disputed | `transnistria` | corrected: Rechecked on 2026-12-28: text unchanged; every statement is in the sources read. |
| disputed | `baikonur` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: agreement "ratified in 2005"; that Kazakhstan "took control of the Baiterek launch complex" in March 2023 (source read says a Kazakh court ordered the Russian operator's local assets seized). |
| disputed | `belize` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: origins in British and Spanish treaties of the 17th and 18th centuries; written stage closed in June 2023. |
| disputed | `bhutan-northwest` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "about 1,504 km²"; "including areas India considers Bhutanese". |
| disputed | `bhutan-chumbi` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "about 1,504 km²"; "including areas India considers Bhutanese". |
| disputed | `sabah` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: Dutch court ruling of 2023 (no readable source; SCMP refused); "Dormant claim" wording and the argument that the territory was only leased; That the claim covers the eastern part of Sabah specifically. |
| disputed | `tiran-sanafir` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: That King Abdulaziz handed over administration in 1950 "for fear of Israeli expansion"; The Natural Earth depiction. |
| disputed | `mayotte` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: The 1976 vote; An explicit statement that the Comoros claim Mayotte (not in the lines of the sources read). The Comorian claim and the 1974 vote are sourced to allAfrica (7 Jul 2025): more than 63% of Mayotte's electorate voted against independence; "Mayotte is Comorian", successive governments insist. |
| disputed | `kurils` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: Japan regarding the islands as "illegally occupied" (wording not in sources read). |
| disputed | `south-sandwich` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: An explicit statement that Argentina claims the South Sandwich Islands; Uninhabited volcanic chain (description). Argentina's claim is sourced to its foreign ministry (10 Jun 2024): it "once again reaffirms its sovereignty rights over the Malvinas, South Georgias and South Sandwich Islands". |
| disputed | `paracels` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "About 130" islands and reefs; Explicit "military and civilian uses" wording. |
| disputed | `isla-aves` | corrected: Softened 'these have been resolved': France, the Netherlands and the US confirmed Venezuela's title by treaty, but Dominica and other eastern Caribbean states have disputed it. |
| disputed | `senkaku` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: The Taiwanese name Tiaoyutai; The specific March 2023 incursion (EIA only gives the 2023 annual record of Chinese coast guard vessels in the contiguous zone). |
| disputed | `abu-musa` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: Administration as part of Hormozgan province; That the July 2026 US strikes hit "Iranian government sites" specifically (AP only says strikes on the island). |
| disputed | `tunbs` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: Administration as part of Hormozgan province; That the UAE claims them as part of the Emirate of Ras al-Khaimah. |
| disputed | `serranilla` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: Honduras as a claimant (the Atlas Caraïbe study lists Jamaica, Nicaragua and the US instead); Administration as part of San Andrés and Providencia. Parties corrected: the Atlas Caraïbe study lists Jamaica, Nicaragua and the United States as claimants, not Honduras; Nicaragua is left out of the field because the 2012 judgment in its case found for Colombia. |
| disputed | `hans-island` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: Ratification by the Danish parliament on 19 December 2023 (only a blocked secondary site gave this date); "After 17 years of talks". |
| disputed | `dokdo` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "89 rocks". |
| disputed | `perejil` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: The Moroccan name "Tura" in an English source (Elcano gives "Perejil/Toura o Leila"); That Spain administers it as one of the plazas de soberanía (sources describe sovereignty as disputed and the islet as unoccupied after 2002). |
| disputed | `vukovar-island` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "Cadastral boundaries" wording (source says existing administrative boundary). |
| disputed | `sarengrad-island` | corrected: Rechecked on 2026-12-28: The statements no source read supports were removed or reworded: "Cadastral boundaries" wording (source says existing administrative boundary). |
| disputed | `lawa` | corrected: The dispute was re-described: France and Suriname agreed an updated Maroni-Lawa delimitation in 2021, and the remaining disagreement is over which tributary the border follows (Litani or Marowini). |
| nuclear-sites | `site:fordow` | corrected: Rechecked on 2026-12-23: Corrected the distance from Qom to about 20 km, and replaced the unsupported Israeli attacks of 13 and 16 June 2025 with what the sources report: not targeted in the initial strikes, struck by the United States on 21 June. The Israeli attacks of 13 and 16 June were replaced by what the Arms Control Association reports (not targeted in the initial strikes; US strike of 21 June), and the base is "a military base". |
| nuclear-sites | `site:arak` | corrected: Rechecked on 2026-12-23: Corrected the date the Arak reactor was disabled to January 2016. The stated motive of the 2025 strike was removed. |
| nuclear-sites | `site:barc` | corrected: Rechecked on 2026-12-23: The record follows BARC's own page ('Dr Bhabha established the Atomic Energy Establishment, Trombay (AEET) in January 1954'), the primary source; the World Nuclear Association's 1957 is a secondary account of the same establishment and does not outweigh it. Nothing was unsupported; the founding date follows BARC's own page, as resolved earlier. |
| nuclear-sites | `site:bikini` | corrected: Rechecked on 2026-12-23: Corrected the number of tests at Bikini: 23 detonations in total between 1946 and 1958, i.e. 22 after the first. The "fourth detonation" and the reason given for the end of testing were removed; the count is the 23 detonations the sources give. |
| nuclear-sites | `site:enewetak` | corrected: Rechecked on 2026-12-23: Corrected the number of US nuclear tests at Enewetak to 44, per the Institute for Energy and Environmental Research's count. The crater is no longer named "Cactus"; the source says a test crater on Runit Island. |
| nuclear-sites | `site:semipalatinsk` | corrected: Rechecked on 2026-12-23: The number of nuclear tests is now attributed: 456 per the Carnegie Endowment and at least 468 per RFE/RL. "Main" test site and "little regard" were removed; the health effects are attributed to RFE/RL. |
| nuclear-sites | `site:la-hague` | corrected: Rechecked on 2026-12-23: Corrected La Hague's share of world reprocessing capacity from “nearly half” to most of it (1,700 of about 2,000 tonnes a year), on World Nuclear Association figures. The customer countries were removed and the location is Normandy, as the source says. |
| nuclear-sites | `site:al-kibar` | corrected: Rechecked on 2026-12-23: Corrected the quantity of nuclear material in Syria from 27 tonnes to around 73 tonnes of natural uranium metal, as verified by the IAEA. The day of the strike and the operation name were removed. |

## Parts of sourced records that no source read supports

| Collection | Record | Unsupported |
|---|---|---|
| choke_bilateral | `bilateral:ARM|AZE` | That Armenia published the full text of the agreement; Stated estimates of the signing date ranging from end-2026 to 2028 (CFR mentions only a constitutional referendum scheduled for 2027); Dating of the first war as 1992–1994 (see discrepancy) |
| choke_bilateral | `bilateral:CHN|TWN` | Substantial cross-strait economic exchange / trade not severed (not stated in the lines read) |
| choke_bilateral | `bilateral:DZA|MAR` | 1963 Sand War; Shutdown of the Maghreb–Europe gas pipeline; Competition for Maghreb leadership |
| choke_bilateral | `bilateral:ETH|ERI` | Eritrean independence dated to 1993 (CFR says the independence war concluded in 1991; the 1993 date is not stated in pages read); That the severing of relations itself occurred in October 2026 (CFR dates the rupture to 2026 without a month; Eritrean troop crossings are dated early/mid-October 2026) |
| choke_bilateral | `bilateral:IND|PAK` | Permanent Court of Arbitration ruling of 31 August 2026 that the treaty remains fully binding, and the Pakistani welcome / Indian rejection (pca-cpa.org returned 403; the search budget for this session was exhausted before this could be searched; the CFR page read does not mention it) |
| choke_bilateral | `bilateral:PAK|AFG` | Durand Line drawn in 1893 and not recognised by any Afghan government since 1947 (CFR calls it 'the contested British colonial border' without those dates); Historic Pakistani support for the Taliban (not in the lines read) |
| choke_bilateral | `bilateral:RUS|UKR` | 1994 Budapest Memorandum and renunciation of nuclear weapons (no page read states it); October 2026 declaration by Ukraine's president of openness to freezing the front line in exchange for security guarantees (not found in the pages read; search budget exhausted before a dedicated search) |
| choke_bilateral | `bilateral:TUR|GRC` | airspace; eastern Mediterranean exclusive economic zones; the characterisation as legal rather than sectarian (analytical assessment) |
| choke_bilateral | `bilateral:USA|CHN` | Fentanyl chemical precursors as a point of disagreement (not found in the lines read); 'Deep economic interdependence' as an explicit characterisation |
| choke_bilateral | `bilateral:VEN|GUY` | Venezuela's 1962 declaration of nullity; 1966 Geneva Agreement; Referral to the ICJ in 2018 and Venezuela's non-acceptance of jurisdiction (the ICJ overview text did not render in the fetched page; judgment PDF returned 403); Stabroek block discoveries; Armed attacks on Guyanese patrols on the Cuyuní River in October 2026 (search budget exhausted before this could be searched) |
| ethnic | `albanians` | Albanian as an independent branch of Indo-European; identity being linguistic rather than religious (interpretation); presence in ITA (not stated by any source read) |
| ethnic | `amhara-tigray` | Tigrayans being Orthodox and Tigrinya Semitic (not stated in sources read); the inference that the shared religion 'rules out a religious dimension in the Tigray war'; dispute specifically over land |
| ethnic | `arabs` | 'the region's largest linguistic group'; wide variation of dialects and local identities; Sunni / Shia / Druze composition (only Muslim and Christian Arabs are stated) |
| ethnic | `armenians` | diaspora exceeding Armenia's own population (no figure found in sources read); presence in USA, LBN (not stated by any source read) |
| ethnic | `azeris` | an explicit statement that more Azeris live in Iran than in Azerbaijan (it follows only by comparing CFR's 'over eighteen million' in Iran with Azerbaijan's total population of 10.3 million); 'basic geopolitical fact in the Baku–Tehran relationship' (framing) |
| ethnic | `baloch` | the explanatory contrast (Sunni minority in Shia Iran vs Sunni group in Sunni Pakistan explaining different dynamics); presence in ARE (not stated by any source read) |
| ethnic | `basques` | the term 'language isolate belonging to no known family' (source says 'distinct from other European languages'); 'the oldest living language in western Europe' (source says only that it is believed to predate the Roman Empire) |
| ethnic | `bengalis` | 'among the world's largest linguistic groups'; West Bengal named specifically; explicit statement that the 1971 separation was on linguistic-national rather than religious grounds |
| ethnic | `berbers` | 'the indigenous population of North Africa'; the label covering Shilha, Rifian, Tuareg and Zenata (Glottolog pages read cover only Kabyle and Tachelhit); presence in LBY, TUN, EGY, MRT (not stated by any source read) |
| ethnic | `bosniaks` | shared language and origin with Serbs and Croats / religion as national marker (only Glottolog's single languoid 'Serbian-Croatian-Bosnian' supports the shared-language point); presence in MNE, HRV, SVN, TUR (not stated by any source read) |
| ethnic | `catalans` | explicit statement that Catalan is Andorra's sole *official* language (BBC profile simply lists Catalan as the language) |
| ethnic | `chechens` | Sunni Muslim (not stated in sources read); end of the second war in 2009 |
| ethnic | `druze` | Arabic-speaking (not stated in sources read); Mount Lebanon, the Galilee and the Golan named as centres |
| ethnic | `fulani` | the specific wording of the targeting cycle in the record |
| ethnic | `georgians` | explicit statement that Kartvelian is independent of / not Indo-European (sources only name the separate Kartvelian family) |
| ethnic | `han` | 'the world's largest ethnic group'; Mandarin, Cantonese, Wu not mutually intelligible while sharing a writing system; presence in SGP, MYS, IDN, THA, USA (not stated by any source read) |
| ethnic | `hausa` | Hausa as a widely used trade language across West Africa; largest group in southern Niger; presence in GHA, SDN (not stated by any source read) |
| ethnic | `hutu-tutsi` | Belgian ethnic identity cards specifically |
| ethnic | `igbo` | presence in CMR, GNQ (not stated by any source read) |
| ethnic | `irish` | Irish as a Celtic language (not stated in the text read); diaspora exceeding the island's population many times over; presence in CAN, AUS (not stated by any source read) |
| ethnic | `jews` | presence in AUS (not stated by any source read) |
| ethnic | `kurds` | Zazaki as a division of Kurdish, and the names Sorani/Zazaki (Glottolog lists Northern Kurdish = Kurmanji and Central Kurdish as separate languages; no source read discusses Zazaki) |
| ethnic | `mongols` | more Mongols live in Inner Mongolia than in the state of Mongolia (no source read gives the comparison or figures) |
| ethnic | `pashtuns` | more Pashtuns live in Pakistan than in Afghanistan (not stated in sources read); presence in ARE (not stated by any source read) |
| ethnic | `persians` | 'Persians are a plurality in Iran rather than an outright majority' (sources read say majority); presence in TJK, UZB (not stated by any source read) |
| ethnic | `punjabis` | Punjab divided in 1947 on religious lines: Muslim Punjabis in the west, Sikhs and Hindus in the east (not stated clearly in sources read; Glottolog only shows Western/Eastern Panjabi in Pakistan/India); presence in GBR, CAN (not stated by any source read) |
| ethnic | `rohingya` | 'one of the world's largest stateless groups' (ranking not stated); presence in SAU, PAK (not stated by any source read) |
| ethnic | `russians` | the analytical judgement that their presence was 'not the cause' of those conflicts |
| ethnic | `serbs` | different scripts and standards; the difference between the groups being religious and historical rather than linguistic (only Glottolog's single languoid 'Serbian-Croatian-Bosnian' supports the one-language point); presence in MNE, HRV, MKD (not stated by any source read) |
| ethnic | `sikhs` | presence in PAK, MYS (not stated by any source read) |
| ethnic | `somalis` | 'among Africa's most homogeneous peoples in language and religion'; 'divided among five states by colonial borders' (Glottolog lists Somali in four countries: Djibouti, Ethiopia, Kenya, Somalia); presence in YEM (not stated by any source read) |
| ethnic | `tamils` | 'among the oldest living written languages' (source only calls Tamil ancient, with a history spanning thousands of years); presence in ZAF, GBR (not stated by any source read) |
| ethnic | `tatars` | Volga Tatars in Tatarstan (Glottolog only shows Tatar and Crimean Tatar as distinct languages) |
| ethnic | `tibetans` | the named provinces Qinghai, Sichuan, Gansu and Yunnan |
| ethnic | `ukrainians` | 'widespread bilingualism' as such (no figure for bilingual share quoted); presence in CAN, KAZ (not stated by any source read) |
| ethnic | `uyghurs` | 'Sunni' specifically (sources say 'mostly Muslim'); presence in TUR (not stated by any source read) |
| ethnic | `yazidis` | Shekhan named as a centre; 'Kurmanji' by name (source says 'a dialect of Kurdish'); presence in GEO, DEU (not stated by any source read) |
| ethnic | `yoruba` | division between Islam and Christianity; Yoruba beliefs in Brazil; presence in TGO, BRA (not stated by any source read) |
| ethnic | `zulu` | presence in ZWE (not stated by any source read) |
| resources | `entry:ARE:gas` | that the reserves are "mostly" sour (sources say "large sour gas deposits") |
| resources | `entry:BDI:nickel` | "among the world's largest" by size — source read says among the highest-grade undeveloped lateritic nickel deposits |
| resources | `entry:CMR:oil` | declining Cameroonian oil output (no source read states the trend) |
| resources | `entry:COG:oil` | Pointe-Noire named as the offshore base (not stated in sources read) |
| resources | `entry:GEO:manganese` | "among the oldest in the world" |
| resources | `entry:GNB:fisheries` | fishing agreement with China; that these payments are "among the state's main resources" |
| resources | `entry:GNQ:oil` | "since the 1990s" as the starting date |
| resources | `entry:GRC:bauxite` | "the EU's largest bauxite producer" as an explicit rank |
| resources | `entry:JAM:bauxite` | "among the main exports since the 1950s" |
| resources | `entry:LKA:graphite` | "one of the world's few sources of high-purity vein graphite" |
| resources | `entry:MRT:iron-ore` | Zouérat named as the origin; "one of the world's longest freight trains" |
| resources | `entry:SGP:semiconductors` | around a tenth of the world's chips; a large share of chipmaking equipment |
| resources | `entry:SYC:fisheries` | 'among the busiest' as a ranking |
| resources | `entry:TGO:phosphate` | "among the country's main exports" (no export ranking in the sources read) |
| disputed | `ilemi-south` | that a separate strip on the South Sudanese-administered side exists and is drawn apart by Natural Earth; South Sudan administering any part (sources read say Kenya controls the entire area up to the 1950 line) |
| disputed | `dragonja` | that the Dragonja River itself is a disputed section and that Croatia controls it; dispute dating from 1991 (not stated in the lines read) |
| disputed | `samdu` | the Samdu Valleys themselves: no source read names this area, who administers it or that China claims it |
| disputed | `tirpani` | the Tirpani Valleys themselves: no source read names this area, who administers it or that China claims it |
| disputed | `isla-aves` | That it is rich in guano; That all the disputes "have been resolved" |
| disputed | `doumeira` | The 1935 Franco-Italian agreement ceding the islands; That the two countries came close to war in April 1996; That Eritrea controls the islands |
| disputed | `lawa` | That France administers the disputed headwaters area; That the Litani is the name near the source (source treats Litani and Marowini as rival tributaries) |
| resources | `entry:SLE:diamonds` | that Sierra Leone's diamonds specifically prompted the Kimberley Process (sources read name conflict diamonds in several countries, Sierra Leone among them) |
