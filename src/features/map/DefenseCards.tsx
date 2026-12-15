// The Defense spending and Defense industries lens cards. Loaded with their lens (React.lazy in Legend.tsx), so neither
// is in the first script.

import { useState } from 'react';
import { atlas } from '../../app/store';
import { ARMS_BREAKS, armsClass, armsCounts, type ArmsCompany } from '../../data/arms';
import { fetchArms, useArms } from '../arms/useArms';
import { HUBS_SHOWN, MIL_BREAKS, armsFill, milClass, milCounts, milFill, milValue } from './engine/scene';
import { About, Caveat, Chip, Chips, KeyRow, Keys, MoreNote, Note, Sec, Sw, type Ctx } from './Legend';

/**
 * The Defense spending lens: each state's class in the measure picked, for its latest published figure
 * (curated/military.json). The figures are the latest ones whatever year the timeline is on, and the card says so.
 */
export function DefenseCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const m = S.filters.milMeasure, br = MIL_BREAKS[m], counts = milCounts(DB, m), mil = DB.military;
  const lab = (v: number) => (m === 'usd' ? fmt.gdp(v / 1e6) : fmt.pct(v));
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: lab(br[0]!) }) : i === br.length ? t('map.ml.over', { v: lab(br[i - 1]!) }) : t('map.ml.range', { a: lab(br[i - 1]!), b: lab(br[i]!) }));
  const top = [...DB.countries.values()].filter((c) => milValue(c, m) != null).sort((a, b) => milValue(b, m)! - milValue(a, m)!).slice(0, HUBS_SHOWN);
  const max = top.length ? milValue(top[0], m)! : 1;
  return (
    <div data-k="ml-state">
      <Sec k="map.ml.measure">
        <Chips label={t('map.ml.measure')}>
          {(['usd', 'gdp'] as const).map((x) => <Chip key={x} act="set" k="milMeasure" val={x} pressed={m === x} label={t('map.ml.m.' + x)} onClick={() => atlas.setFilter('milMeasure', x)} />)}
        </Chips>
      </Sec>
      <Sec k="map.ml.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={milFill(P, i, m)} cls="sw-land" />} label={range(i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.ml.noneKey')} />
        </Keys>
      </Sec>
      <Sec k={'map.ml.top.' + m}>
        <ol className="lc-hubs lc-hubs-wide">
          {top.map((c) => {
            const v = milValue(c, m)!, sel = S.selection?.kind === 'country' && S.selection.id === c.iso3;
            return (
              <li key={c.iso3}>
                <button type="button" className="lc-hub" data-country={c.iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', c.iso3)}>
                  <span className="lc-hub-n">{Lk(c, 'name') || c.iso3}</span>
                  <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(v / max) * 100}%` }}><i style={{ flexGrow: 1, background: milFill(P, milClass(v, m), m) }} /></span></span>
                  <span className="num lc-hub-v">{m === 'usd' ? fmt.gdp(v / 1e6) : fmt.pct(v, 1)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </Sec>
      <MoreNote text={t('map.ml.note', { y: mil.world.y, w: fmt.gdp(mil.world.usd / 1e6) })} more={L(mil.note)} />
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="ml-today">{t('map.ml.today')}</p> : null}
      <p className="lc-note" data-k="ml-source"><a className="lc-link" href={m === 'usd' ? mil.url : mil.urlGdp} target="_blank" rel="noreferrer">{L(mil.source)}</a></p>
    </div>
  );
}

/** How many companies the Defense industries card lists before "show all". */
export const ARMS_SHOWN = 10;
/**
 * The Defense industries lens: the states SIPRI's Top 100 arms companies are headquartered in, coloured by the sum of
 * those companies' arms revenues (a sum worked out here and labelled so), and the list itself as SIPRI publishes it for
 * one year (curated/arms.json, loaded on demand). With a state selected the list is that state's companies.
 */
export function ArmsCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const { A, failed } = useArms();
  const [all, setAll] = useState(false);
  if (!A) {
    return failed
      ? <div data-k="ar-state" data-state="failed"><Note text={t('map.ar.failed')} /><button type="button" className="btn ghost" data-act="ar-retry" onClick={fetchArms}>{t('map.ar.retry')}</button></div>
      : <div data-k="ar-state" data-state="loading"><Note text={t('map.ar.loading')} /></div>;
  }
  const y = A.meta.year, counts = armsCounts(A), br = ARMS_BREAKS;
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: fmt.gdp(br[0]) }) : i === br.length ? t('map.ml.over', { v: fmt.gdp(br[i - 1]!) }) : t('map.ml.range', { a: fmt.gdp(br[i - 1]!), b: fmt.gdp(br[i]!) }));
  const max = A.states[0]?.arms ?? 1;
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' ? A.byState.get(S.selection.id) ?? null : null;
  const pickedNone = S.selection?.kind === 'country' && !picked && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const list = picked ? picked.companies : A.companies, shown = picked || all ? list : list.slice(0, ARMS_SHOWN);
  const letters = [...new Set(shown.flatMap((c) => c.notes ?? []))].filter((n) => A.meta.notes[n]).sort();
  const where = (c: ArmsCompany) => (c.iso ? name(c.iso) : L(A.meta.multi));
  return (
    <div data-k="ar-state" data-state="ready" data-year={y}>
      <Sec k="map.ar.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={armsFill(P, i)} cls="sw-land" />} label={range(i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.ar.noneKey')} />
        </Keys>
      </Sec>
      <Sec k="map.ar.states">
        <ol className="lc-hubs lc-hubs-wide" data-k="ar-states">
          {A.states.map((s) => {
            const sel = picked?.iso === s.iso;
            return (
              <li key={s.iso}>
                <button type="button" className="lc-hub" data-country={s.iso} aria-pressed={sel} title={t('map.ar.nCompanies', { n: fmt.num(s.companies.length) })} onClick={() => atlas.select(sel ? null : 'country', s.iso)}>
                  <span className="lc-hub-n">{name(s.iso)}</span>
                  <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(s.arms / max) * 100}%` }}><i style={{ flexGrow: 1, background: armsFill(P, armsClass(s.arms)) }} /></span></span>
                  <span className="num lc-hub-v">{fmt.gdp(s.arms)}</span>
                </button>
              </li>
            );
          })}
        </ol>
        {A.multi.length ? <p className="lc-note" data-k="ar-multi">{t('map.ar.multi', { n: fmt.num(A.multi.length), v: fmt.gdp(A.multi.reduce((n, c) => n + c.arms, 0)), list: A.multi.map((c) => c.name).join(t('map.sep')) })}</p> : null}
        <Note text={t('map.ar.computed')} />
      </Sec>
      <Sec k="map.ar.companies" label={picked ? t('map.ar.companiesOf', { name: name(picked.iso) }) : t('map.ar.companies', { y })}>
        {pickedNone ? <p className="lc-note lc-picked" role="status" data-k="ar-none">{t('map.ar.noneOf', { name: name(pickedNone), y })}</p> : null}
        <ol className="lc-arms" data-k="ar-companies">
          {shown.map((c) => (
            <li key={c.rank} data-rank={c.rank}>
              <span className="num lc-arms-r">{fmt.num(c.rank)}</span>
              <span className="lc-arms-n"><bdi dir="ltr">{c.name}</bdi>{c.notes?.length ? <sup title={c.notes.map((n) => L(A.meta.notes[n])).join(' ')}>{c.notes.join(' ')}</sup> : null}{picked ? null : <span className="lc-arms-s">{where(c)}</span>}</span>
              <span className="num lc-arms-v">{fmt.gdp(c.arms)}</span>
            </li>
          ))}
        </ol>
        {!picked && list.length > ARMS_SHOWN ? <button type="button" className="lc-link lc-more" data-act="ar-all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('map.ar.fewer') : t('map.ar.all', { n: fmt.num(list.length) })}</button> : null}
        {letters.length ? <ul className="lc-arms-notes" data-k="ar-notes">{letters.map((n) => <li key={n}><sup>{n}</sup> {L(A.meta.notes[n])}</li>)}</ul> : null}
      </Sec>
      <MoreNote text={t('map.ar.note', { y, w: fmt.gdp(A.total) })} more={L(A.meta.note)} />
      <Caveat text={t('map.ar.hq')} />
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="ar-today">{t('map.ar.today', { y })}</p> : null}
      <About notes={[t('map.ar.about'), t('map.ar.terms')]} />
      <p className="lc-note" data-k="ar-source">
        <a className="lc-link" href={A.meta.url} target="_blank" rel="noreferrer">{L(A.meta.source)}</a>{' · '}
        <a className="lc-link" href={A.meta.termsUrl} target="_blank" rel="noreferrer">{t('map.ar.termsLink')}</a>
      </p>
    </div>
  );
}
