// Asset code building and scheme checks (MF-21, 02 › Asset codes). No database needed.
import { describe, expect, it, vi } from 'vitest';
import {
  buildCode,
  codeSchemeSchema,
  DEFAULT_CODE_SCHEME,
  longestCodeLength,
  reserveCodeGroups,
  reserveCodes,
  yearPart,
} from '../src/services/codeService.js';

const PARTS = { campus: 'KAR', category: 'CHR', brand: 'ISK', colour: 'GRY', year: '26' };

function scheme(types, { separator = '-', numberLength = 5, text = 'MP' } = {}) {
  return {
    segments: types.map((type) => (type === 'text' ? { type, value: text } : { type })),
    separator,
    numberLength,
  };
}

describe('buildCode', () => {
  it('builds the default code MP-00001', () => {
    expect(buildCode(DEFAULT_CODE_SCHEME, 1)).toBe('MP-00001');
  });

  it('builds campus + category + number like the A1 preview', () => {
    expect(buildCode(scheme(['campus', 'category', 'number']), 124, PARTS)).toBe('KAR-CHR-00124');
  });

  it('builds every segment in the chosen order', () => {
    const all = scheme(['text', 'campus', 'category', 'brand', 'colour', 'number'], {
      text: 'METROPOLIA',
    });
    expect(buildCode(all, 1, PARTS)).toBe('METROPOLIA-KAR-CHR-ISK-GRY-00001');
  });

  it('uses the separator: / or none', () => {
    const types = ['campus', 'year', 'number'];
    expect(buildCode(scheme(types, { separator: '/' }), 7, PARTS)).toBe('KAR/26/00007');
    expect(buildCode(scheme(types, { separator: '' }), 7, PARTS)).toBe('KAR2600007');
  });

  it('pads the number to the number length (4–6)', () => {
    expect(buildCode(scheme(['number'], { numberLength: 4 }), 12)).toBe('0012');
    expect(buildCode(scheme(['number'], { numberLength: 6 }), 12)).toBe('000012');
  });

  it('leaves out brand and colour when the item has none', () => {
    const types = ['category', 'brand', 'colour', 'number'];
    expect(buildCode(scheme(types), 3, { category: 'TBL', brand: null })).toBe('TBL-00003');
  });

  it('fails when the campus or category is missing (a bug, not user input)', () => {
    expect(() => buildCode(scheme(['campus', 'number']), 1, {})).toThrow(
      expect.objectContaining({ code: 'CODE_PART_MISSING' }),
    );
  });
});

describe('yearPart', () => {
  it('uses the year in the app time zone', () => {
    // 31 Dec 2026 23:30 UTC is already 1 Jan 2027 in Helsinki.
    const date = new Date('2026-12-31T23:30:00Z');
    expect(yearPart(date, 'Europe/Helsinki')).toBe('27');
    expect(yearPart(date, 'UTC')).toBe('26');
  });
});

describe('codeSchemeSchema', () => {
  it('accepts the default scheme', () => {
    expect(codeSchemeSchema.parse(DEFAULT_CODE_SCHEME)).toEqual(DEFAULT_CODE_SCHEME);
  });

  it('saves fixed text in upper case and drops unknown fields', () => {
    const parsed = codeSchemeSchema.parse({
      segments: [
        { type: 'text', value: ' metropolia ' },
        { type: 'campus', value: 'x' },
        { type: 'number' },
      ],
      separator: '/',
      numberLength: 4,
      extra: true,
    });
    expect(parsed).toEqual({
      segments: [{ type: 'text', value: 'METROPOLIA' }, { type: 'campus' }, { type: 'number' }],
      separator: '/',
      numberLength: 4,
    });
  });

  it.each(['MP/26', 'A.B_C-1', 'metropolia'])('accepts the fixed text %s', (text) => {
    expect(codeSchemeSchema.safeParse(scheme(['text', 'number'], { text })).success).toBe(true);
  });

  it.each([
    ['no running number', scheme(['text', 'campus'])],
    ['two running numbers', scheme(['number', 'number'])],
    ['a segment twice', scheme(['campus', 'campus', 'number'])],
    ['an unknown segment', scheme(['room', 'number'])],
    ['a number length of 3', scheme(['number'], { numberLength: 3 })],
    ['a number length of 7', scheme(['number'], { numberLength: 7 })],
    ['another separator', scheme(['number'], { separator: '.' })],
    ['fixed text starting with a symbol', scheme(['text', 'number'], { text: '-MP' })],
    ['fixed text with a space', scheme(['text', 'number'], { text: 'M P' })],
    ['empty fixed text', scheme(['text', 'number'], { text: ' ' })],
    ['fixed text over 10 characters', scheme(['text', 'number'], { text: 'METROPOLIA1' })],
  ])('refuses %s', (_, bad) => {
    expect(codeSchemeSchema.safeParse(bad).success).toBe(false);
  });
});

