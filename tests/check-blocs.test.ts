// The monthly check of the bloc memberships against Wikidata (scripts/check-blocs.ts): the comparison and the report,
// without the network. The known differences file is read as committed.
import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { KNOWN, compareBloc, query, report, type Bloc, type Known, type WdRow } from '../scripts/check-blocs';

const bloc = (spells: Bloc['spells'], over: Partial<Bloc> = {}): Bloc => ({ id: 'x', en: 'X', wikidata: 'Q1', spells, ...over });
const row = (iso: string, start: number | null = null, end: number | null = null): WdRow => ({ org: 'Q1', iso, start, end });

describe('the comparison', () => {
  test('a member on one side only, and a different year of joining', () => {
    const b = bloc([{ iso: 'FRA', from: '1949-04-04' }, { iso: 'DEU', from: '1955-05-09' }, { iso: 'SWE', from: '2024-03-07' }]);
    expect(compareBloc(b, [row('FRA', 1949), row('DEU', 1954), row('FIN', 2023)], 2026)).toEqual(['only-file SWE', 'only-wikidata FIN', 'start DEU 1955/1954']);
  });

  test('a state that left: gone on both sides is no difference; gone on one side only is', () => {
    const b = bloc([{ iso: 'GBR', from: '1973', to: '2020-01-31' }, { iso: 'QAT', from: '1961', to: '2019' }]);
    expect(compareBloc(b, [row('GBR', 1973, 2020), row('QAT', 1961)], 2026)).toEqual(['only-wikidata QAT']);
  });

  test('a suspension does not count as joining: the start is that of the unbroken run', () => {
    const b = bloc([
      { iso: 'SYR', from: '1945', to: '2011-11-16' }, { iso: 'SYR', from: '2011-11-16', to: '2023-05-07', status: 'suspended' }, { iso: 'SYR', from: '2023-05-07' },
    ]);
    expect(compareBloc(b, [row('SYR', 1945)], 2026)).toEqual([]);
  });

  test('no year in Wikidata is no difference; a year in Wikidata only is a hint; an invited state is not compared', () => {
    const b = bloc([{ iso: 'JPN' }, { iso: 'KOR', from: '1989' }, { iso: 'SAU', status: 'invited' }]);
    expect(compareBloc(b, [row('JPN', 1987), row('KOR')], 2026)).toEqual(['start JPN -/1987']);
  });

  test('the Soviet Union is read as Russia; a dissolved bloc is compared on all its members, without dates', () => {
    const b = bloc([{ iso: 'RUS', from: '1955', to: '1991' }, { iso: 'POL', from: '1955', to: '1991' }], { validTo: '1991-07' });
    expect(compareBloc(b, [row('SUN', 1955, 1991), row('POL', 1956, 1991), row('DDR', 1956, 1990)], 2026)).toEqual(['only-wikidata DDR']);
  });

  test('the query leaves out roles and deprecated statements, and reads the realms', () => {
    const q = query(['Q7184', 'Q458']);
    expect(q).toContain('VALUES ?org { wd:Q7184 wd:Q458 }');
    expect(q).toContain('FILTER NOT EXISTS { ?st pq:P2868 ?role }');
    expect(q).toContain('wikibase:DeprecatedRank');
    expect(q).toContain('(wd:Q29999 "NLD")');
  });
});

describe('the report', () => {
  const known: Known = { reviewed: '2026-12-14', note: '', known: { a: ['only-file FRA'], b: ['only-file USA'] } };
  const names = new Map([['a', 'Bloc A'], ['b', 'Bloc B']]);

  test('new differences first; known ones counted; known ones no longer seen listed', () => {
    const { md, nNew, nOld } = report(new Map([['a', ['only-file FRA', 'only-wikidata DEU']]]), known, names, '2027-01-09');
    expect([nNew, nOld]).toEqual([1, 1]);
    expect(md.indexOf('`only-wikidata DEU`')).toBeGreaterThan(md.indexOf('New since the last review (1)'));
    expect(md.indexOf('`only-wikidata DEU`')).toBeLessThan(md.indexOf('Already known (1'));
    expect(md).toContain('Bloc B (`b`): `only-file USA`');
  });

  test('nothing new: the workflow raises no alarm', () => {
    expect(report(new Map([['a', ['only-file FRA']], ['b', ['only-file USA']]]), known, names, '2027-01-09').nNew).toBe(0);
  });

  test('the committed list of known differences names only blocs of the file, in the shape the script writes', () => {
    const K = JSON.parse(fs.readFileSync(KNOWN, 'utf8')) as Known;
    expect(K.reviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const ids = new Set((JSON.parse(fs.readFileSync('public/data/blocs/memberships.json', 'utf8')) as { blocs: { id: string }[] }).blocs.map((b) => b.id));
    for (const [id, lines] of Object.entries(K.known)) {
      expect(ids.has(id), id).toBe(true);
      for (const l of lines) expect(l, id).toMatch(/^(only-wikidata [A-Z]{3}|only-file [A-Z]{3}|start [A-Z]{3} (\d{4}|-)\/\d{4})$/);
    }
  });
});
