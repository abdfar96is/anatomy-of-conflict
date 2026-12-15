// The Pipelines lens's card. Loaded with its lens (React.lazy in Legend.tsx), so it is not in the first script.

import type { CSSProperties } from 'react';
import { atlas } from '../../app/store';
import { FUELS, FUEL_LABEL, PIPE_STATUS, STATUS_LABEL, capacityClass, isHalted, systemName } from '../../data/energy';
import { inYear } from '../../data/power';
import { Picto } from '../../ui/Picto';
import { useEnergy } from '../pipelines/useEnergy';
import { PIPE_DASH, PIPE_DOTS, PIPE_W, fuelVar, lngColor, visibleFields, visibleLng, visiblePipes } from './engine/scene';
import { About, Chip, Chips, ConflictsChip, FieldDot, Glyph, KeyRow, Keys, LineGlyph, Note, Sec, TimelineNote, type Ctx } from './Legend';

/** A short pipe as the map draws it zoomed in: rim, body, light core (and a soft glow for the sourced lines). */
function TubeGlyph({ color, dash = '', glow = false }: { color: string; dash?: string; glow?: boolean }) {
  const line = (stroke: string, width: number, extra: CSSProperties = {}) =>
    <line x1="4" y1="5" x2="22" y2="5" style={{ stroke, strokeWidth: width, strokeLinecap: dash ? 'butt' : 'round', strokeDasharray: dash || undefined, ...extra }} />;
  return (
    <svg className="glyph line" width="26" height="10" viewBox="0 0 26 10" aria-hidden="true">
      {glow ? line('var(--sel)', 8, { opacity: 0.5 }) : null}
      {line(`color-mix(in srgb, ${color} 45%, black)`, 5.6)}{line(color, 4)}{line(`color-mix(in srgb, ${color} 40%, white)`, 1.2, { opacity: 0.9 })}
    </svg>
  );
}

