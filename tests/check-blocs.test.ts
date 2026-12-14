// The monthly check of the bloc memberships against Wikidata, and of the ICC against the UN treaty page
// (scripts/check-blocs.ts): the comparisons and the report, without the network. The known differences file is read as committed.
import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { KNOWN, compareBloc, compareUntc, entryIntoForce, nameResolver, parseUntc, query, report, untcDate, type Bloc, type Known, type WdRow } from '../scripts/check-blocs';

const bloc = (spells: Bloc['spells'], over: Partial<Bloc> = {}): Bloc => ({ id: 'x', en: 'X', wikidata: 'Q1', spells, ...over });
const row = (iso: string, start: number | null = null, end: number | null = null): WdRow => ({ org: 'Q1', iso, start, end });

describe('the comparison', () => {
  test('a member on one side only, and a different year of joining', () => {
    const b = bloc([{ iso: 'FRA', from: '1949-04-04' }, { iso: 'DEU', from: '1955-05-09' }, { iso: 'SWE', from: '2024-03-07' }]);
    expect(compareBloc(b, [row('FRA', 1949), row('DEU', 1954), row('FIN', 2023)], '2026-12-14')).toEqual(['only-file SWE', 'only-wikidata FIN', 'start DEU 1955/1954']);
  });

  test('a state that left: gone on both sides is no difference; gone on one side only is', () => {
    const b = bloc([{ iso: 'GBR', from: '1973', to: '2020-01-31' }, { iso: 'QAT', from: '1961', to: '2019' }]);
    expect(compareBloc(b, [row('GBR', 1973, 2020), row('QAT', 1961)], '2026-12-14')).toEqual(['only-wikidata QAT']);
  });

  test('a suspension does not count as joining: the start is that of the unbroken run', () => {
    const b = bloc([
      { iso: 'SYR', from: '1945', to: '2011-11-16' }, { iso: 'SYR', from: '2011-11-16', to: '2023-05-07', status: 'suspended' }, { iso: 'SYR', from: '2023-05-07' },
    ]);
    expect(compareBloc(b, [row('SYR', 1945)], '2026-12-14')).toEqual([]);
  });

  test('no year in Wikidata is no difference; a year in Wikidata only is a hint; an invited state is not compared', () => {
    const b = bloc([{ iso: 'JPN' }, { iso: 'KOR', from: '1989' }, { iso: 'SAU', status: 'invited' }]);
    expect(compareBloc(b, [row('JPN', 1987), row('KOR')], '2026-12-14')).toEqual(['start JPN -/1987']);
  });

  test('the Soviet Union is read as Russia; a dissolved bloc is compared on all its members, without dates', () => {
    const b = bloc([{ iso: 'RUS', from: '1955', to: '1991' }, { iso: 'POL', from: '1955', to: '1991' }], { validTo: '1991-07' });
    expect(compareBloc(b, [row('SUN', 1955, 1991), row('POL', 1956, 1991), row('DDR', 1956, 1990)], '2026-12-14')).toEqual(['only-wikidata DDR']);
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

describe('the ICC against the UN treaty page', () => {
  // the page's two tables as it writes them: the participants' grid, and end note 1's notices of withdrawal
  const page = `<table id="ctl00_x_tblgrid" class="table"><tr class="thead-one"><td>Participant<br></td><td>Signature<br></td><td>Ratification<br></td></tr>
<tr><td>France<br></td><td>18 Jul\t 1998 <br></td><td> 9 Jun\t 2000 <br></td></tr>
<tr><td><A href='#x'>Niger</A><br></td><td>17 Jul\t 1998 <br></td><td>11 Apr\t 2002 <br></td></tr>
<tr><td>Ukraine<br></td><td>20 Jan\t 2000 <br></td><td>25 Oct\t 2024 <br></td></tr>
<tr><td>Burundi<br></td><td>13 Jan\t 1999 <br></td><td>21 Sep\t 2004 <br></td></tr>
<tr><td>Hungary 5<br></td><td>15 Jan\t 1999 <br></td><td>30 Nov\t 2001 <br></td></tr>
<tr><td>United States of America 2<br></td><td>31 Dec\t 2000 <br></td><td>&nbsp;</td></tr></table>
<p>notified the Secretary-General of their decision to withdraw from the Rome Statute of the International Criminal Court:</p>
<table class='t'><tr style='display:none;'><td>4</td></tr><tr class='thead-one'><td>Participant:</td><td>Date of notification:</td><td>Date of effect:</td><td>Depositary Notification:<br></td></tr>
<tr><td>Burundi</td><td>27 Oct 2016</td><td>27 Oct 2017</td><td>C.N.805.2016</td></tr>
<tr><td>Hungary *</td><td>2 June 2025</td><td>(Withdrawn)</td><td>C.N.225.2025</td></tr>
<tr><td>Niger</td><td>18 June 2026</td><td>18 June 2027</td><td>C.N.251.2026</td></tr></table>`;
  const isoOf = nameResolver([{ iso3: 'FRA', name: 'France' }, { iso3: 'NER', name: 'Niger' }, { iso3: 'UKR', name: 'Ukraine' }, { iso3: 'BDI', name: 'Burundi' }, { iso3: 'HUN', name: 'Hungary' }, { iso3: 'USA', name: 'United States of America' }]);
  const icc = (ner: Bloc['spells']): Bloc => ({ id: 'icc', en: 'ICC', spells: [
    { iso: 'FRA', from: '2002-07-01' }, { iso: 'UKR', from: '2025-01-01' },
    { iso: 'BDI', from: '2004-12-01', to: '2016-10-27' }, { iso: 'BDI', from: '2016-10-27', to: '2017-10-27', status: 'withdrawing' },
    { iso: 'HUN', from: '2002-07-01', to: '2025-06-02' }, { iso: 'HUN', from: '2025-06-02', to: '2026-05-29', status: 'withdrawing' }, { iso: 'HUN', from: '2026-05-29' },
    ...ner,
  ] });
  const ner = [{ iso: 'NER', from: '2002-07-01', to: '2026-06-18' }, { iso: 'NER', from: '2026-06-18', to: '2027-06-18', status: 'withdrawing' }];

  test('dates as the page writes them, and the day the Statute enters into force (article 126)', () => {
    expect([untcDate('10 Feb\t 2003 a'), untcDate('17 March 2018'), untcDate(' 7 Oct\t 1998 '), untcDate('(Withdrawn)')]).toEqual(['2003-02-10', '2018-03-17', '1998-10-07', null]);
    expect(['2000-06-09', '2002-04-11', '2002-04-12', '2003-02-10', '2024-10-25', '2015-01-02'].map(entryIntoForce))
      .toEqual(['2002-07-01', '2002-07-01', '2002-07-01', '2003-05-01', '2025-01-01', '2015-04-01']);
  });

  test('the two tables read: deposits, and notices with their day of effect or none when taken back', () => {
    const u = parseUntc(page);
    expect([...u.deposits]).toEqual([['France', '2000-06-09'], ['Niger', '2002-04-11'], ['Ukraine', '2024-10-25'], ['Burundi', '2004-09-21'], ['Hungary', '2001-11-30']]);
    expect(u.notices).toEqual([
      { name: 'Burundi', notice: '2016-10-27', effect: '2017-10-27' },
      { name: 'Hungary', notice: '2025-06-02', effect: null },
      { name: 'Niger', notice: '2026-06-18', effect: '2027-06-18' },
    ]);
  });

  test('the file agrees: no line, before the notice runs out and after', () => {
    const u = parseUntc(page);
    expect(compareUntc(icc(ner), u, isoOf, '2026-12-14')).toEqual([]);
    expect(compareUntc(icc(ner), u, isoOf, '2027-06-18')).toEqual([]);
  });

  test('a running notice missing, or without its day of effect, and a party on one side only', () => {
    const u = parseUntc(page);
    expect(compareUntc(icc([{ iso: 'NER', from: '2002-07-01' }]), u, isoOf, '2026-12-14')).toEqual(['notice NER -/2026-06-18>2027-06-18']);
    const open = [ner[0]!, { iso: 'NER', from: '2026-06-18', status: 'withdrawing' }];
    expect(compareUntc(icc(open), u, isoOf, '2026-12-14')).toEqual(['notice NER 2026-06-18>-/2026-06-18>2027-06-18']);
    // the day passed and the file still holds it
    expect(compareUntc(icc(open), u, isoOf, '2027-07-01')).toEqual(['only-file NER']);
    // Ukraine missing, a wrong day of entry into force, and a name the atlas cannot place
    const b = icc(ner); b.spells = b.spells.filter((s) => s.iso !== 'UKR').map((s) => (s.iso === 'FRA' ? { ...s, from: '2002-01-01' } : s));
    const v = parseUntc(page.replace('<tr><td>France', '<tr><td>Atlantis<br></td><td></td><td>1 Jan 2020</td></tr><tr><td>France'));
    expect(compareUntc(b, v, isoOf, '2026-12-14')).toEqual(['only-un UKR', 'start FRA 2002-01-01/2002-07-01', 'unknown-name Atlantis']);
  });
});
