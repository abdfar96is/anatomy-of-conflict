# Gap report

Generated 2026-12-08 by `npm run gap-report`. Do not edit by hand.

A record is *sourced* when it names at least one source, and *verified* when this edition has also checked it
against that source (`verified: true` with a `lastChecked` date). Everything else is shown in the atlas with the
"not yet verified" mark.

## Coverage

| Collection | Records | Sourced | Verified | Wikipedia only | Tertiary only |
|---|---:|---:|---:|---:|---:|
| conflicts | 40 | 40 | 32 | 0 | 0 |
| events | 113 | 113 | 42 | 0 | 0 |
| chokepoints | 11 | 11 | 11 | 0 | 0 |
| countries | 54 | 54 | 17 | 0 | 0 |
| relations | 320 | 320 | 316 | 0 | 1 |
| blocs | 24 | 24 | 17 | 0 | 0 |
| bilateral | 11 | 11 | 1 | 0 | 0 |
| resources | 220 | 220 | 150 | 0 | 5 |
| sites | 155 | 155 | 91 | 0 | 1 |
| groups | 41 | 41 | 0 | 0 | 9 |
| disputed | 102 | 102 | 18 | 0 | 5 |
| religion | 195 | 195 | 195 | 0 | 0 |
| nuclear | 42 | 42 | 41 | 0 | 19 |
| nuclear-sites | 35 | 35 | 9 | 0 | 2 |
| nuclear-zones | 5 | 5 | 0 | 0 | 0 |
| actors | 146 | 146 | 146 | 0 | 0 |
| actor-links | 324 | 324 | 324 | 0 | 1 |
| drivers | 751 | 751 | 751 | 0 | 0 |
| event-links | 79 | 79 | 79 | 0 | 0 |
| **All** | **2668** | **2668** | **2240** | **0** | **43** |

## Source links by class

