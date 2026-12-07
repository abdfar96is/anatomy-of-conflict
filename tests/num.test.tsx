import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { Legend } from '../src/features/map/Legend';
import '../src/i18n/core';
import { Num, isFigure } from '../src/ui/Num';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); });
const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const faces = (v: string) => {
  const { container } = render(<p><Num v={v} /></p>);
  return { num: [...container.querySelectorAll('.num')].map((x) => x.textContent), text: container.textContent };
};

describe('figures in the data face, words in the UI face', () => {
  test('a figure with no letters is in the data face whole', () => {
    expect(isFigure('27٪')).toBe(true);
    expect(isFigure('⁦31–34%⁩')).toBe(true);
    expect(faces('<1%').num).toEqual(['<1%']);
  });
  test('words keep the UI face; the figures among them keep the data face', () => {
    expect(faces('34.3 مليون')).toEqual({ num: ['34.3'], text: '34.3 مليون' });
    expect(faces('6 ديسمبر 2026')).toEqual({ num: ['6', '2026'], text: '6 ديسمبر 2026' });
    expect(faces('العاشرة أو بلا ترتيب').num).toEqual([]);
    expect(faces('10th or unranked').num).toEqual([]); // digits joined to letters stay text
  });
  test('a ramp whose ends are words sets them in the UI face', () => {
    atlas.set({ lens: 'resources', lang: 'ar' });
    withDb(<Legend />);
    const ends = document.querySelector('#legend .ramp-ends')!;
    expect(ends.textContent).toContain('العاشرة أو بلا ترتيب');
    expect(ends.querySelectorAll('.num')).toHaveLength(0);
  });
});
