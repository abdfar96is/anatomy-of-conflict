# Daily update of the "recent developments" lists

Each conflict file shows a short dated list, "Recent developments" (أحدث التطوّرات): the `recent` array of the
conflict's record in `public/data/curated/conflicts/<region>.json`. The owner asked (2026-12-21) for this list to be
brought up to date every day and published with no review by a person. A scheduled Claude session does the reading
and writing by following this page; `.github/workflows/daily-developments.yml` checks its pull request and merges it.

Because nobody reads the entries before they are public, the rules below are strict. When in doubt, add nothing:
a day with no new entry for a conflict is normal.

## What one run does

1. Start from the latest `main` (`git fetch origin main`, branch from `origin/main`). Take today's date from
   `date -u +%F`, not from memory.
2. For each conflict, look for events since its newest `recent` entry:
   - every day: conflicts whose `severity` is `war`, `armed-conflict`, `state-collapse` or `high-tension`;
   - on Mondays only: the others (`frozen`, `political`, `post-conflict`, `repression`).
3. Write the new entries (rules below), newest first, at the top of the conflict's `recent` list.
4. Run `npm ci`, then `npm run format-data`, `npm run check-recent`, `npm run check-data` and
   `npx vitest run tests/check-recent.test.ts tests/check-data.test.ts tests/curated.test.ts`. Fix what they report.
   If `check-recent` cannot be satisfied, drop the entry it objects to; never change the script or the workflow.
5. If there is no new entry at all, stop: no commit, no pull request.
6. Commit only the conflict files (and `source_classes.json` if a domain was added), push the session's branch, and
   open a pull request to `main` whose title is exactly `data: daily developments YYYY-MM-DD` (today's date). The
   body lists the entries added, by conflict, each with its link. The workflow merges it within a few minutes when
   its checks pass; do not merge it yourself and do not wait for the other CI jobs.
7. If the workflow run fails, read its log once, fix the entries and push again. If it fails a second time, leave
   the pull request open and say so in the session's last message.

## Where to read

Read the page itself in this session, every time; never write an entry from memory or from a search result's snippet.

- The conflict's page on the Council on Foreign Relations Global Conflict Tracker, where the record's `sources`
  lists one (`https://www.cfr.org/global-conflict-tracker/conflict/...`; `curl` reads it). Its "Latest News" items
  carry a date and name the outlet they cite: give the source as "Council on Foreign Relations, citing <outlet>".
- ReliefWeb (UN OCHA) country updates, for the humanitarian side. Its API needs an approved `appname`; when the
  owner has one it is written here: _none yet_. Without it, reach ReliefWeb pages through web search.
- A web search for the conflict's news of the last days, then the article itself, from outlets whose domain already
  has a class in `public/data/curated/source_classes.json` (news agencies, Al Jazeera, BBC, UN News, and so on).
  A new domain may be added there with its true class when it is an established outlet or an official body; never
  a blog, a social media post, a partisan outlet of one of the parties, or an aggregator.

## What an entry is

```json
{ "date": "2026-12-18", "ar": "…", "en": "…", "source": "Council on Foreign Relations, citing Al Jazeera", "url": "https://…" }
```

- An event that happened: a battle, strike, agreement, ruling, vote, declaration, displacement figure, sanction.
  Not a commentary, a forecast, an anniversary or a general situation report with no new fact.
- `date` is the day the event happened as the source states it (not the day of the article when they differ), within
  the last 14 days, and after the conflict's newest existing entry unless the event is plainly missing from the list.
- One sentence, two at most, 40 to 420 characters in each language, saying the same thing in Arabic and English.
  Arabic in the style of the existing entries (Modern Standard Arabic, names as Arabic media write them).
- Say who reports it: "X said", "according to Y". Numbers exactly as in the source; a claim by one party is
  attributed to that party. No adjectives of judgement, no blame the source does not state, nothing inferred.
- `source` names the publisher in English; `url` is the exact page read.
- One entry per event: do not add an event the list already has, even from another source. At most 3 new entries
  per conflict in a run; choose the ones that matter most to the conflict's course.
- Keep existing entries exactly as they are. Only when a list would exceed 6 entries, remove its oldest ones.
- Touch nothing else: not `status`, not `lastChecked`, not any other field or file.

## Turning it off

Pause or delete the scheduled task named "Daily recent developments" in Claude, or disable the workflow in the
repository's Actions tab (the session's pull requests then stay open for review instead of merging).
