# Daily update of the "recent developments" lists

Each conflict file shows a short dated list, "Recent developments" (أحدث التطوّرات): the `recent` array of the
conflict's record in `public/data/curated/conflicts/<region>.json`. The owner asked (2026-12-21) for this list to be
brought up to date every day, published with no review by a person, and at no cost to them.

## How it works

`.github/workflows/update-recent.yml` runs every day at 04:23 UTC on GitHub's free runners:

1. `scripts/update-recent.ts` reads the "Latest News" of each conflict's page on the Council on Foreign Relations
   [Global Conflict Tracker](https://www.cfr.org/global-conflict-tracker) (the table `CFR_PAGES` in the script; each
   page goes to one conflict only). Each item there has a date and sentences that cite the outlet they come from.
2. An item becomes an entry when it is newer than the conflict's newest entry and at most 14 days old; one entry per
   item (its first sentence), at most 3 per conflict per day.
3. The Gemini API (Google) rewords the sentence in neutral English and writes it in Arabic. The entry is dropped when a
   number changed, a language is missing, or the gate's rules fail. The source reads "Council on Foreign Relations,
   citing <outlet>" and links to the outlet's article when its domain has a class in `source_classes.json`, else to
   the CFR page.
4. A list keeps its 6 newest entries; older ones leave it.
5. `npm run check-recent -- HEAD` (`scripts/check-recent.ts`), the layout check, `npm run check-data` and `npm test`
   must pass; then the change is committed to `main`, which redeploys the site. Any failure stops the run with nothing
   published.

Conflicts with no CFR page of their own (frozen and political disputes, mostly) are not updated automatically.

## What the owner sets up once

The Gemini key is free (Google AI Studio's free tier, no card): create one at https://aistudio.google.com/apikey,
then add it to the repository as the Actions secret `GEMINI_API_KEY` (Settings → Secrets and variables → Actions →
New repository secret). Without it the workflow runs and writes nothing. Google may use what is sent on the free tier
to improve its products; only public news sentences are sent. `GEMINI_MODEL` (an Actions variable, optional) changes
the model; the default is `gemini-flash-latest`.

## Turning it off

Actions tab → "Daily recent developments" → "Disable workflow", or delete the secret.

## Changing the rules

The rules an entry must meet are in `scripts/check-recent.ts` (`entryProblems`, `KEEP`, `MAX_NEW`, `MAX_AGE_DAYS`) and
are used both by the script, to drop an entry, and by the workflow, to refuse a change. Change them there, with
`tests/check-recent.test.ts` and `tests/update-recent.test.ts`.
