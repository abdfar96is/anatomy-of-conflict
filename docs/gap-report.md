# Gap report

Generated 2026-12-08 by `npm run gap-report`. Do not edit by hand.

A record is *sourced* when it names at least one source, and *verified* when this edition has also checked it
against that source (`verified: true` with a `lastChecked` date). Everything else is shown in the atlas with the
"not yet verified" mark.

## Coverage

| Collection | Records | Sourced | Verified | Wikipedia only | Tertiary only |
|---|---:|---:|---:|---:|---:|
| conflicts | 40 | 40 | 0 | 0 | 0 |
| events | 86 | 86 | 15 | 0 | 0 |
| chokepoints | 11 | 11 | 0 | 0 | 0 |
| countries | 54 | 54 | 17 | 0 | 0 |
| relations | 204 | 204 | 199 | 0 | 1 |
| blocs | 20 | 20 | 13 | 0 | 0 |
| bilateral | 11 | 11 | 1 | 0 | 0 |
| resources | 220 | 220 | 150 | 0 | 5 |
| sites | 155 | 155 | 91 | 0 | 1 |
| groups | 41 | 41 | 0 | 0 | 9 |
| disputed | 102 | 102 | 18 | 0 | 5 |
| religion | 195 | 195 | 195 | 0 | 0 |
| nuclear | 42 | 42 | 41 | 0 | 19 |
| nuclear-sites | 35 | 35 | 9 | 0 | 2 |
| nuclear-zones | 5 | 5 | 0 | 0 | 0 |
| **All** | **1221** | **1221** | **749** | **0** | **42** |

## Source links by class

| Class | Links |
|---|---:|
| primary | 46 |
| official | 412 |
| academic | 499 |
| news | 1043 |
| tertiary | 949 |

## Records without a source

None.

## Where a source says something different

From `docs/evidence-ledger.json`. These records stay unverified until the text is corrected or the difference is
resolved; the corrections already applied are listed in `public/data/curated/corrections.json`.