/** The pipelines card: a component of its own, since it loads the data on first use. */
export default function PipelinesCard({ DB, S, P, T: { t, pick: L, fmt, lang } }: Ctx) {
  const { E, failed } = useEnergy();
  if (!E) return <Note text={failed ? t('pp.failed') : t('pp.loading')} />;
  const f = S.filters;
  const shown = visiblePipes(E, S), lng = visibleLng(E, S), fields = visibleFields(E, S);
  const allFields = visibleFields(E, { ...S, filters: { ...f, pipeFields: true } });
  const fieldsOf = (fuel: string) => fields.filter((x) => x.fuel === fuel).length;
  // counts under the other filter, so each chip says what turning it on would add
  const sourced = (p: (typeof E.pipes)[number]) => (!f.pipeStrategic || E.noteOf.has(p.system)) && inYear(S, p.year);
  const byStatus = E.pipes.filter((p) => !isHalted(p) && f.pipeFuels.has(p.fuel) && sourced(p));
  const byFuel = E.pipes.filter((p) => (isHalted(p) ? f.pipeHalted : f.pipeStatus === 'all' || p.status === f.pipeStatus) && sourced(p));
  const halted = E.pipes.filter((p) => isHalted(p) && f.pipeFuels.has(p.fuel) && sourced(p));
  const undated = E.pipes.filter((p) => !p.year && f.pipeFuels.has(p.fuel)).length + (f.pipeFields ? E.fields.filter((x) => !x.start).length : 0);
  const fuels = FUELS.map((id) => (
    <Chip key={id} act="toggle" k="pipeFuels" val={id} pressed={f.pipeFuels.has(id)} label={L(FUEL_LABEL[id])} n={byFuel.filter((p) => p.fuel === id).length}
      lead={<TubeGlyph color={fuelVar(id)} />} onClick={() => atlas.toggleInSet('pipeFuels', id)} />
  ));
  const statuses = (['all', ...PIPE_STATUS] as const).map((id) => (
    <Chip key={id} act="set" k="pipeStatus" val={id} pressed={f.pipeStatus === id} label={id === 'all' ? t('pp.all') : L(STATUS_LABEL[id])}
      n={id === 'all' ? byStatus.length : byStatus.filter((p) => p.status === id).length}
      lead={id === 'all' ? undefined : <LineGlyph color="var(--fg-2)" width={2} dash={id === 'construction' ? PIPE_DASH.join(' ') : ''} />}
      onClick={() => atlas.setFilter('pipeStatus', id)} />
  ));
  const km = shown.reduce((a, p) => a + (p.km ?? 0), 0);
  const haltedVar = 'color-mix(in srgb, var(--cat-1) 35%, var(--fg-3))';
  const weights = [4, 3, 2, 1, 0].map((cls) => (
    <KeyRow key={cls} lead={<LineGlyph color="var(--fg-2)" width={PIPE_W[cls]! * 1.3} round />} label={t('pp.w' + cls)} n={shown.filter((p) => capacityClass(p.boe) === cls).length} />
  ));
  // one row per sourced system, opening its largest segment (a halted one turns its layer on)
  const notes = E.meta.notes.map((n) => {
    const segs = n.pipelines.flatMap((name) => E.bySystem.get(name) ?? []);
    const top = segs.reduce<(typeof segs)[number] | undefined>((a, b) => (!a || (b.km ?? 0) > (a.km ?? 0) ? b : a), undefined);
    if (!top) return null;
    return (
      <li key={n.pipelines[0]}><button type="button" className="bd-change pp-note" onClick={() => {
        atlas.set({ lens: 'pipelines' });
        if (isHalted(top) && !atlas.get().filters.pipeHalted) atlas.setFilter('pipeHalted', true);
        atlas.select('pipeline', top.id, { fly: true });
      }}>
        <svg className="glyph line" width="18" height="10" viewBox="0 0 18 10" aria-hidden="true">
          <line x1="2" y1="5" x2="16" y2="5" style={{ stroke: fuelVar(top.fuel), strokeWidth: 3, strokeLinecap: 'round', strokeDasharray: isHalted(top) ? '0.1 4.5' : undefined }} />
        </svg>
        <span>{systemName(E, top.system, lang)}</span>
      </button></li>
    );
  });
  return (
    <>
      <Sec k="pp.fuel"><Chips label={t('pp.fuel')}>{fuels}</Chips></Sec>
      <Sec k="pp.status"><Chips label={t('pp.status')}>{statuses}</Chips></Sec>
      <Sec k="pp.show">
        <Chips label={t('pp.show')}>
          <Chip act="layer" k="pipeLng" pressed={f.pipeLng} label={t('pp.lng')} n={lng.length || undefined} lead={<Glyph shape="triangle" color={lngColor(P)} size={12} />}
            onClick={() => atlas.setFilter('pipeLng', !f.pipeLng)} />
          <Chip act="layer" k="pipeFields" pressed={f.pipeFields} label={t('pp.fields')} n={allFields.length || undefined}
            lead={<Picto id="barrel" color="var(--cat-4)" size={14} />} onClick={() => atlas.setFilter('pipeFields', !f.pipeFields)} />
          <Chip act="layer" k="pipeHalted" pressed={f.pipeHalted} label={t('pp.halted')} n={halted.length}
            lead={<LineGlyph color={haltedVar} width={2.4} dash={PIPE_DOTS.join(' ')} round />} onClick={() => atlas.setFilter('pipeHalted', !f.pipeHalted)} />
          <Chip act="layer" k="pipeStrategic" pressed={f.pipeStrategic} label={t('pp.strategic')} n={E.meta.notes.length}
            onClick={() => atlas.setFilter('pipeStrategic', !f.pipeStrategic)} />
          <ConflictsChip DB={DB} S={S} />
        </Chips>
      </Sec>
      <Sec k="pp.weight">
        <Keys>{weights}</Keys>
        <Keys>
          <KeyRow lead={<LineGlyph color="var(--fg-2)" width={2} dash={PIPE_DASH.join(' ')} />} label={t('pp.dashed')} />
          {f.pipeHalted ? <KeyRow lead={<LineGlyph color={haltedVar} width={2.4} dash={PIPE_DOTS.join(' ')} round />} label={t('pp.dotted')} n={shown.filter(isHalted).length} /> : null}
          <KeyRow lead={<TubeGlyph color="var(--cat-4)" glow />} label={t('pp.cased')} />
          <KeyRow lead={<TubeGlyph color="var(--cat-1)" />} label={t('pp.tube')} />
          {fields.length ? <>
            <KeyRow lead={<FieldDot colors={['var(--cat-4)']} />} label={t('pp.fieldOil')} n={fieldsOf('oil')} />
            <KeyRow lead={<FieldDot colors={['var(--cat-1)']} />} label={t('pp.fieldGas')} n={fieldsOf('gas')} />
            <KeyRow lead={<FieldDot colors={['var(--cat-4)', 'var(--cat-1)']} />} label={t('pp.fieldBoth')} n={fieldsOf('oilgas')} />
            <KeyRow lead={<span className="sizes" aria-hidden="true"><FieldDot colors={['var(--fg-3)']} r={2} /><FieldDot colors={['var(--fg-3)']} r={5} /></span>} label={t('pp.fieldSize')} />
            <KeyRow lead={<span className="sizes" aria-hidden="true"><Picto id="barrel" color="var(--cat-4)" size={15} /><Picto id="flame" color="var(--cat-1)" size={15} /></span>} label={t('pp.fieldPicto')} />
          </> : null}
          {f.pipeLng && f.pipeFuels.has('gas') ? <>
            <KeyRow lead={<Glyph shape="triangle" color={lngColor(P)} />} label={t('pp.lngExport')} n={lng.filter((x) => x.type === 'export' && x.status === 'operating').length} />
            <KeyRow lead={<Glyph shape="square" color={lngColor(P)} />} label={t('pp.lngImport')} n={lng.filter((x) => x.type === 'import' && x.status === 'operating').length} />
            <KeyRow lead={<Glyph shape="dashed" color={lngColor(P)} />} label={t('pp.lngBuilding')} n={lng.filter((x) => x.status === 'construction').length} />
          </> : null}
        </Keys>
        <p className="lc-note">{t('pp.total', { n: fmt.num(shown.length), km: fmt.num(Math.round(km / 1000) * 1000) })}</p>
      </Sec>
      <Sec k="pp.notes"><ul className="bd-changes">{notes}</ul></Sec>
      <TimelineNote S={S} undated={undated} caveat={t('pp.tl.caveat')} />
      <About notes={[t('pp.note'), fields.length > 0 && t('pp.fieldsNote'), f.pipeHalted && t('pp.haltedNote')]} />
    </>
  );
}