describe('longestCodeLength', () => {
  const lengths = { campus: 3, category: 5, brand: 3, colour: 3 };

  it('counts the default MP-00001 as 8 characters', () => {
    expect(longestCodeLength(DEFAULT_CODE_SCHEME, lengths)).toBe(8);
  });

  it('uses the longest short code of each list, the year and the separators', () => {
    // 3 + 5 + 3 + 3 + 2 + 5 characters, plus 5 separators
    const all = scheme(['campus', 'category', 'brand', 'colour', 'year', 'number']);
    expect(longestCodeLength(all, lengths)).toBe(26);
    expect(longestCodeLength({ ...all, separator: '' }, lengths)).toBe(21);
  });

  it('finds the Figma example METROPOLIA-KAR-CHR-ISK-GRY-00001 too long (32)', () => {
    const figma = scheme(['text', 'campus', 'category', 'brand', 'colour', 'number'], {
      text: 'METROPOLIA',
    });
    expect(longestCodeLength(figma, { campus: 3, category: 3, brand: 3, colour: 3 })).toBe(32);
  });
});

// reserveCodeGroups / reserveCodes get the transaction client (tx); a small fake stands in for
// it: nextNumber before the call is `next`, and `takenCode` (if given) already exists.
function fakeTx({ next = 124, codeScheme, takenCode = null }) {
  return {
    setting: {
      update: vi.fn(({ data }) =>
        Promise.resolve({ nextNumber: next + data.nextNumber.increment, codeScheme }),
      ),
    },
    item: { findFirst: vi.fn(() => Promise.resolve(takenCode ? { code: takenCode } : null)) },
  };
}

describe('reserveCodeGroups', () => {
  const byCategory = scheme(['campus', 'category', 'number']);

  it('reserves the numbers of all groups with one update, running on between groups', async () => {
    const tx = fakeTx({ codeScheme: byCategory });
    const groups = await reserveCodeGroups(tx, [
      { count: 2, parts: { campus: 'KAR', category: 'CHR' } },
      { count: 1, parts: { campus: 'KAR', category: 'TBL' } },
    ]);

    expect(groups).toEqual([['KAR-CHR-00124', 'KAR-CHR-00125'], ['KAR-TBL-00126']]);
    expect(tx.setting.update).toHaveBeenCalledTimes(1);
    expect(tx.setting.update.mock.calls[0][0].data).toEqual({ nextNumber: { increment: 3 } });
    expect(tx.item.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.item.findFirst.mock.calls[0][0].where).toEqual({
      code: { in: ['KAR-CHR-00124', 'KAR-CHR-00125', 'KAR-TBL-00126'] },
    });
  });

  it('refuses codes over 30 characters (CODE_TOO_LONG)', async () => {
    // METROPOLIA-FURNITURE-CHR-000124 = 31 characters. Settings › Asset codes would not save
    // this format, but a longer short code added later can still make a code too long.
    const tx = fakeTx({
      codeScheme: {
        segments: [
          { type: 'text', value: 'METROPOLIA-FURNITURE' },
          { type: 'category' },
          { type: 'number' },
        ],
        separator: '-',
        numberLength: 6,
      },
    });
    await expect(
      reserveCodeGroups(tx, [{ count: 1, parts: { category: 'CHR' } }]),
    ).rejects.toMatchObject({ code: 'CODE_TOO_LONG' });
    expect(tx.item.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a code that already exists (CODE_TAKEN)', async () => {
    const tx = fakeTx({ codeScheme: DEFAULT_CODE_SCHEME, takenCode: 'MP-00124' });
    await expect(reserveCodeGroups(tx, [{ count: 1 }])).rejects.toMatchObject({
      code: 'CODE_TAKEN',
      message: 'Asset code MP-00124 already exists.',
    });
  });
});

describe('reserveCodes', () => {
  it('reserves the codes of one group, as before', async () => {
    const tx = fakeTx({ codeScheme: DEFAULT_CODE_SCHEME });
    expect(await reserveCodes(tx, 3)).toEqual(['MP-00124', 'MP-00125', 'MP-00126']);
    expect(tx.setting.update.mock.calls[0][0].data).toEqual({ nextNumber: { increment: 3 } });
  });
});