| Collection | Record | What the source says |
|---|---|---|
| choke_bilateral | `bilateral:ARM|AZE` | CFR dates the first Karabakh war 'from 1988 to 1994' (full-scale war from 1991), not 1992–1994. |
| choke_bilateral | `choke:bab-al-mandab` | EIA (updated 3 March 2026) gives 9.3 million b/d for Bab el-Mandeb in 2023, not 8.7. |
| choke_bilateral | `choke:bosphorus` | EIA Table 1 lists 'Turkish Straits (Dardanelles)' at 3.5 million b/d for 2023; the record's 3.3 matches EIA's Table 6 figure for the Bosporus Strait alone in 2023. |
| choke_bilateral | `choke:cape-of-good-hope` | EIA (updated 3 March 2026) gives 6.2 million b/d around the Cape of Good Hope in 2023, not 5.8. EIA cites about 15 days added for tankers from the Arabian Sea to Europe; UNCTAD cites about 12 days Asia–Europe. |
| choke_bilateral | `choke:danish-straits` | EIA (updated 3 March 2026) gives 5.0 million b/d for the Danish Straits in 2023 (3.1 in 2020 and 2021), not 3. EIA also says Russia now ships most of these volumes to Asia and Türkiye 'instead of to western Europe'. |
| choke_bilateral | `choke:hormuz` | EIA (updated 3 March 2026) gives 21.8 million b/d for 2023; 20.9 million b/d is its figure for the first half of 2025, not 2023. Mining and the US naval blockade in 2026 are reported by CFR's conflict tracker and MarineLink; the 21 October 2026 date was not found. |
| choke_bilateral | `choke:malacca` | EIA (updated 3 March 2026) gives 24.0 million b/d for 2023, not 23.7 (23.2 in 1H25). |
| choke_bilateral | `choke:panama` | EIA (updated 3 March 2026) gives 2.2 million b/d for the Panama Canal in fiscal year 2023, not 1.5. Length: EIA says 50 miles and Al Jazeera (25 Aug 2023) says 80km, versus the record's 82 km (CFR: fifty-one miles). |
| choke_bilateral | `choke:suez` | EIA (updated 3 March 2026) gives 8.8 million b/d for 'Suez Canal and SUMED Pipeline' combined in 2023 (4.9 in 1H25); it does not give 5.5 for 2023. |
| ethnic | `armenians` | Record dates the genocide 1915–1917. USHMM dates it 1915–1916; the Armenian National Institute says it was carried out 'between the years 1915 and 1918' and that deaths occurred 'between 1915 and 1923'. No source read gives 1915–1917. |
| ethnic | `igbo` | Record says the Biafran war 'killed hundreds of thousands'. BBC: 'The deaths of more than a million people in Nigeria as a result of the brutal civil war'. |
| ethnic | `persians` | Record says Persians are a plurality rather than an outright majority in Iran. Al Jazeera (2025) says Persians make up approximately 61 percent of the population; CFR says 'the majority of its population is ethnically Persian'; EBSCO Research Starters ('Persian people') also says Persians make up a majority of Iran's population. |
| ethnic | `tatars` | Record says Crimean Tatars 'returned after 1989'. BBC Crimea profile: 'Only as the Soviet Union collapsed in 1991 were they allowed to return', with over a quarter of a million doing so in the early 1990s. |
| ethnic | `zulu` | Minor: the same EBSCO page says in its summary that isiZulu is 'one of South Africa's eleven official languages' but in its body 'twelve official languages'; the BBC South Africa profile lists eleven languages. Record says twelve. |
| intel | `COD` | CFR Global Conflict Tracker (updated 12 Nov 2026) lists a "Front for the Refoundation of the Nation (FRN)" as "the successor of M23 and the AFC, led by former President Joseph Kabila", consolidating both into one entity; the record still names "the AFC and M23" as the controlling force in the Kivus. |
| intel | `PRK` | The Korea Times/Yonhap (6 May 2026) reports that North Korea revised its constitution in March 2026: it now defines its territory as the land bordering China and Russia to the north and South Korea to the south, and dropped all references to unification. That contradicts the claim that North Korea constitutionally claims the whole peninsula. The same report says the text does not clarify the disputed Yellow Sea maritime border around the Northern Limit Line. |
| intel | `SAU` | BRICS: the record lists Saudi Arabia as a BRICS member; the CFR backgrounder says Saudi Arabia "has reportedly accepted the membership, but has delayed officially joining". |
| intel | `SSD` | Al Jazeera (23 Sep and 14 Nov 2026) reports that President Kiir dissolved the transitional unity government in September 2026 and appointed a caretaker administration, ending the power-sharing arrangement set up under the 2018 deal. The record still describes "a transitional unity government under the 2018 revitalised agreement". "No elections yet held" remains correct: the first-ever elections were postponed from 22 December 2026 to 11 February 2027. |
| intel | `SYR` | Record says "a parliament elected in October 2025"; Al Jazeera (6 Oct 2025) describes an indirect vote (not universal suffrage) for part of the People's Assembly, with voting postponed in Kurdish-held areas and Suwayda, leaving 21 seats empty. |
| resources | `entry:ARE:gas` | EIA (updated 28 July 2026, citing OPEC ASB 2026) gives 297 Tcf of proven gas reserves for 2025; the record says "around 290" for 2024. Close, but not the same figure. |
| resources | `site:groningen` | Nuance rather than contradiction: NL Times says extraction stopped on 1 October 2023 and the wells were to be shut permanently on 1 October 2024; the record gives only "closed in 2024". |
| resources | `site:kalahari-manganese` | USGS (Professional Paper 1802-L) says the Kalahari district holds 70% of world identified manganese RESOURCES but only about 25% of RESERVES; Mining Technology says about 80% of known high-grade reserves. "Largest reserves" is true in the resource sense. |
| resources | `site:sharara` | Capacity: NS Energy says "more than 300,000" b/d; Euronews (22 Sep 2026) says "At full capacity it produces approximately 350,000 barrels per day". Record says around 300,000. Also the 21 Sept 2026 closure was of a valve on the Sharara–Zawiya export pipeline (valve No. 7), not at the field itself. |
| resources | `site:uyuni` | USGS MCS 2025 lists Bolivia and Argentina tied at 23 million tons of lithium resources; USGS MCS 2026 puts Argentina first at 28 million tons and Bolivia second at 23 million tons. So Bolivia is no longer the single largest per USGS. |
| timeline | `afpak-open-war` | Sequence of mediation: CFR places the Qatar–Turkey-brokered ceasefire and the Saudi-mediated follow-on talks in October–December 2025, i.e. BEFORE the February 2026 'open war'; only the Chinese-mediated talks (Urumqi, March 2026) are described as following it. Also, both Al Jazeera and CFR say the 26 February Afghan attacks were themselves retaliation for Pakistani air strikes days earlier (Nangarhar/Paktika; 'last Sunday'). |
| timeline | `aleppo-sdf-deal` | The decree was issued on Friday 16 January 2026 (Al Jazeera, published 17 January), six days after the record's date of 10 January, which matches only the end of the Aleppo clashes. Al Jazeera's wording is 'part of Syria’s national fabric' and Kurdish as a 'national language' (not an official language). |
| timeline | `arab-spring` | Start date: CFR dates the trigger to December 2010 (Bouazizi's self-immolation); the record dates the event to January 2011. |
| timeline | `armenian-genocide` | Record gives the period as 1915-1917. USHMM gives "spring 1915 through autumn 1916" (1915-16); the Armenian National Institute gives 1915-1923. No source read uses 1915-1917. |
| timeline | `assad-fall` | BBC country profile dates the start of Assad rule to 1970 (Hafez al-Assad 'seized power in 1970'), which implies about 54 years rather than the record's fifty-three. |
| timeline | `bamako-blockade` | CFR's tracker says JNIM 'blockaded Bamako's fuel supply in early 2026', whereas the record says the fuel blockade began in September 2025. Africanews/AFP also notes it 'was unable to verify whether the blockade was actually in effect' on 28–29 April. |
| timeline | `biafra` | Record says "hundreds of thousands" killed. Al Jazeera pages give "more than one million" and "from one million to six million"; only the January 1969 US intelligence memorandum (mid-war) says starvation deaths "probably numbered in the hundreds of thousands". |
| timeline | `cuban-missile` | Record dates the crisis from 1962-10-16. Office of the Historian says the U-2 images of 14 October "were processed and presented to the White House the next day, thus precipitating the onset" of the crisis (i.e. 15 October); it does not mention 16 October. |
| timeline | `darfur-2003` | Nuance, not a contradiction: the ICC page shows arrest warrants against Omar al-Bashir charging three counts of genocide (allegations, suspect at large), not a court finding that the campaign was genocide. Al Jazeera notes the start date is contested (February or April 2003; rebels date it to 2001). |
| timeline | `el-fasher` | Siege length: UN News (fact-finding mission), AP and CFR all say an 18-month siege ('eighteen-month siege'; UN News also has a subheading '500-day siege'), not around thirty months. Date: CFR says the RSF captured El Fasher on October 27, 2025 (record: 2025-10-26). |
| timeline | `ethiopia-2026` | Record date is 2026-09-24. The Reuters report (TimesLIVE, dated 23 September 2026) says the TPLF-led administration announced the 'defensive war' on Wednesday 23 September 2026; Al Jazeera says the seven-group alliance was announced on Sunday 20 September (CFR: formed 'in late September'). No source read gives 24 September as the start date. Eritrea's role is described by CFR as 'reportedly' / 'alleged' and Al Jazeera notes Eritrea denies supporting the groups. |
| timeline | `gaza-ceasefire-year` | Record date is 2026-10-10 (anniversary); the joint NGO statement itself is dated 9 October 2026 (Amnesty, Al Jazeera). A search-result summary of a Global R2P page (not fetched) gave an OCHA figure of ~63% rather than 'at least 60%'; the 53%→'at least 60%' figure is the commission's, as the record says. |
| timeline | `gulf-war-1991` | Date: the State Department Office of the Historian says the coalition air war "began on January 16, 1991" (US time); the record uses 17 January 1991 (local time in the Gulf). No page read states 17 January. |
| timeline | `halabja` | Al Jazeera (April 2014) says no government except Iraq's had officially recognised the campaign as genocide, which sits awkwardly with "several jurisdictions". CFR gives 50,000 to 180,000 Kurds killed in Anfal (record: "tens of thousands"). |
| timeline | `holocaust` | Record dates the event 1941-06. USHMM defines the Holocaust as taking place "between 1933 and 1945" and says systematic mass murder became policy "Beginning in 1941"; June 1941 marks the start of mass shootings of Soviet Jews, not the start of the Holocaust as USHMM defines it. |
| timeline | `houthi-sanaa` | Date: the BBC Yemen timeline says the Houthis "seize control of most of Sanaa in August" 2014; Al Jazeera gives 21 September 2014, matching the record. |
| timeline | `india-partition` | Record says "hundreds of thousands were killed"; Al Jazeera timeline says the bloodshed "kills nearly two million people". |
| timeline | `iran-iraq-war` | Casualty estimates differ: Al Jazeera "An estimated 500,000 people were killed on both sides"; CFR "An estimated one million Iranians and 250,000–500,000 Iraqis" (above the record's "hundreds of thousands"). Al Jazeera also notes Iraq dated the start to 4 September 1980. |
| timeline | `islamabad-memorandum` | Collapse date: no source read gives 8 July 2026. Outlook India reports Iran declaring the memorandum in 'full crisis mode' on 13 July 2026 after fresh US strikes; CFR (updated 23 Oct 2026) says the June MOU 'halted large-scale fighting' while both sides traded strikes and accusations of violations, without describing a formal collapse; MarineLink/Reuters (5 Oct 2026) still has Iran invoking the 'Islamabad Memorandum of Understanding' and the strait shut. Signing date: CFR gives 14 June; the published 14-point text reproduced from CNN is dated 17 June 2026 (search-result summaries, not read, mention a 15 June confirmation and 17 June signing). |
| timeline | `israel-1948` | Figure varies by source: record says about 700,000 (matched by one Al Jazeera page); another Al Jazeera page says "at least 750,000". |
| timeline | `korean-war` | Record says the war "has never been legally concluded"; the US National Archives page, while noting the armistice was not a peace treaty, also states "The Korean War officially ended on July 27, 1953." |
| timeline | `lausanne` | The compulsory exchange was set by a separate Convention "Signed at Lausanne, January 30, 1923" (text reproduced by HRW; TRT World agrees), not by the peace treaty of 24 July 1923 itself. TRT World caption gives the forced migration from 1 May 1923 as "approximately 350,000 Muslim Turks and 200,000 Christian Greeks", with "approximately one million Greeks" having emigrated earlier after the 1922 offensive. |
| timeline | `lebanon-war-2026` | On the 16 March start of ground operations: the Israeli military statement reported on 16 March 2026 said its troops had begun limited ground operations 'in recent days' (Al-Monitor/AFP), so 16 March is the announcement date rather than necessarily the first day of ground action. |
| timeline | `pokrovsk` | Start of the offensive: ISW (quoted by UCMC) says 'Russian forces started their drive toward Pokrovsk in February 2024' and began frontal assaults in March 2024, not July 2024. Timing of the fall: ISW's assessment is inferential ('likely completed the capture … sometime in the past few weeks' before 25 Feb 2026; Ukraine had not reported a retreat), ISW says Russia seized 'most of Pokrovsk' by December 2025, and Russia itself claimed full capture on 2 December 2025 (Al Jazeera). The CFR tracker (updated 6 Nov 2026) still lists Pokrovsk among cities under intensified Russian assault. |
| timeline | `rohingya-2017` | Figures vary by source: BBC Myanmar country profile says the 2017 operation drove "more than half a million" Rohingya to Bangladesh; the BBC Myanmar timeline puts the number who had fled at an estimated one million by October 2017 (record: around 700,000, as CFR). |
| timeline | `russian-revolution` | Record says the Bolshevik revolution "overthrew tsarist rule". BBC timeline read says the November 1917 Bolshevik action overthrew the provisional government ("November - Bolsheviks overthrow provisional government"); mutinies and unrest of March 1917 preceded it. |
| timeline | `saudi-foundation` | US Office of the Historian dates the renaming to "a decree of September 18, 1932" (decree date), whereas the record uses 23 September 1932 (the date Saudi sources commemorate). |
| timeline | `soviet-collapse` | Date: the State Department Office of the Historian and RFE/RL date the end of the USSR to 25 December 1991 (RFE/RL: "On December 25, 1991, the Soviet Union ceased to exist as a sovereign state"); Al Jazeera gives 26 December 1991, matching the record. |
| timeline | `srebrenica` | Toll: the ICTY page and one BBC timeline say "more than 7,000" Bosnian Muslim men and boys were killed; another BBC timeline says "over 8,000" (record: more than eight thousand). |
| timeline | `tigray-war` | Date: BBC says "The conflict started on 4 November" 2020 and CFR dates Abiy's order to 4 November 2020; the record gives 3 November 2020. Al Jazeera notes other assessments give different death tolls than 600,000. |
| timeline | `twelve-day-war` | CFR's tracker says Iran retaliated against Al Udeid on June 23 and 'Trump announced a ceasefire later that day' (23 June 2025), whereas the record dates the ceasefire to 24 June 2025 (the day it took effect, consistent with a twelve-day count from 13 June). |
| timeline | `venezuela-intervention` | CFR says that although the US promised to help create conditions for a peaceful transition, 'the United States has not announced steps toward a democratic transition. It has instead recognized Rodríguez’s government' (Maduro's former vice-president governing 'under Washington’s pressure') — which qualifies the record's 'start of a US-sponsored transition'. |
| disputed | `jammu-kashmir` | Number of wars: BBC profile says India and Pakistan "have fought two wars over" Kashmir (1947-48 and 1965); Newsweek says "three major wars over Kashmiri territory"; the record says the dispute "led to three wars". Population share: Newsweek gives about seven million in India-administered regions out of some 13 million (about 54%), not about 70%. |
| disputed | `israel` | Recognition count: the record says 169 of 192 recognise and 23 do not (Feb 2026). Mappr says 163 of 192 as of mid-2026 with 29 not recognising; Orbis says 164 of 192 as of November 2026, with 21 non-recognisers, 6 disputed and 1 pending. Only tertiary aggregators were found; no official count was read. |
| disputed | `ilemi` | Sovereign Limits says "Today, the dispute involves Kenya, South Sudan, and Ethiopia", whereas the record says Ethiopia makes no claim. ADF says Kenya has administered the triangle since 1928 and that the 1950 line gives Kenya all of the Triangle. |
| disputed | `arunachal` | Extent of the claim: Al Jazeera (17 June 2020) says Beijing "currently claims 90,000 square kilometres ... nearly all of what constitutes India’s Arunachal Pradesh state", whereas the record says nearly four-fifths. |
| disputed | `gilgit-baltistan` | Population: BBC says 1.8 million; The News International says "approximately 1.07 million (according to the 2023 census)"; the record says about 1.7 million (2023 census). |
| disputed | `brazilian-island` | The record lists no controlling state; La guía de Geografía says both disputed territories are in practice under Brazilian control ("ambos se encuentran bajo dominio brasileño"). |
| disputed | `transnistria` | Novaya Gazeta Europe: "Official statistics show GDP down 23.2% in the first half of the year, while industrial output fell 32.8%" - a half-year figure, not the record's roughly 18% for the full year. |
| disputed | `baikonur` | RFE/RL describes the 2023 event as Kazakh authorities seizing the assets of Roscosmos's main operator at Baikonur over unpaid debts in the Baiterek dispute, not as Kazakhstan taking control of the Baiterek launch complex. |
| disputed | `belize` | The record says oral hearings in the Guatemala/Belize case began in November 2025. The San Pedro Sun (27 Nov 2025) and the ICJ multimedia page show the hearings of 24-26 November 2025 were on Guatemala's application to intervene in a different case, Sovereignty over the Sapodilla Cayes (Belize v. Honduras); the Sun says oral hearings in the Belize-Guatemala case "are expected in 2026". The ICJ case page for Guatemala/Belize lists no hearings. |
| disputed | `bhutan-northwest` | Area: the record says China claims about 1,504 km². Jamestown says the dispute "has traditionally involved 295 square miles (sq mi) of territory" (about 764 km²: 191 sq mi in the north and 104 sq mi in the west), later expanded by a new claim to Sakteng; no source read gives 1,504 km². |
| disputed | `bhutan-chumbi` | Area: the record says China claims about 1,504 km². Jamestown says the dispute "has traditionally involved 295 square miles (sq mi) of territory" (about 764 km²: 191 sq mi in the north and 104 sq mi in the west), later expanded by a new claim to Sakteng; no source read gives 1,504 km². |
| disputed | `sabah` | Al Jazeera (7 Jun 2023) gives the award as US$14.9bn, not US$15bn, and describes the June 2023 Paris ruling as finding the tribunal lacked jurisdiction (upholding Malaysia's challenge to the partial award) with annulment of the final award only implied at that date. |
| disputed | `tiran-sanafir` | Al Jazeera dates the return to Egypt to "the landmark 1978 Camp David peace treaty" (the record says the 1979 peace treaty) and says the islands were "under the sovereignty of Egypt since 1950", while the record calls them Saudi islands under temporary Egyptian administration. |
| disputed | `mayotte` | Université de Montpellier interview says "nearly 60% of housing was reportedly damaged or completely destroyed" — damaged or destroyed, which is weaker than the record's "destroyed most of its homes". |
| disputed | `kurils` | Al Jazeera (22 Mar 2023) specifies the 2023 Bastion deployment was on Paramushir, a northern Kuril island that "Japan does not claim" — i.e. not on the disputed southern islands. |
| disputed | `south-sandwich` | Hansard (17 Mar 1983) describes the Thule installation as "a meteorological station set up illegally by Argentina in 1976" rather than a naval station, and says the personnel were removed in June 1982 while the buildings were destroyed later (after December 1982). |
| disputed | `paracels` | AMTI (19 Mar 2026) dates the start of major dredging at Antelope Reef to October 2025, with preliminary construction beginning in early 2026 — the record says China "began building" in 2026. |
| disputed | `isla-aves` | The Atlas Caraïbe study (undated) describes Dominica, Saint Vincent, Saint Lucia, Saint Kitts & Nevis and Antigua & Barbuda as still disputing Venezuela's sovereignty over Aves and its EEZ entitlement, whereas the record says the disputes have been resolved (control field and "settled" status may rest on later developments not found in the sources read). |
| disputed | `senkaku` | BBC says the islands "were returned to Japan in 1971 under the Okinawa reversion deal" and EIA dates the Okinawa Reversion Agreement to 1971; the record says the US handed them to Japan in 1972 (the agreement was signed in 1971). |
| disputed | `abu-musa` | The UAE foreign ministry published the Canada–UAE joint statement on 28 October 2026 (visit of 26–27 October), not 29 October; its wording is a call "for an end to the occupation of the three islands of the UAE" rather than an explicit act of recognition. |
| disputed | `tunbs` | The UAE foreign ministry published the Canada–UAE joint statement on 28 October 2026 (visit of 26–27 October), not 29 October; its wording is a call "for an end to the occupation of the three islands of the UAE" rather than an explicit act of recognition. |
| disputed | `serranilla` | The Atlas Caraïbe study lists the other claimants of Serranilla as Jamaica, Nicaragua and the United States; the record names Honduras and the United States. |
| disputed | `hans-island` | Global Affairs Canada and the Library of Congress date the agreement's signature to 14 June 2022, not 11 June 2022; the Library of Congress says the split gives roughly 60% to Denmark rather than an exact half. |
| disputed | `dokdo` | BBC describes the group as "two main islands and about 30 smaller rocks", not 89 rocks; BBC also notes North Korea claims the islands too. |
| disputed | `perejil` | The Irish Times puts Perejil "5 km from the Spanish north African enclave of Ceuta" (the record says about 6 km from Spain). Real Instituto Elcano treats Perejil as a "cuestionado islote" outside the set of Spanish sovereign territories claimed by Morocco. |
| disputed | `vukovar-island` | Daban (Studia Europejskie 4/2025) states that both islands "have been under Serbian control since the early 1990s", with Croatia claiming them — the record lists Croatia (HRV) as the controlling state. |
| disputed | `sarengrad-island` | Daban (Studia Europejskie 4/2025) states that both islands "have been under Serbian control since the early 1990s", with Croatia claiming them — the record lists Croatia (HRV) as the controlling state. |
| disputed | `lawa` | Sovereign Limits says France and Suriname agreed an updated delimitation of the Maroni and Lawa in 2021 and that the remaining dispute concerns the area between the Litani (France's line) and the Marowini (Suriname's line) — the record describes the Maroni as a whole as "the disputed border". |
| nuclear-sites | `site:fordow` | World Nuclear Association gives the distance as "about 20 km north of Qom", not about 30 km. The Arms Control Association says "Fordow was not targeted in the initial strikes and the IAEA stated on June 16 that there is no damage visible at Fordow", which sits uneasily with Israeli attacks on 13 and 16 June. |
| nuclear-sites | `site:arak` | World Nuclear Association dates the disabling to January 2016 ("The core of the Arak heavy water reactor was removed in January 2016 and concrete was poured into the calandria"), not 2015; the JCPOA commitment was made in 2015. |
| nuclear-sites | `site:barc` | World Nuclear Association gives a different founding year: "The Atomic Energy Establishment was set up at Trombay, near Mumbai, in 1957 and renamed as Bhabha Atomic Research Centre (BARC) ten years later." BARC's own page says January 1954. |
| nuclear-sites | `site:bikini` | Sources read give 23 detonations at Bikini in total (1946–1958); the record's wording (the fourth detonation plus "22 or 23 further tests") implies 23 or 24. |
| nuclear-sites | `site:enewetak` | The Institute for Energy and Environmental Research (Makhijani, 2025) counts 44 tests at Enewetak, not 43: "Marshall Islands, at Enewetak Atoll (44) and Bikini". |
| nuclear-sites | `site:semipalatinsk` | The test count differs by source: RFE/RL says "at least 468", while the Carnegie Endowment says "456 in all" (456 is the figure most often cited). |
| nuclear-sites | `site:la-hague` | The share is larger than "nearly half" on World Nuclear Association figures: La Hague 1700 t/yr out of a light-water-fuel total of about 2100 t/yr (about 2900 t/yr once Rokkasho's 800 t/yr is counted), i.e. roughly 60–80%. |
| nuclear-sites | `site:al-kibar` | No source read gives 27 tonnes. Al Jazeera (2 September 2026) reports the IAEA confirmed "the presence of around 73 tonnes of natural uranium metal"; earlier reports said "several tons"/"a few tonnes". |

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
| choke_bilateral | `choke:bab-al-mandab` | oilFlowMbd 8.7 for 2023 (see discrepancy); That the Houthis took Yemen's ENTIRE coastline in September 2026 (sources read confirm Mokha, Perim and the Hanish islands only); 'between Perim Island and the African shore' as the place of the 29 km measurement; Eritrea and Djibouti as border states not stated in pages read |
| choke_bilateral | `choke:bosphorus` | The exact figure 0.7 km (EIA says only 'less than half a nautical mile'); Grain-export role and 'no maritime alternative for grain' not stated in the pages read |
| choke_bilateral | `choke:cape-of-good-hope` | oilFlowMbd 5.8 for 2023 (see discrepancy); Insurance burden specifically |
| choke_bilateral | `choke:danish-straits` | oilFlowMbd 3 for 2023 (see discrepancy); Alternatives (Russian overland pipelines toward China and Europe, Black Sea ports) not stated in pages read |
| choke_bilateral | `choke:gibraltar` | Width of around 14 km at the narrowest (no acceptable source could be fetched); Mediterranean's only Atlantic entrance / Suez as other outlet; Explicit description of a long-standing Spain–UK sovereignty dispute (Spanish foreign ministry page returned 504) |
| choke_bilateral | `choke:hormuz` | The specific date 21 October 2026 for the Iranian statement (sources read give the same position on 11 August, 4 October and 7 October 2026); oilFlowMbd 20.9 as a 2023 figure (see discrepancy); UAE listed as a border state and the name 'Habshan' for the UAE pipeline are not stated in the pages read (EIA describes a UAE pipeline to Fujairah and locates the strait between Oman and Iran) |
| choke_bilateral | `choke:malacca` | oilFlowMbd 23.7 for 2023 (see discrepancy); The term 'Malacca dilemma' and Japan/South Korea as principal dependants are not stated in the pages read |
| choke_bilateral | `choke:panama` | oilFlowMbd 1.5 for 2023 (see discrepancy); '82 km' stated in kilometres (CFR says fifty-one miles; EIA says 50 miles; Al Jazeera says 80km); Explicit El Niño attribution of the 2023–2024 drought and grain exports are not stated in the pages quoted |
| choke_bilateral | `choke:suez` | oilFlowMbd 5.5 for 2023 (see discrepancy); 'parts of it widened to allow two-way transit' not stated in the pages read |
| choke_bilateral | `choke:taiwan-strait` | A specific 'share of global container trade' figure is not given in the pages read (CSIS gives trade values, not a container share) |
| choke_bilateral | `choke:turkish-caspian` | Explicit statement that the corridor bypasses Iran; Suez named as the maritime alternative |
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
