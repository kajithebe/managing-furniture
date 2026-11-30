import { describe, expect, it } from 'vitest';
import { csvCell, parseCsv, toCsv } from '../src/utils/csv.js';

describe('csvCell', () => {
  it('leaves normal text unchanged', () => {
    expect(csvCell('Chair')).toBe('Chair');
    expect(csvCell('MP-00123')).toBe('MP-00123');
  });

  it('writes an empty cell for null and undefined', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('writes numbers as they are, also negative ones', () => {
    expect(csvCell(5)).toBe('5');
    expect(csvCell(-3)).toBe('-3');
  });

  it.each(['=1+1', '+1', '-1', '@SUM(A1)', '\tcmd', '\rcmd'])(
    'adds a leading quote to text starting with a formula character: %j',
    (value) => {
      expect(csvCell(value).replace(/^"/, '')).toMatch(/^'/);
    },
  );

  it('guards a real formula attack', () => {
    expect(csvCell('=HYPERLINK("http://evil.example","Click")')).toBe(
      '"\'=HYPERLINK(""http://evil.example"",""Click"")"',
    );
  });

  it('puts cells with the separator, quotes or line breaks in quotes', () => {
    expect(csvCell('D569; D751')).toBe('"D569; D751"');
    expect(csvCell('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
  });

  it('keeps commas without quotes, because the separator is a semicolon', () => {
    expect(csvCell('Grey, dark')).toBe('Grey, dark');
  });
});

describe('toCsv', () => {
  const columns = [
    { header: 'Code', value: (row) => row.code },
    { header: 'Colour', value: (row) => row.colour },
    { header: 'Wheels', value: (row) => row.wheels },
  ];

  it('starts with the UTF-8 BOM and ends every line with CRLF', () => {
    const csv = toCsv(columns, [{ code: 'MP-00123', colour: 'Grey', wheels: 5 }]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFFCode;Colour;Wheels\r\nMP-00123;Grey;5\r\n');
  });

  it('writes only the header row when there are no rows', () => {
    expect(toCsv(columns, [])).toBe('\uFEFFCode;Colour;Wheels\r\n');
  });

  it('keeps letters like ä and ö as they are', () => {
    const csv = toCsv(columns, [{ code: 'MP-00124', colour: 'Vaaleanharmaa ä ö', wheels: null }]);
    expect(csv).toContain('MP-00124;Vaaleanharmaa ä ö;\r\n');
  });

  it('guards every data cell against formulas', () => {
    const csv = toCsv(columns, [{ code: '=cmd', colour: '@x', wheels: null }]);
    expect(csv).toContain("'=cmd;'@x;\r\n");
  });
});

describe('parseCsv', () => {
  it('reads a file with ; and a BOM, like the files the app writes', () => {
    expect(parseCsv('\uFEFFCategory;Name\r\nChair;Office chair\r\n')).toEqual([
      ['Category', 'Name'],
      ['Chair', 'Office chair'],
    ]);
  });

  it('reads a file with , when the first line has more commas', () => {
    expect(parseCsv('Category,Name\nTable,Desk\n')).toEqual([
      ['Category', 'Name'],
      ['Table', 'Desk'],
    ]);
  });

  it('keeps commas inside cells of a ; file', () => {
    expect(parseCsv('Name;Notes\nChair;Grey, wobbly\n')).toEqual([
      ['Name', 'Notes'],
      ['Chair', 'Grey, wobbly'],
    ]);
  });

  it('reads quoted cells with the separator, quotes and line breaks', () => {
    expect(parseCsv('Name;Notes\n"A;B";"Say ""hi""\nsecond line"\n')).toEqual([
      ['Name', 'Notes'],
      ['A;B', 'Say "hi"\nsecond line'],
    ]);
  });

  it('accepts \\r\\n, \\n and \\r line ends, and a last line without a line break', () => {
    expect(parseCsv('A;B\r\n1;2\n3;4\r5;6')).toEqual([
      ['A', 'B'],
      ['1', '2'],
      ['3', '4'],
      ['5', '6'],
    ]);
  });

  it('keeps empty cells and blank lines, so row numbers match Excel', () => {
    expect(parseCsv('A;B;C\n;x;\n\n1;2;3\n')).toEqual([
      ['A', 'B', 'C'],
      ['', 'x', ''],
      [''],
      ['1', '2', '3'],
    ]);
  });

  it('returns no records for an empty file', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('\uFEFF')).toEqual([]);
  });

  it('reads back what toCsv writes', () => {
    const columns = [
      { header: 'Name', value: (row) => row.name },
      { header: 'Notes', value: (row) => row.notes },
    ];
    const rows = [{ name: 'Chair', notes: 'Has; "quotes"\nand lines' }];
    expect(parseCsv(toCsv(columns, rows))).toEqual([
      ['Name', 'Notes'],
      ['Chair', 'Has; "quotes"\nand lines'],
    ]);
  });
});