| Class | Links |
|---|---:|
| primary | 89 |
| official | 673 |
| academic | 1575 |
| news | 2060 |
| tertiary | 955 |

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
| disputed | `israel` | Recognition count: the record says 169 of 192 recognise and 23 do not (Feb 2026). Mappr says 163 of 192 as of mid-2026 with 29 not recognising; Orbis says 164 of 192 as of November 2026, with 21 non-recognisers, 6 disputed and 1 pending. Only tertiary aggregators were found; no official count was read. |
| disputed | `gilgit-baltistan` | Population: BBC says 1.8 million; The News International says "approximately 1.07 million (according to the 2023 census)"; the record says about 1.7 million (2023 census). |
| disputed | `brazilian-island` | The record lists no controlling state; La guía de Geografía says both disputed territories are in practice under Brazilian control ("ambos se encuentran bajo dominio brasileño"). |
| disputed | `tiran-sanafir` | Al Jazeera dates the return to Egypt to "the landmark 1978 Camp David peace treaty" (the record says the 1979 peace treaty) and says the islands were "under the sovereignty of Egypt since 1950", while the record calls them Saudi islands under temporary Egyptian administration. |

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
| intel | `COD` | corrected: Added that, according to the Council on Foreign Relations, the AFC and M23 have been merged into the Front for the Refoundation of the Nation led by Joseph Kabila. |
| intel | `PRK` | corrected: Corrected the disputes entry: North Korea's constitution as revised in March 2026 bounds its territory by South Korea and drops unification, according to The Korea Times. |
| intel | `SAU` | kept: Saudi Arabia stays listed under BRICS, marked in the bloc record as invited and not formally joined (pending). |
| intel | `SSD` | corrected: The system description was updated: President Kiir dissolved the transitional unity government in September 2026 and appointed a caretaker administration. |
| intel | `SYR` | corrected: Reworded the description of Syria's parliament: it was chosen by indirect vote in October 2025, not by universal suffrage, according to Al Jazeera. |
| resources | `entry:ARE:gas` | corrected: Updated the UAE's gas reserves to about 297 Tcf for 2025 (US EIA) and changed 'mostly sour' to 'including large sour deposits'. |
| resources | `site:groningen` | kept: 'Closed in 2024' matches the permanent closure date the sources give (wells shut permanently on 1 October 2024); that extraction had already stopped on 1 October 2023 is a nuance the one-line note does not contradict. |
| resources | `site:kalahari-manganese` | corrected: Replaced “the world's largest reserves” with the US Geological Survey's figures: about 70 percent of identified resources and about a quarter of reserves. |
| resources | `site:sharara` | corrected: Added Euronews's capacity estimate for El Sharara (about 350,000 b/d) alongside the 300,000 figure, and clarified that the valve shut on 21 September 2026 was on the pipeline to Zawiya. |
| resources | `site:uyuni` | kept: Already corrected: the record now says 'among the world's largest identified lithium resources', which holds under both USGS editions (Bolivia tied first at 23 Mt in MCS 2025, second to Argentina in MCS 2026). |
| timeline | `afpak-open-war` | corrected: Corrected the order of mediation: the Qatari, Turkish and Saudi efforts came before the open war (late 2025) and only Chinese mediation followed it; added that the Afghan attack was a response to earlier Pakistani strikes. |
| timeline | `aleppo-sdf-deal` | corrected: Added the decree's date (16 January 2026) and aligned its wording with the source: Kurdish identity as part of Syria's national fabric, Kurdish as a national language, Nowruz a national holiday. |
| timeline | `arab-spring` | corrected: The start of the Arab Spring was moved from January 2011 to December 2010, the month of Mohamed Bouazizi's self-immolation in Tunisia. |
| timeline | `armenian-genocide` | corrected: Replaced the period “1915–1917” with the sources' own datings: 1915–1916 (US Holocaust Memorial Museum) and 1915–1918 (Armenian National Institute). |
| timeline | `assad-fall` | corrected: Replaced 'fifty-three years' of Assad family rule with 'more than five decades', since Hafez al-Assad seized power in 1970. |
| timeline | `bamako-blockade` | kept: The record's September 2025 start of the fuel blockade is supported by Al Jazeera (6 November 2025: 'JNIM began blocking oil tankers carrying fuel to Bamako in September'); CFR's 'early 2026' is a looser one-line tracker summary, and the record already says the April 2026 road blockade was 'declared', which matches AFP's caveat. |
| timeline | `biafra` | corrected: Changed the Biafran war death toll from “hundreds of thousands” to more than one million, attributed to Al Jazeera, with the range of estimates. |
| timeline | `cuban-missile` | kept: 16 October 1962 is the day President Kennedy was informed of the missiles (CFR, read: his national security advisor's visit 'at 8:45 a.m. on October 16, 1962', as also in the State Department's FRUS summary), so the record's date is right and the milestone page's 'the next day' is loose. |
| timeline | `darfur-2003` | corrected: Wording corrected: the International Criminal Court did not describe the campaign as genocide; it issued an arrest warrant for Omar al-Bashir that includes three counts of genocide. |
| timeline | `el-fasher` | kept: The text already says eighteen months; on the date, Al Jazeera (https://www.aljazeera.com/news/2025/10/26/battle-for-sudans-el-fasher-intensifies-as-rsf-claims-seizing-army-hq, read) reports the RSF announcing on Sunday 26 October 2025 that it had seized the army's 6th Division base, while CFR dates the capture 27 October, so the one-day difference reflects claim versus confirmation and is immaterial. |
| timeline | `ethiopia-2026` | corrected: Corrected the date of the 'defensive war' announcement to 23 September 2026 and described Eritrea's role as a reported troop crossing rather than a confirmed intervention. |
| timeline | `gaza-ceasefire-year` | kept: The entry is dated to the first anniversary of the ceasefire (10 October 2026), not to the NGO statement, which Amnesty dates 9 October 2026 'one year after the Gaza ceasefire agreement was reached'; a one-day difference from the statement is immaterial and the 53% to at-least-60% figure is attributed to the commission as in the sources. |
| timeline | `gulf-war-1991` | kept: The State Department's 16 January 1991 is the US-time date of the first strikes, which fell on 17 January local time in the Gulf; the one-day difference is a time-zone convention, not an error (though no page read states 17 January explicitly). |
| timeline | `halabja` | corrected in part: Corrected the Halabja toll to an estimated 5,000 and specified who recognised Anfal as genocide: Iraq and the British, Swedish, Norwegian and South Korean parliaments. |
| timeline | `holocaust` | corrected: Clarified that the systematic extermination began in 1941 after persecution from 1933, and weakened the claim that the Holocaust was 'the decisive impetus' for the 1948 Convention to what the sources state. |
| timeline | `houthi-sanaa` | kept: Al Jazeera, the record's source, dates the takeover of Sanaa to 21 September 2014, matching the record; the BBC timeline's 'August' refers loosely to the advance into the capital. |
| timeline | `india-partition` | corrected: Replaced 'hundreds of thousands were killed' with the range of estimates: about half a million (Government of India) to nearly two million (Al Jazeera). |
| timeline | `iran-iraq-war` | corrected: 'Hundreds of thousands' was replaced with an attributed range: about 500,000 dead per Al Jazeera and more than a million per the Council on Foreign Relations. |
| timeline | `islamabad-memorandum` | corrected: Removed the unsupported “collapsed on 8 July 2026” and replaced it with what the sources report: mutual accusations of violations and Iran's 13 July 2026 declaration that the memorandum was in “full crisis mode”. |
| timeline | `israel-1948` | corrected: Added the other estimate of Palestinians displaced in 1948 (at least 750,000) alongside the 700,000 figure. |
| timeline | `korean-war` | corrected: The claim that the war 'has never been legally concluded' was weakened to say the armistice stopped the hostilities but was not a permanent peace treaty. |
| timeline | `lausanne` | corrected: Clarified that the population exchange was set by a separate convention signed at Lausanne on 30 January 1923, not by the peace treaty itself, and attributed the numbers to TRT World. |
| timeline | `lebanon-war-2026` | corrected: Clarified that 16 March 2026 is the date Israel announced it had begun limited ground operations in Lebanon, not necessarily their first day. |
| timeline | `pokrovsk` | corrected: The fall of Pokrovsk by late January 2026 is now attributed to the Institute for the Study of War's assessment, the start of the drive was corrected to February 2024, and 'close to nil' was replaced by a sharp slowdown in gains in early 2026. |
| timeline | `rohingya-2017` | kept: CFR, a source of the record, says the 2017 campaign forced seven hundred thousand Rohingya to flee, matching the record; the BBC figures are counts at other dates or of the total refugee population. |
| timeline | `russian-revolution` | kept: The record already says the Bolshevik revolution overthrew the Provisional Government that had replaced tsarist rule, which matches the BBC timeline; the remaining difference (6 versus 7 November for the seizure of power) is immaterial. |
| timeline | `saudi-foundation` | kept: The record dates the event to 23 September 1932, the date of unification and proclamation that the Saudi National Day source gives; the US Office of the Historian's 18 September is the date of the decree ordering the renaming, so the two dates describe different steps and do not conflict. |
| timeline | `soviet-collapse` | kept: Al Jazeera, a source of the record, dates the dissolution to 26 December 1991 (the formal dissolution), while the State Department and RFE/RL use 25 December (Gorbachev's resignation and the lowering of the flag); both conventions are sourced and the one-day difference is immaterial. |
| timeline | `srebrenica` | corrected: The Srebrenica toll is now attributed: more than 7,000 according to the ICTY, over 8,000 according to the BBC. |
| timeline | `tigray-war` | kept: Already corrected: the record's date is now 2020-11-04, matching BBC and CFR, and the death toll is already worded as an estimate ('estimated at around six hundred thousand'), which is how Al Jazeera reports the AU mediator's figure. |
| timeline | `twelve-day-war` | kept: CFR says Trump announced the ceasefire late on 23 June 2025 (US time); it took effect on 24 June, which is consistent with CFR's 'twelve-day conflict' counted from 13 June, so the difference is announcement versus effect. |
| timeline | `venezuela-intervention` | corrected: Replaced 'the start of a US-sponsored transition' with what the source states: an interim government under Maduro's vice-president Delcy Rodríguez, recognised by Washington. |
| disputed | `jammu-kashmir` | corrected: The number of wars is now attributed (two per the BBC, three per Newsweek), and the share of the population on the Indian side was changed from 'about 70%' to more than half. |
| disputed | `ilemi` | corrected: Removed the statement that Ethiopia makes no claim to the Ilemi Triangle, noting that Sovereign Limits counts it as a party, and corrected the description of the 1914 line as a vague Uganda–Sudan boundary. |
| disputed | `arunachal` | corrected: The extent of China's claim was corrected from 'nearly four-fifths' of the state to nearly all of it. |
| disputed | `transnistria` | corrected: The 'about 18%' full-year contraction was replaced with the official figure: GDP down 23.2% in the first half of 2025. |
| disputed | `baikonur` | corrected: Corrected the 2023 event: Kazakh authorities seized the assets of Roscosmos's operator at Baikonur over debts in the Baiterek dispute; they did not take control of the launch complex. |
| disputed | `belize` | corrected: Corrected: the ICJ hearings of November 2025 concerned Guatemala's request to intervene in the Belize v. Honduras (Sapodilla Cayes) case, not the Guatemala/Belize case, whose oral hearings were expected in 2026. |
| disputed | `bhutan-northwest` | corrected: The disputed area was corrected from about 1,504 km² to about 764 km² (295 square miles), per the Jamestown Foundation. |
| disputed | `bhutan-chumbi` | corrected: Corrected the disputed area from 1,504 km² to about 764 km² (295 square miles), the Jamestown Foundation's figure, noting the later claim to Sakteng. |
| disputed | `sabah` | corrected: Corrected the Sulu heirs' arbitration award to US$14.9 billion. |
| disputed | `mayotte` | corrected: Softened “destroyed most of its homes” to what the source states: nearly 60% of housing damaged or destroyed. |
| disputed | `kurils` | corrected: Clarified that Russia's 2023 coastal missile deployment was on Paramushir in the northern Kurils, outside the disputed islands. |
| disputed | `south-sandwich` | corrected: The Argentine station on Thule is now described as what the British government called an illegal meteorological station rather than a naval station, with its personnel removed in June 1982. |
| disputed | `paracels` | corrected: Corrected the start of Chinese works at Antelope Reef: dredging began in October 2025 and preliminary construction in early 2026, according to the Asia Maritime Transparency Initiative. |
| disputed | `isla-aves` | corrected: Softened 'these have been resolved': France, the Netherlands and the US confirmed Venezuela's title by treaty, but Dominica and other eastern Caribbean states have disputed it. |
| disputed | `senkaku` | corrected: The return of the islands is now worded as under the Okinawa Reversion Agreement signed in 1971, instead of 'in 1972'. |
| disputed | `abu-musa` | corrected: Corrected the date of the Canada–UAE joint statement to 28 October 2026 and its wording: a call for an end to the occupation of the three islands, not an explicit recognition. |
| disputed | `tunbs` | corrected: Corrected the date of the Canada–UAE joint statement to 28 October 2026 and its wording: a call to end the occupation of 'the three islands of the UAE', not an explicit recognition. |
| disputed | `serranilla` | kept: The same Atlas Caraïbe page supports the record's claimants in other passages ('Serranilla Sandbank, claimed equally by Colombia, Honduras and the USA', and concurrent claims 'by Honduras and Jamaica'); its mention of Jamaica and Nicaragua as further claimants is an addition rather than a contradiction, and Nicaragua's claim was decided by the 2012 ICJ judgment the record already cites. |
| disputed | `hans-island` | corrected: Corrected the date of the Hans Island agreement to 14 June 2022 and clarified that the split is only roughly in half (about 60% to Denmark, per the US Library of Congress). |
| disputed | `dokdo` | corrected: Attributed the count of 89 rocks at Dokdo to South Korea's official figure, noting the BBC's 'about 30'. |
| disputed | `perejil` | corrected: The distance was corrected to about 5 km from Ceuta, and 'Spain administers it as one of its places of sovereignty' was replaced with 'Spain claims sovereignty over it'. |
| disputed | `vukovar-island` | corrected: Corrected the state controlling Vukovar Island from Croatia to Serbia, which the source says has held it since the early 1990s while Croatia claims it. |
| disputed | `sarengrad-island` | corrected: Corrected the controlling state of Šarengrad Island to Serbia, which has held it since the early 1990s while Croatia claims it. |
| disputed | `lawa` | corrected: The dispute was re-described: France and Suriname agreed an updated Maroni-Lawa delimitation in 2021, and the remaining disagreement is over which tributary the border follows (Litani or Marowini). |
| nuclear-sites | `site:fordow` | corrected in part: Corrected the distance from Qom to about 20 km, and replaced the unsupported Israeli attacks of 13 and 16 June 2025 with what the sources report: not targeted in the initial strikes, struck by the United States on 21 June. |
| nuclear-sites | `site:arak` | corrected: Corrected the date the Arak reactor was disabled to January 2016. |
| nuclear-sites | `site:barc` | kept: The record follows BARC's own page ('Dr Bhabha established the Atomic Energy Establishment, Trombay (AEET) in January 1954'), the primary source; the World Nuclear Association's 1957 is a secondary account of the same establishment and does not outweigh it. |
| nuclear-sites | `site:bikini` | corrected: Corrected the number of tests at Bikini: 23 detonations in total between 1946 and 1958, i.e. 22 after the first. |
| nuclear-sites | `site:enewetak` | corrected: Corrected the number of US nuclear tests at Enewetak to 44, per the Institute for Energy and Environmental Research's count. |
| nuclear-sites | `site:semipalatinsk` | corrected: The number of nuclear tests is now attributed: 456 per the Carnegie Endowment and at least 468 per RFE/RL. |
| nuclear-sites | `site:la-hague` | corrected: Corrected La Hague's share of world reprocessing capacity from “nearly half” to most of it (1,700 of about 2,000 tonnes a year), on World Nuclear Association figures. |
| nuclear-sites | `site:al-kibar` | corrected: Corrected the quantity of nuclear material in Syria from 27 tonnes to around 73 tonnes of natural uranium metal, as verified by the IAEA. |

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
| intel | `AFG` | languages: Uzbek, Turkmen (BBC profile lists only Pashto and Dari) |
| intel | `ARM` | "sections of Syunik Armenia says have been occupied since 2021" - Syunik and the 2021 date are not in the sources read; border delimitation process as such (sources describe border clashes and a 2025 peace framework) |
| intel | `AZE` | dispute "the Gulf islands with Iran" - no source read mentions any Azerbaijan-Iran island dispute (the three Gulf islands disputed with Iran are claimed by the UAE); bloc "turkic" (Organization of Turkic States membership): official site refused (403); no readable member list; border delimitation with Armenia as such |
| intel | `CHN` | Cantonese as a language (not in the sources read); Arunachal Pradesh as a Chinese claim (source read mentions only a border clash there); "with no presence on the ground" for Uyghur/Tibetan currents |
| intel | `COD` | system label "unitary semi-presidential republic with decentralised provinces"; separatist "currents in Katanga" (BBC only records the 1960-63 Katanga secession); border disagreements with Rwanda and Uganda over Lake Edward and scattered areas |
| intel | `DZA` | Arab League membership (no member list could be read) |
| intel | `EGY` | dispute: the Hala'ib Triangle with Sudan - no source read mentions it |
| intel | `ESH` | "Non-Self-Governing Territory in UN terms" - not stated in the source read (www.un.org not fetchable); language named specifically as Hassaniya Arabic (BBC says "Arabic, Berber, plus Spanish, French") |
| intel | `ESP` | Basque and Galician as languages (not named in the sources read); wording "ETA dissolved itself in 2018": BBC timeline says Eta announced in 2018 it was "ceasing all political activities" (consistent, different wording) |
| intel | `ETH` | dispute: Western Tigray (internal) - not found in the sources read; "a sea-outlet demand that Eritrea rejects" - Eritrea's rejection not stated in the sources read (BBC only records the 2024 Somaliland port memorandum) |
| intel | `GBR` | the Irish-unity current in Northern Ireland and Northern Ireland devolution are only indirectly covered (Good Friday Agreement mentioned) |
| intel | `GUY` | system label "parliamentary republic" (BBC shows an executive president; label not stated); languages: "Indian and indigenous languages" (BBC says "plus others") |
| intel | `HTI` | whether the general election scheduled for December 2026 has since been held or postponed was not verified; the exact year "2016" for the last election rests on CFR's account that Moïse was elected in November 2016 |
| intel | `IND` | separatists: groups in Manipur and Nagaland and the Sikh Khalistan movement - no source read; Kashmir separatist groups only indirectly (militancy in Kashmir) |
| intel | `IRN` | Azerbaijani, Kurdish, Arabic and Balochi named specifically as languages (source names the ethnic groups and says other languages are spoken); current activity of the separatist groups (the CFR source dates from 2006) |
| intel | `IRQ` | Sinjar named as one of the Article 140 disputed territories (sources name Kirkuk and "other disputed territories"/parts of Nineveh, not Sinjar by name) |
| intel | `ISR` | an explicit statement that Israel has "no single written constitution" (only the Basic Law text itself was read) |
| intel | `LKA` | system label "unitary semi-presidential republic" not stated in the source read; "current demands are political and concern devolution" - no source read (search budget exhausted before this could be sourced) |
| intel | `MAR` | that Morocco actively disputes Ceuta and Melilla with Spain (BBC only says Spain kept the enclaves); Arab League membership is only implied by the CFR page (no member list read) |
| intel | `MMR` | separatists: Arakan Army and Three Brotherhood Alliance are not named in the sources read (BBC only mentions struggles for ethnic and sub-national autonomy); exact characterisation "military rule under civilian cover" (sources describe a junta-engineered vote won by the military proxy party) |
| intel | `NGA` | figure: 36 states; language: Fula; "a demand of limited scope" (characterisation of the Biafra movement) |
| intel | `PAK` | dispute over the Durand Line with Afghanistan - no source read; political Sindhi separatist currents; "substantial institutional weight for the military" (not stated in the sources read) |
| intel | `PRK` | "single-party state" wording is not stated in the sources read; "constitutionally claims the whole peninsula" (contradicted for the current constitution) |
| intel | `QAT` | that the Shura Council is still "partly elected" today: only the 2003 constitution text was read; later constitutional changes (if any) could not be checked |
| intel | `RUS` | Tatar as a language and separatist currents in Tatarstan - no source read; the label "presidential" republic (not stated in the sources read) |
| intel | `SAU` | bloc "brics" as a settled membership (source read says Saudi Arabia was invited but has delayed officially joining); the exact label "absolute monarchy" (source describes a dynasty with a monopoly of political power and no democratic institutions) |
| intel | `SDN` | languages: Nubian and Darfuri languages; separatist "currents in the east"; Arab League membership is only implied by the CFR page (no member list read) |
| intel | `SOM` | "clan-based" character of the indirect electoral system; dispute named as Sool and Sanaag (BBC only says "territorial disputes with neighbouring Puntland"); Arab League membership (no member list could be read); whether Somaliland is still unrecognised by every state as of late 2026 was not checked against a source newer than January 2024 |
| intel | `SRB` | separatists: the Albanian-majority Preševo Valley - no source read mentions it; the label "parliamentary republic" (not stated in the sources read) |
| intel | `SSD` | language: Juba Arabic; "disagreements over sections of the border line" beyond Abyei |
| intel | `SYR` | Druze "demands for local administration in Suwayda" in those terms (source read reports Suwayda outside government control and a Druze armed group accused of separatist ambitions); Kurdish as a language (BBC profile lists Arabic only); "elected" parliament: the source says the October 2025 vote was indirect, with part of the seats left empty |
| intel | `TUR` | bloc "turkic" (Organization of Turkic States membership): official site refused (403); no readable source; Aegean dispute specifically over continental shelf and airspace (source only mentions a disputed Aegean islet) |
| intel | `TWN` | Taiping (Itu Aba) as Taiwan-administered - not in the sources read; the label "semi-presidential" |
| intel | `UKR` | the label "semi-presidential"; Russian as a language (BBC profile lists Ukrainian only) |
| intel | `USA` | language: Spanish (BBC lists only English) |
| intel | `VEN` | "no announced presidential election date" is confirmed only up to July 2026 by the sources read; status as of December 2026 not verified; language: indigenous languages (BBC says "plus regional languages") |
| intel | `YEM` | "disputes" in the sense of an inter-state territorial dispute over Perim/Hanish: the source read shows the islands contested militarily inside Yemen's war, not an international sovereignty dispute |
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
| resources | `site:afungi` | The Afungi peninsula / Palma site name and the 2021 halt (force majeure) of the project are not stated in the source read, which dates from July 2020 |
| resources | `site:ambatovy` | "Among the largest lateritic nickel and cobalt mines" - size ranking not stated in the source read |
| resources | `site:antwerp` | "The largest rough diamond trading centre" (rank not stated in the pages read) |
| resources | `site:arab-potash` | solar evaporation as the extraction method; "south of the Dead Sea" location wording |
| resources | `site:attarat` | 16.7% share of the electricity mix in 2025 (latest official figure read: 15% for 2024); "the only operating oil shale plant" (not stated in sources read) |
| resources | `site:bogala` | "One of the few sources of high-purity vein graphite" - purity/rarity statement not found in a source that could be read |
| resources | `site:bulqize` | "Albania's largest" (Bulqiza is the only named chromium mine in the USGS facilities table, but no rank is stated) |
| resources | `site:cantarell` | explicit statement that it was Mexico's largest field |
| resources | `site:chiatura` | "Among the world's oldest manganese mines" as a ranking (source gives only the 1879 start) |
| resources | `site:east-kalimantan-coal` | "Source of most Indonesian coal exports" - sources read give the reserve share and list mines, not an export share |
| resources | `site:eje-cafetero` | "The heart of Colombian coffee growing" — no fetched source states this; a USDA GAIN report surfaced in search (could not be fetched, 403) reportedly says production has shifted to Huila, Antioquia and Tolima |
| resources | `site:eshidiya` | "south-east of Ma'an" (source gives only Ma'an Province); export of output through Aqaba |
| resources | `site:fort-mcmurray` | that the Athabasca deposit alone (rather than the oil sands as a whole) holds most Canadian reserves |
| resources | `site:fresnillo` | "among the world's largest silver mines" (source ranks it only within Mexico, behind Peñasquito and San Julián in 2022) |
| resources | `site:geita` | "Tanzania's largest gold mine" - ranking not stated in the sources read |
| resources | `site:jordan-uranium` | that the 42,000 t figure is to JORC standards (not stated on the page read); "reserve" classification — source describes resources/ore, not a reserve |
| resources | `site:katanga` | "geographically separate from the Kivu conflict" (no source read says this explicitly) |
| resources | `site:khouribga` | "the world's largest operating phosphate complex" |
| resources | `site:kirkuk` | that the dispute is specifically "between Baghdad and Erbil" (Article 140 text speaks only of "Kirkuk and other disputed territories") |
| resources | `site:kokkola` | "Among the largest cobalt refineries outside China" (source says Europe's leading) |
| resources | `site:kvanefjeld` | "One of the world's largest rare earth deposits" as a ranking of Kvanefjeld itself (the only source found stating a rank, CSIS, could not be fetched) |
| resources | `site:las-bambas` | repeated road-blockade protests (not mentioned on the page read) |
| resources | `site:marcellus` | "North America's largest" (source states largest in the United States) |
| resources | `site:mes-aynak` | "Huge" (no size figure in the text read) |
| resources | `site:mirny` | Mirny itself as Alrosa's mining centre (alrosa.ru refused the fetch; USGS text read does not name Mirny) |
| resources | `site:moanda` | "World's second-largest manganese mine" - the source read ranks Gabon (the country) second among manganese producers, not the mine |
| resources | `site:morowali` | "World's largest nickel processing complex" - no source read states this ranking |
| resources | `site:mountain-pass` | a current (2025-26) statement that it is still the only operating US rare earth mine |
| resources | `site:niger-delta` | The source read does not itself name the Niger Delta as the producing region or the place of the theft/sabotage (the name appears only in its reference list) |
| resources | `site:norilsk` | That Norilsk itself (rather than Russia / Nornickel as a whole) is the world's largest palladium source — Nornickel pages stating this returned too little text to cite |
| resources | `site:olkaria` | "Africa's largest geothermal complex" - ranking not stated in the sources read |
| resources | `site:orinoco` | the superlative "world's largest concentration of heavy oil" is not stated verbatim in the sources read (USGS: "one of the world's largest" recoverable oil accumulations) |
| resources | `site:parnassos-bauxite` | "The EU's main bauxite source"; The name "Parnassos" (source lists the mines by town: Amfissa, Distomon) |
| resources | `site:permian` | the exact wording "largest US oil basin" (sources give its share, nearly 40% / 47% of US oil output, not a rank) |
| resources | `site:pilbara` | Sources read rank Western Australia (not the Pilbara by name) as the world's largest iron ore supplier |
| resources | `site:pirdop` | "Among Europe's largest copper smelters" |
| resources | `site:png-lng` | "The country's largest energy project" - ranking not stated in the sources read (project cost of about $19bn is stated) |
| resources | `site:port-sudan` | "the only export outlet" (not stated in those words on the page read) |
| resources | `site:pueblo-viejo` | "Among the world's largest gold mines" in those words (sources give second-largest high-sulphidation gold deposit and 25.3 Moz reserves) |
| resources | `site:reko-diq` | that the project is "contested over revenue distribution" in the political sense (source documents the ICSID arbitration and a proposed profit-share split) |
| resources | `site:rhenish-lignite` | "Europe's largest lignite mining area" |
| resources | `site:richards-bay` | "Among the world's largest coal export terminals" - global ranking not stated in the source read |
| resources | `site:rubaya` | "One of the largest coltan mines" - size ranking not stated in the source read |
| resources | `site:samotlor` | "The largest of the West Siberian fields" and "that produce most Russian oil" (Rosneft page stating Samotlor is Russia's largest could not be fetched) |
| resources | `site:sangomar` | "Senegal's first oil field" not stated in sources read; Actual start of production in 2024 - source read (written before start-up) only says production was expected in mid-2024 |
| resources | `site:santos-presalt` | a share stated for the Santos Basin specifically (the 70% figure is for all pre-salt fields, Santos and Campos) |
| resources | `site:saskatchewan-potash` | that Canadian output comes from the Saskatchewan basin specifically (MCS only refers to deposits in Manitoba and Saskatchewan) |
| resources | `site:simandou` | "THE largest high-grade iron ore deposit" - sources read say "one of the largest" |
| resources | `site:sirte-basin` | a share for the Sirte basin alone ("large majority" of reserves and "most" capacity) — EIA gives 95% for Sirte and Murzuq together |
| resources | `site:sui` | revenue-sharing demand being 'among the region's oldest' |
| resources | `site:sul-de-minas` | 'world's largest coffee-growing region' (the source ranks it within Brazil only) |
| resources | `site:taupo` | "Source of most New Zealand geothermal power" - no readable source gave the zone's share of national geothermal generation |
| resources | `site:tilenga` | No single source read names Tilenga as the field feeding EACOP (EACOP page says "Lake Albert oilfields"; TotalEnergies Uganda page names the Tilenga project separately) |
| resources | `site:troll` | The exact wording "largest gas field in the North Sea" (sources give ~40% of Norwegian shelf gas reserves) |
| resources | `site:uyuni` | that the resource figure is for the Uyuni salt flat specifically (USGS gives a national total); "world's largest" as of the latest USGS edition |
| resources | `site:vaca-muerta` | the ranking "one of the world's largest" shale formations |
| resources | `site:veldhoven` | "Monopoly maker of advanced lithography machines" — no fetched page states that ASML is the sole maker (ASML annual report PDF could not be read) |
| resources | `site:xayaburi` | Source read says first of the mainstream dams planned in Laos; it does not state in so many words that it is the first dam on the whole lower Mekong mainstream |
| resources | `site:zouerat` | The town name Zouerat is not given in the source read (it places the mines in the Tiris Zemmour region) |
| timeline | `afpak-open-war` | That Qatari, Turkish and Saudi mediations 'followed' the February 2026 open war (see discrepancy) |
| timeline | `africa-year` | that colonial borders were not drawn according to ethnic distribution; that this laid the foundation for numerous later conflicts |
| timeline | `algeria-war` | that it "became a reference model for wars of liberation in Africa and Asia" |
| timeline | `arab-spring` | The unseating of Egypt's ruler (no page read states it explicitly); Libya's ruler being unseated by the protest wave (BBC timeline read records Gaddafi "ruled until he was killed in 2011" only in a caption) |
| timeline | `armenia-azerbaijan-deal` | The exact date 8 August 2025 (source read says only 'August 2025'); That Armenia published the full text by mutual agreement on 11 August 2025 |
| timeline | `armenian-genocide` | "founding event of the global Armenian diaspora"; "continuing historical point of contention" (not stated explicitly in pages read); end year 1917 |
| timeline | `assad-fall` | The figure 'fifty-three years' of Assad family rule is not stated by any source read (BBC: Hafez al-Assad 'seized power in 1970', which gives 54 years to December 2024; 53 years if counted from his 1971 presidency); Severing of Iran's land corridor toward Lebanon (CFR mentions only the weakening of Iran's 'strategic depth' in Syria) |
| timeline | `bab-al-mandab-2026` | The exact date 5 October 2026 for the reported recapture of Mokha: the TRT page read says only 'Monday' and carries no visible date (5 October 2026 is a Monday, and a search result summarised a Saudi Gazette report with that date, but that page returned 403 and was not read) |
| timeline | `balfour` | characterisation as "one of the historical foundations of the region's conflict" (interpretive; not stated in pages read) |
| timeline | `bamako-blockade` | Fuel blockade 'begun in September 2025' (see discrepancy); Characterisation as 'a shift from military assault to economic strangulation' (interpretive; the blockade declaration followed coordinated military attacks on 25 April 2026) |
| timeline | `bangladesh-1971` | exact date 26 March 1971 (sources read give "March 1971"; one says the military operation began the day after 24 March 1971); "refuting the idea that religion alone makes a state" (interpretive) |
| timeline | `biafra` | exact start date 6 July 1967 (sources read give 1967 and the 30 May 1967 declaration only) |
| timeline | `crimea-2014` | The exact day 18 March 2014 (pages read give "March 2014") |
| timeline | `cuban-missile` | exact start date 16 October 1962 (page read gives U-2 photographs on 14 October, presented to the White House "the next day") |
| timeline | `dayton` | That the structure "still generates political deadlock today" (BBC says only that peace has not brought the entities closer and that Bosnian Serb leaders raise secession) |
| timeline | `doha-framework` | the movement's delegation describing it as having no binding clauses; fighting continuing afterwards |
| timeline | `el-fasher` | Siege length of 'around thirty months' (all three sources say 18 months); Fall on 26 October 2025 exactly (CFR: 27 October; UN News: 'late October'; AP: killings 25–27 October) |
| timeline | `essequibo-referendum` | The Brazilian troop deployment on the northern border (no source read mentions it) |
| timeline | `ethiopia-2026` | The specific start date 24 September 2026 (sources read give 23 September for the 'defensive war' statement and 20 September for the alliance) |
| timeline | `gaza-ceasefire-2025` | The wording 'first phase' of the plan (not used in the sources read); Explicit statement that remains were 'returned later' (CFR text says Hamas 'has yet to return the bodies of several slain hostages') |
| timeline | `georgia-2008` | That this was "the first forcible border change in Europe since 1999" |
| timeline | `good-friday` | That it is regarded as a reference model for resolving identity conflicts |
| timeline | `halabja` | Lower bound of 3,200 deaths (sources read give "an estimated 5,000" / "as many as five thousand"); Classification as genocide "in several jurisdictions" beyond Iraq (no page read lists the other jurisdictions) |
| timeline | `holocaust` | that the Holocaust was "the decisive impetus" for the 1948 Convention (page read credits "the tireless efforts of Raphael Lemkin") |
| timeline | `houthi-sanaa` | "Long attrition" characterisation is paraphrase (CFR speaks of stalemate / intractable civil war) |
| timeline | `india-partition` | death toll of "hundreds of thousands" (source read gives a higher figure) |
| timeline | `iran-revolution` | "entirely reshaped regional security" (interpretive) |
| timeline | `iran-war-2026` | Extension of this confrontation into Yemen specifically (not stated in the sources read for the 2026 war); 'Other officials' killed is supported only generically ('top leadership') |
| timeline | `iraq-2003` | That the invasion produced "a fragile federal state" (not stated in those words in pages read); That it shifted the regional balance of power in Iran's favour (Al Jazeera says only that Iran-based exiles came to dominate post-war politics and that Iraq is under Iranian and American influence) |
| timeline | `islamabad-memorandum` | Co-mediation by Qatar and Oman (sources read name only Pakistan as mediator); Collapse on 8 July 2026 exactly (see discrepancy) |
| timeline | `karabakh-2020` | Exact start date 27 September 2020 (CFR: "late September 2020"); The duration of forty-four days (sources read say "six weeks") |
| timeline | `korean-war` | characterisation as "a proxy war between the blocs" |
| timeline | `kurdistan-referendum` | Rejection by the neighbouring states (not stated in the pages read); The date 25 September is only implied ("Monday's" referendum in an article dated 27 September 2017) |
| timeline | `lausanne` | treaty date 24 July 1923; that the treaty drew modern Türkiye's borders; "more than a million people" as the number moved by the exchange |
| timeline | `lebanon-2006` | Start date 12 July 2006 (page read gives "2006 July-August"); That the war ended with Resolution 1701; That Resolution 1701 provided for Hezbollah's withdrawal north of the Litani; That the resolution was never implemented |
| timeline | `m23-goma` | The exact day 27 January 2025 (sources read say only 'January 2025'); 'The widest territorial advance in the region in two decades' |
| timeline | `mali-2012` | The exact start day 17 January 2012 (BBC timeline gives "2012 January") |
| timeline | `myanmar-coup` | The exact day 1 February 2021 (pages read give "February 2021" / "early February 2021"); The description by analysts as "the world's most fragmented conflict" |
| timeline | `ottoman-balkan-wars` | "reciprocal" character of the displacement (sources read describe mainly Muslim displacement); displacement is supported only by a tertiary source |
| timeline | `pokrovsk` | That Russia's territorial gains for (all of) 2026 'remained close to nil' — sources read cover only January–April 2026 and show sharply slower gains and one month of net loss, not a full-year near-zero figure; Offensive 'begun in July 2024' (see discrepancy) |
| timeline | `russian-revolution` | exact day 7 November 1917 (sources read give "November 1917" and 6 November for the start of the seizure); "first socialist state"; reincorporation of the Caucasus and Central Asian republics specifically |
| timeline | `rwandan-genocide` | The exact start date 7 April 1994 (BBC gives the plane shoot-down on the night of 6 April 1994 and says the killing followed) |
| timeline | `saudi-foundation` | that the 1938 oil discovery "transformed the region's position in the world economy" (interpretive) |
| timeline | `saudi-iran-2023` | That this was China's 'first major mediation in Middle Eastern security' (no source read states this) |
| timeline | `sdf-dissolution` | That integration of the self-administration's civil institutions into the Syrian state was 'completed' in August 2026 (a search-result summary of a Times of Israel report said Abdi announced this the week before 25 August, but that page returned 403 and was not read); The characterisation as 'a fundamental shift in the regional Kurdish file' (interpretive) |
| timeline | `sept-11` | The causal link from the attacks to the Iraq intervention; The "wide subsequent regional realignment"; That the attacks "reshaped global security policy" (only the US measures are described in the page read) |
| timeline | `six-day-war` | "pre-war lines became the international reference" is supported only indirectly, through the Resolution 242 withdrawal formula |
| timeline | `somalia-collapse` | The month (January 1991): pages read give only the year 1991 |
| timeline | `south-sudan-cpa` | The exact signing day 9 January 2005 (pages read give "January 2005" / "2005") |
| timeline | `south-sudan-independence` | "The world's newest state" (not stated in the pages read) |
| timeline | `soviet-afghanistan` | exact day 24 December 1979 (readable sources give "end of December 1979" / "1979 December") |
| timeline | `soviet-collapse` | That the republic borders were never drawn to be international boundaries; That these borders are the source of most subsequent post-Soviet conflicts |
| timeline | `sri-lanka-end` | The exact day 18 May 2009 (pages read give "May 2009") |
| timeline | `sudan-war` | The ranking 'one of the world's largest displacement crises' (CFR calls it 'the world’s worst humanitarian disaster' and refers to a 'displacement crisis'; BBC gives ~5 million displaced by Sept 2023; no source read ranks the displacement globally); 'Chain of command' as a specific cause (CFR mentions disagreement over RSF integration and the RSF–SAF relationship) |
| timeline | `suez-crisis` | the withdrawal itself (page read states the pressured ceasefire of 6 November, not the withdrawal) |
| timeline | `tigray-war` | Start date of 3 November 2020 (sources read give 4 November) |
| timeline | `twelve-day-war` | The exact ceasefire date of 24 June 2025 (see discrepancy); That the ceasefire 'held' continuously until 28 February 2026 is implied, not stated, by the sources read |
| timeline | `ukraine-invasion` | 'Rearranged global energy markets' as stated: the only source read on this (EIA Russia country analysis, https://www.eia.gov/international/analysis/country/RUS) says sanctions after the invasion 'expedited a shift in Russia’s energy trade away from western markets' toward Asia — supports a reorientation of Russian energy trade, not the broader wording; 'Reshaped the continent's security' (interpretive; supported only indirectly via NATO enlargement) |
| timeline | `venezuela-intervention` | 'The start of a US-sponsored transition' — see discrepancy |
| timeline | `wwi` | exact start date 28 July 1914 (pages read give 28 June 1914 assassination and "Fighting began in August 1914", not 28 July); redrawing of the Middle East specifically |
| timeline | `wwii` | division of Europe as an outcome (not stated in pages read for this record); division of the Korean peninsula is supported only via the korea-division sources |
| timeline | `yugoslavia-collapse` | The count of seven successor states (no page read states the number) |
| disputed | `jammu-kashmir` | "about 70% of its people" live in the Indian-controlled part (Newsweek gives about 7 of 13 million; BBC gives about 10 million of roughly 16 million); most of Ladakh as Indian-controlled (not stated explicitly) |
| disputed | `aksai-chin` | administered partly as part of Tibet (sources read mention Xinjiang only); India claims it specifically as part of Leh district |
| disputed | `israel` | "169 of the other 192 UN member states recognise Israel, and 23 have never recognised it or have withdrawn recognition" as of February 2026 - no source read gives 169/23; Natural Earth marking Israel as disputed |
| disputed | `gaza` | that the transitional administration was "still pending in 2026" (CFR says a technocratic Palestinian governing committee was established); "partial famine" in those words (CFR says "famine-like conditions") |
| disputed | `west-bank` | "over 1,800 settler attacks on Palestinians in 2025, the highest annual total on record" - no source read gives a full-year 2025 total; the wording of the ICJ finding (the ICJ case page read lists the opinion but not its conclusion that the occupation is unlawful); "the larger of the two Palestinian territories" |
| disputed | `ilemi` | "Ethiopia makes no claim"; that the 1914 instrument was a treaty drawing the border as a straight line (Sovereign Limits calls it an initial, vague boundary defined between Uganda and Sudan in 1914) |
| disputed | `ilemi-south` | that a separate strip on the South Sudanese-administered side exists and is drawn apart by Natural Earth; South Sudan administering any part (sources read say Kenya controls the entire area up to the 1950 line) |
| disputed | `arunachal` | "nearly four-fifths" of the state claimed (Al Jazeera 2020 says China claims 90,000 sq km, "nearly all" of the state); China occupied parts in 1962 "and then withdrew" (war confirmed, withdrawal not read); 2024 satellite imagery of Chinese villages along and inside the disputed territory |
| disputed | `undof-zone` | Israel "declaring the 1974 agreement void" (not stated in the pages read; the UN says the agreement "remains in force"); the exact phrase "unlimited time" (source read says "indefinitely"); the exact date 8 December 2024 (source says "Sunday") |
| disputed | `somaliland` | that Israel is still the "only" UN member state to recognise it (the source is dated the day of recognition) |
| disputed | `tigri` | administrative units (East Berbice-Corentyne; Sipaliwini District); that the dispute goes back to the 19th century (not stated in the lines read) |
| disputed | `dmz-north` | no interest in renewed talks with Washington (the source read covers Seoul only) |
| disputed | `western-sahara-free-zone` | the name "Liberated Territories"; continued clashes along the berm after 2020 |
| disputed | `ceuta` | Morocco's claim to Spain's other territories on the North African coast (islets and rocks) |
| disputed | `melilla` | limits fixed by treaties with Morocco between 1859 and 1894; adjacency to the Moroccan town of Beni Ansar; Morocco's claim to Spain's other North African territories |
| disputed | `essequibo` | that the UN Secretary-General referred the dispute to the ICJ; that Venezuela actually held the 2025 elections (source read confirms the plan and the ICJ order of 1 May 2025 against it) |
| disputed | `nagorno-karabakh` | that the president signed a decree dissolving institutions (sources give the dissolution date but not the decree); "effective expulsion of its entire Armenian population" (BBC says "the majority of ethnic Armenians fled") |
| disputed | `dragonja` | that the Dragonja River itself is a disputed section and that Croatia controls it; dispute dating from 1991 (not stated in the lines read) |
| disputed | `gilgit-baltistan` | "about 1.7 million people (2023 census)" - no source read gives this figure |
| disputed | `guantanamo` | location at the south-east end of Cuba (not in the lines read) |
| disputed | `kalapani` | that Nepal has claimed it "since 1997"; district names (Pithoragarh; Darchula) |
| disputed | `brazilian-island` | uninhabited; location at the Uruguay-Quaraí confluence and tripoint with Argentina; "Neither has tried to enforce its claim" |
| disputed | `olivenza` | the year 1297 as the start of Portuguese rule (source says "five centuries"); Portugal's precise legal argument that the treaty "was revoked" |
| disputed | `transnistria` | "its economy shrank by about 18% that year" - not found; the source read gives only a half-year figure |
| disputed | `abyei` | the 2004 Abyei Protocol by name and date (sources read refer to the 2005 peace deal); that Abyei counts on an interim basis as part of both states |
| disputed | `demchok` | two Demchok villages on either side of the line; the Line of Actual Control running along the Charding Nullah |
| disputed | `samdu` | the Samdu Valleys themselves: no source read names this area, who administers it or that China claims it |
| disputed | `tirpani` | the Tirpani Valleys themselves: no source read names this area, who administers it or that China claims it |
| disputed | `barahoti` | "a sloping plain"; that the watershed is the present Line of Actual Control and that Barahoti lies on the Ganges side |
| disputed | `cyprus-buffer-zone` | set up from 1964; extended after the ceasefire of 16 August 1974 |
| disputed | `siachen` | "the longest glacier in the Karakoram" |
| disputed | `baikonur` | agreement "ratified in 2005"; that Kazakhstan "took control of the Baiterek launch complex" in March 2023 (source read says a Kazakh court ordered the Russian operator's local assets seized) |
| disputed | `belize` | origins in British and Spanish treaties of the 17th and 18th centuries; written stage closed in June 2023 |
| disputed | `patagonian-ice-field` | "second-largest contiguous ice field outside the polar regions" |
| disputed | `bhutan-northwest` | "about 1,504 km²"; "including areas India considers Bhutanese" |
| disputed | `bhutan-chumbi` | "about 1,504 km²"; "including areas India considers Bhutanese" |
| disputed | `crimea` | "the first time since the Second World War that a European country annexed part of another" |
| disputed | `shebaa` | "Syria agrees" with the Lebanese claim; April 2024 killing of a driver by a Hezbollah anti-tank missile |
| disputed | `artigas` | the village of Masoller (not named in the pages read); "stays a quiet diplomatic matter" |
| disputed | `halaib` | That Egypt administers it as part of the Red Sea Governorate (not stated in the sources read); An explicit statement that Egypt rejects arbitration or talks (the source only shows Egypt declining to engage with Sudan's request) |
| disputed | `east-jerusalem` | That the UN regards East Jerusalem as "the capital of the State of Palestine" (sources read only describe it as occupied Palestinian territory); That it includes the Old City / lies east of the Green Line (not stated verbatim in sources cited) |
| disputed | `jerusalem-no-mans-land` | That the no-man's-land strips specifically were formally annexed (sources describe annexation of the eastern half generally) |
| disputed | `mount-scopus` | That since 1967 it lies inside Israel's Jerusalem municipal boundaries (not stated in sources read); "Main campus" of the Hebrew University |
| disputed | `azad-kashmir` | "Nominally self-governing entity" wording |
| disputed | `junagadh` | Explicit statement that the state had a Hindu majority (the article read only refers to the Nawab's "Hindu subjects") |
| disputed | `sabah` | Dutch court ruling of 2023 (no readable source; SCMP refused); "Dormant claim" wording and the argument that the territory was only leased; That the claim covers the eastern part of Sabah specifically |
| disputed | `tiran-sanafir` | That King Abdulaziz handed over administration in 1950 "for fear of Israeli expansion"; The Natural Earth depiction |
| disputed | `juan-de-nova` | That it lies in the narrowest part of the Mozambique Channel |
| disputed | `europa-island` | Weather station on Europa (the TAAF page read mentions the garrison; the meteorological station is mentioned only in passing for 1973 on the Juan de Nova section) |
| disputed | `mayotte` | The 1976 vote; An explicit statement that the Comoros claim Mayotte (not in the lines of the sources read) |
| disputed | `diego-garcia` | That Diego Garcia is the largest atoll and has no permanent inhabitants; That the treaty had still not entered into force by November 2026 (latest source read is February 2026) |
| disputed | `chagos` | That the treaty had still not entered into force by November 2026 (latest source read is February 2026) |
| disputed | `kurils` | Japan regarding the islands as "illegally occupied" (wording not in sources read) |
| disputed | `south-sandwich` | An explicit statement that Argentina claims the South Sandwich Islands; Uninhabited volcanic chain (description) |
| disputed | `south-georgia` | An explicit statement that Argentina currently claims South Georgia; That it is the largest island of the territory |
| disputed | `paracels` | "About 130" islands and reefs; Explicit "military and civilian uses" wording |
| disputed | `isla-aves` | That it is rich in guano; That all the disputes "have been resolved" |
| disputed | `wake` | "Three islets" / "in Micronesia" description (not in the lines cited) |
| disputed | `nll-islands` | That the NLL "extends the Military Demarcation Line" (wording not in sources read) |
| disputed | `rockall` | That Ireland "has never claimed" the rock itself; "Uninhabitable granite islet" description |
| disputed | `tromelin` | A source naming Tromelin specifically as the island Mauritius claims; Facilities for scientific expeditions |
| disputed | `glorioso` | A source naming the Glorioso Islands specifically as claimed by the Comoros |
| disputed | `senkaku` | The Taiwanese name Tiaoyutai; The specific March 2023 incursion (EIA only gives the 2023 annual record of Chinese coast guard vessels in the contiguous zone) |
| disputed | `abu-musa` | Administration as part of Hormozgan province; That the July 2026 US strikes hit "Iranian government sites" specifically (AP only says strikes on the island) |
| disputed | `tunbs` | Administration as part of Hormozgan province; That the UAE claims them as part of the Emirate of Ras al-Khaimah |
| disputed | `bajo-nuevo` | "Uninhabited reef" description |
| disputed | `serranilla` | Honduras as a claimant (the Atlas Caraïbe study lists Jamaica, Nicaragua and the US instead); Administration as part of San Andrés and Providencia |
| disputed | `sapodilla` | Guatemala's specific position that its sea boundary lies north-west of the cayes |
| disputed | `hans-island` | Ratification by the Danish parliament on 19 December 2023 (only a blocked secondary site gave this date); "After 17 years of talks" |
| disputed | `dokdo` | "89 rocks" |
| disputed | `chafarinas` | "Three islets ... east of Nador" (number and Nador reference not in sources read) |
| disputed | `perejil` | The Moroccan name "Tura" in an English source (Elcano gives "Perejil/Toura o Leila"); That Spain administers it as one of the plazas de soberanía (sources describe sovereignty as disputed and the islet as unoccupied after 2002) |
| disputed | `matthew-hunter` | That Vanuatu also sought arbitration under UNCLOS; Administration as part of New Caledonia / claim as part of Tafea Province; Note: Al Jazeera says the ICJ will not take up the case unless France consents to jurisdiction |
| disputed | `doumeira` | The 1935 Franco-Italian agreement ceding the islands; That the two countries came close to war in April 1996; That Eritrea controls the islands |
| disputed | `scarborough` | Floating barriers since 2023; "West of Luzon" wording (Al Jazeera: more than 200 km from Luzon) |
| disputed | `vukovar-island` | "Cadastral boundaries" wording (source says existing administrative boundary) |
| disputed | `sarengrad-island` | "Cadastral boundaries" wording (source says existing administrative boundary) |
| disputed | `lawa` | That France administers the disputed headwaters area; That the Litani is the name near the source (source treats Litani and Marowini as rival tributaries) |
| disputed | `mbanie` | Location in Corisco Bay (not in lines cited) |
| nuclear-sites | `site:natanz` | that the 21 March 2026 strike was carried out by the United States (the source read only says Iran reported the site was struck again, without naming the attacker); that the March 2026 damage left the entrances "inaccessible" and that the IAEA said the core underground plant was not destroyed (sources read confirm damage to entrance buildings only); "beneath a concrete shield" wording; the name "Twelve-Day War" (sources read say "12-day conflict"/"12-day war") |
| nuclear-sites | `site:fordow` | Israeli attacks on Fordow on 13 and 16 June 2025 "by Iran's account" (no source read reports this); that the base was specifically a former Revolutionary Guard base (source says "a military base") |
| nuclear-sites | `site:isfahan` | "Iran's largest nuclear science centre" and "south-east of Isfahan"; that the "extensive damage" assessment came from satellite imagery (source attributes "extensive additional damage" to the IAEA) |
| nuclear-sites | `site:arak` | that the 2025 strike was specifically "to keep it from being restored" |
| nuclear-sites | `site:dimona` | the official name "Shimon Peres Negev Nuclear Research Center"; "about 13 km south-east of Dimona"; that construction began in 1958 (source read only shows construction under way in 1958) |
| nuclear-sites | `site:yongbyon` | that light-water reactor development dates specifically from 2009 (source read confirms LWR construction seen in 2010); that Yongbyon produced the fissile material for all six tests |
| nuclear-sites | `site:khushab` | that construction began in 1985 (World Nuclear Association only says the first reactor started operating in 1998); location "south of Jauharabad" |
| nuclear-sites | `site:ras-koh` | that Pakistani governments have kept a moratorium on nuclear testing since 1998 (no source read states this) |
| nuclear-sites | `site:pokhran` | the code name "Smiling Buddha"; location in the Thar Desert |
| nuclear-sites | `site:nevada` | location "north-west of Las Vegas" (not stated in the pages read) |
| nuclear-sites | `site:pantex` | that the plant lies specifically north-east of Amarillo (source says "near Amarillo") |
| nuclear-sites | `site:bikini` | that the first Bikini test was the world's fourth nuclear detonation; that testing ended in 1958 because fallout was found to be far more dangerous than thought |
| nuclear-sites | `site:enewetak` | the name of the crater test ("Cactus") — source says only a test crater on Runit Island |
| nuclear-sites | `site:semipalatinsk` | "the Soviet Union's main nuclear weapons test site" as an explicit ranking; "with little regard for their effect on people or the environment" as worded |
| nuclear-sites | `site:novaya-zemlya` | the name "Tsar Bomba" in the quoted lines (the RFE/RL page title uses it); "one of the two main Soviet nuclear test sites" as an explicit statement |
| nuclear-sites | `site:mayak` | an explicit statement that Mayak's reprocessing capacity is the world's second after La Hague (the World Nuclear Association table implies it only among operating light-water-fuel plants; Rokkasho's 800 t/yr design capacity is larger) |
| nuclear-sites | `site:sarov` | the former name Arzamas-16 and the institute's full name "All-Union Scientific Research Institute of Experimental Physics" (not checked in the page read) |
| nuclear-sites | `site:sellafield` | the former name Windscale |
| nuclear-sites | `site:la-hague` | the specific customer countries Japan and Germany; location on the Cotentin peninsula (source says Normandy) |
| nuclear-sites | `site:moruroa` | protests specifically in 1974 (the source read describes a New Zealand naval protest in 1973) |
| nuclear-sites | `site:lop-nur` | that the site lies north-west of the dried-up lake, in Xinjiang |
| nuclear-sites | `site:rokkasho` | the capacity of 8 tonnes of plutonium a year |
| nuclear-sites | `site:osirak` | the name "Operation Opera"; that the reactor was unfinished and lay south-east of Baghdad (source says "near Baghdad") |
| nuclear-sites | `site:al-kibar` | the exact date 6 September 2007 (source read says September 2007); the name "Operation Orchard"; the figure of 27 tonnes |
| nuclear-sites | `site:pelindaba` | that the bombs themselves were partly developed and built at Pelindaba (source read places the HEU enrichment at adjacent Valindaba/Pelindaba East); "South Africa's main nuclear research centre" as an explicit statement |
| resources | `entry:SLE:diamonds` | that Sierra Leone's diamonds specifically prompted the Kimberley Process (sources read name conflict diamonds in several countries, Sierra Leone among them) |
| conflict-prose | `russia-ukraine` | Record dates the conflict start to 2014-02; the CFR tracker places the seizure of Crimea in March 2014 ("the following month" after Yanukovych fled in February). The founding event is therefore given as the February 2014 fall of Yanukovych (new event maidan-2014), not the Crimea seizure.; Record: "By October 2025 Russia controlled ... some 99% of Luhansk and 80% of Donetsk". CFR tracker (updated 2026-11-06): Russia "effectively controls all of Luhansk" and Ukraine holds roughly 19% of Donetsk. Driver follows CFR.; Record status says Pokrovsk fell in late January 2026; the CFR tracker (updated November 2026) still lists Pokrovsk and Myrnohrad among places where Russian forces "have intensified their assaults" and does not state that the city fell. No causal claim about Pokrovsk beyond sequence was made.; The CFR backgrounder calls the 1994 document the "Budapest Referendum" (an error in the source); the Arms Control Association fact sheet was used for the Budapest Memorandum instead.; Not sourced, so left out of drivers: coal and lithium deposits in the east as a strategic interest; the Orthodox Church split as a driver (BBC timeline only records the 2018 Constantinople decision); the claim that Russian-speaking cities resisting occupation undercuts an ethnic reading.; Record lists the USA as "largest military supplier"; CFR now says "previously the largest single-country provider" and that the EU provides more total assistance than any other backer; link text follows CFR. |
| conflict-prose | `armenia-azerbaijan` | History field links the dispute to the Armenian genocide "1915–1917": no source read presents the genocide as a driver of this conflict, and the US Holocaust Memorial Museum page dates it to spring 1915–autumn 1916. Left out of the drivers; the BBC's "roots dating back well over a century" claim is used instead.; territorialClaims field: "Azerbaijan's occupation since 2021 of sections of Armenian territory in Syunik" is not supported by any page read. CFR only reports Azerbaijani attacks "inside Armenian territory" in September 2022, and Carnegie mentions "military actions inside Armenian territory" without dates. Left out.; politicalCauses field says Yerevan denies that its constitution contains territorial claims: no page read states this denial. The CFR tracker instead says ratification "hinges on Armenia amending its constitution to remove territorial claims" and that Pashinyan agreed to a 2027 referendum. Driver written from the sources.; strategicInterests field says the route bypasses "Russia and Iran": Carnegie says it would "reduce dependence on Russian and Chinese infrastructure", and the route itself runs along the Armenia–Iran border. Driver follows Carnegie.; History field dates the first war 1992–1994 (as does the BBC profile); CFR dates it 1988–1994. Driver uses the CFR dating. CFR gives the 1994 creation of the Minsk Group, the BBC says it was set up in 1992; driver follows CFR.; Status field (text published 11 August 2025; signing estimates of 22 and 28 October 2026) and the August 2025 border-delimitation details were not checked: no page read covers them.; CFR tracker says Armenia filed an ICJ case "in April 2024" accusing Azerbaijan of ethnic cleansing; this could not be reconciled with the ICJ docket and was not used. |
| conflict-prose | `kosovo-serbia` | History field says Milosevic revoked autonomy in 1989: the BBC timeline and the State Department Office of the Historian support 1989 ("By mid-1989 ... reintegrated"), but the BBC country profile dates it to 1990 ("1990 - ... strips Kosovo of its autonomy"). The founding event uses 1989.; strategicInterests field describes Trepca as a "lead, zinc and coal complex": the sources read (VOA/Reuters) describe "lead, zinc and silver mines"; none mentions coal. Driver follows the source.; strategicInterests field: Kosovo's "position on the transport corridor between central Europe and the Adriatic" is not supported by any page read; left out.; externalPowers: Camp Bondsteel is not mentioned in any page read (NATO's KFOR page names Camp Film City as headquarters); the US link rests only on recognition in 2008.; territorialClaims field: the Presevo Valley land-swap idea and European rejection of it are not in the sources read; Carnegie only mentions "a previous controversial proposal for land swaps" that might return. Driver limited to that.; History field says NATO intervened "without Security Council authorisation": no page read states this; left out. "Mass displacement" is supported (BBC: "Hundreds of thousands of Kosovo Albanian refugees").; Recognition counts vary by source: "more than 100 countries" (Al Jazeera 2022, 2025) against the record's "around one hundred". Al Jazeera (Dec 2025) lists "Russia, Serbia, Greece or Spain" as non-recognisers, while the European Parliament lists five EU states plus Serbia, Bosnia and Herzegovina, China and Russia.; Al Jazeera (2024) says the EU-mediated talks have run "since 2012"; Carnegie (2026) says the process has been facilitated "since 2011". The driver dates the dispute over the association from the 2013 agreement.; party not mapped to an entity: Serbs of northern Kosovo (a population, not an organisation; its main party is defined as actor:serb-list but is not listed as a direct party) |
| conflict-prose | `bosnia` | History: the record says the war killed "around 100,000"; the ICTY and the BBC say "more than 100,000", and the State Department Office of the Historian says the war "claimed hundreds of thousands of lives". The driver follows the ICTY/BBC figure.; Dayton date: the record's event is dated 1995-12-14 (the Paris signing); the peace deal was initialled in Dayton on 21 November 1995 (OHR text of the agreement). Both dates are given where relevant.; Parties: the record lists three peoples (Bosniaks, Bosnian Serbs, Bosnian Croats). These are communities, not organisations; the output maps the parties to the two Dayton entities (Republika Srpska for the Bosnian Serb leadership, the Bosniak-Croat Federation) and defines HDZ BiH and SNSD as actors.; politicalCauses: "disagreement over electoral law and Croat representation" is not supported by any source read and has no driver; the only related sourced point is Just Security's description of HDZ BiH leader Dragan Čović as a long-time Dodik ally who tacitly supported his moves.; strategicInterests: "position on the Adriatic transport corridor" and "an energy and mining sector" are not supported by any source read and have no drivers. The sourced economic stake is the state-property dispute (forests, rivers, land, mineral resources).; externalPowers: Croatia's support for Bosnian Croats is sourced only for the 1992-95 war (ICTY) and is given as a historical driver, not a link (no actor for the wartime Croat republic). OSW additionally reports that Croatia's president called the High Representative a "colonial administrator" and that Croatia and Hungary oppose EU sanctions on Dodik. Hungary is sourced as a backer of Dodik (Atlantic Council) but is not in the record's externalPowers.; externalPowers (Russia): "opposition to expanding the High Representative's powers" is not directly sourced; the sources read document Russian political support for Dodik (Kremlin "solidarity", Foreign Ministry criticism of the trial per OSW) and Dodik's own argument that Schmidt's appointment was not approved by the UN Security Council (AFP).; Status: sources read show developments the record's status does not mention: Dodik's final conviction and removal from office (August 2025), the snap election won by Siniša Karan (23 November 2025), the lifting of US sanctions, and a general election scheduled for October 2026 (OSW, 2025-11-26). No source dated after early 2026 was read on the outcome of the October 2026 election.; party not mapped to an entity: Bosniaks (a constituent people, not an organisation; no single sourced actor: represented here by the Bosniak-Croat entity actor:federation-bih); party not mapped to an entity: Bosnian Croats (a constituent people; their main nationalist party is defined as actor:hdz-bih but is not listed as a direct party) |
| conflict-prose | `transnistria` | History: the record speaks of "brief fighting in 1992"; the BBC says Transnistrian paramilitaries took over Moldovan institutions in 1991 and that fighting culminated in June 1992 (up to 700 killed, ceasefire July 1992). Drivers follow the BBC.; Russian troop numbers differ between sources: the BBC gives "an estimated 1,500", Carnegie "up to 1,500", while Moldova's prime minister spoke of "2,000 illegally stationed Russian troops" (Kyiv Independent, January 2025). The output uses "up to 1,500".; strategicInterests: the record says the Cuciurgan power station "supplies part of Moldova". Sources read say that since January 2025 right-bank Moldova no longer buys its electricity and imports from Romania instead (Moscow Times, CEPA, Carnegie); the driver describes the pre-2025 arrangement with an end date.; territorialClaims / ethnoReligious: Gagauzia's separate autonomous status and the population shares (Moldovans, Russians, Ukrainians) were not checked against a source and have no driver; the BBC says only that around 40% of Transnistria's population speak Moldovan as a first language.; externalPowers: Romania's granting of citizenship to Moldovans is not supported by any source read and has no link; Ukraine's closure of the border after 2022 is sourced (BBC) and given as an economic driver, not a link (no fitting link type).; Population: sources differ (Kyiv Independent "360,000", Moscow Times "over 450,000"); no population figure is used.; Status: sources read add detail the record lacks: gas has been delivered since 2025 via Hungary's MET Group and Moldovagaz, paid for by Moscow through a Dubai-based intermediary (Carnegie, October 2025); the 5+2 format is described as in practice suspended (GMF, March 2026); the OSCE reports a meeting of the sides' political representatives in Tiraspol on 24 September 2026. |
| conflict-prose | `georgia-breakaway` | Record says about a quarter of a million Georgians were displaced from Abkhazia; BBC says 'up to 250,000 Georgians and others' were expelled. Driver follows the BBC wording.; Record dates the South Ossetia war 1991–1992 and the conflict's start to 1991; BBC dates the violence 1990–92 (with first clashes in 1989) and RFE/RL reports deadly clashes in November 1990 before the 'shooting war' of 5 January 1991. Founding event set to 5 January 1991.; Record codes Russia's role (recognition and troop deployment) as 'assessed'; sources show both are overt, declared acts (presidential decree of 26 Aug 2008; 2009 border-protection agreements), so the links are coded 'treaty'.; Record codes Türkiye as Georgia's 'principal economic partner' with kind 'treaty'; no source read states this. The only sourced Türkiye claims are Carnegie's analysis (backs Georgia's territorial integrity; relies on Georgia for Middle Corridor access), coded 'assessed'.; Record says the administrative line in South Ossetia is repeatedly moved towards Georgian-controlled areas: sourced to Al Jazeera (2022) and NATO; Jamestown (2013) and Euronews (2018) say the same but Euronews notes it is unclear whether Moscow or Tskhinvali directs it.; Troop figures (about 5,000 in Abkhazia, about 3,500 in South Ossetia) are Jamestown Foundation figures from 2013; no current figure was found.; No source read confirms the 'right of return' wording or a 'handful of states' count for recognition (BBC: 'very few other countries'). |
| conflict-prose | `basque-catalonia` | Record says ETA 'waged an armed campaign from 1968'; the sources read give ETA's founding as 1959 (Al Jazeera, BBC timeline) and its emergence 'in the 1960s' (BBC) and do not state 1968, so the fights link has no validFrom.; Record says ETA declared an end to armed action in 2011; the BBC page read records a 'permanent' ceasefire declared in January 2011 (validTo given as 2011), disarmament in April 2017 and dissolution in May 2018.; Record's strategicInterests cites the ports of Barcelona and Bilbao as major logistics hubs; no source read supports this, so no driver was written for it.; Record's territorialClaims mentions the 'Catalan Countries' idea extending to French Roussillon and Valencia; no source read supports it and it is omitted. The Basque claim to seven provinces including Navarre and three French provinces is sourced (BBC).; Record's externalPowers says France 'rejects any border claim' (kind treaty); no source read states a French position on borders. Sources support only French police co-operation against ETA, written as an assessed backs link.; Founding event: the record's start year 1979 is sourced for Catalonia's statute of autonomy (BBC timeline). The date of the Basque statute of autonomy was not found in a source read, so the founding event names only the Catalan statute.; Record's politicalCauses mentions language in education; sources read cover only the 2010 Constitutional Court finding that Catalan should not take precedence over Castilian, so no separate driver was written.; BBC Catalonia timeline page carries a 'Published 14 May 2018' line although its entries run to October 2019; the page's stated date is used. |
| conflict-prose | `northern-ireland` | Parties: the record lists 'Irish nationalists' and 'Unionists' as communities; they are mapped to their main parties (Sinn Féin and the SDLP; the DUP and the UUP) as sourced actors rather than left unmapped.; Death toll: the record says about 3,500; CFR and the BBC say more than 3,500, while Al Jazeera says more than 3,200 killed by the end of the Troubles. The CFR/BBC figure is used.; Record's territorialClaims says unification is possible only by a referendum approved by the population of the north; CFR and Al Jazeera add that the agreement also requires approval in the Republic of Ireland (consent in both jurisdictions).; Record's start (1968): CAIN says 5 October 1968 is 'considered by many' the start date; CFR and the BBC say only 'the late 1960s'.; Record's externalPowers gives the USA role kind 'treaty'; sources read show only that US Senator George Mitchell acted as mediator, so no link was written for the USA (it appears as a strategic driver).; Ireland as 'guarantor party': the agreement text read makes legislation for a united Ireland 'a binding obligation on both Governments' and Ireland is a co-signatory; the word 'guarantor' does not appear in the sources read. No link type fits a co-signatory, so none was written.; No source read was dated after October 2025; the status of the Northern Ireland Troubles Bill after its introduction (14 October 2025) is not sourced. |
