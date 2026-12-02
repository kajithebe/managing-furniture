// Asset codes (02 › Asset codes).
// A code is built from Setting.codeScheme and the global running number Setting.nextNumber.
// Rules: the running number counts across the whole system, a code is set once when the
// item is created and never changes, and numbers are reserved inside the same transaction
// as the item insert, so two moderators adding items at once never get the same number.
// A new scheme only changes the codes of items created afterwards.
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../middleware/error.js';

const SETTINGS_ID = 1;

// MP-00001: fixed text + 5-digit running number (seed and "Reset to default").
export const DEFAULT_CODE_SCHEME = {
  segments: [{ type: 'text', value: 'MP' }, { type: 'number' }],
  separator: '-',
  numberLength: 5,
};

// Segments whose value comes from the item: the short code of its campus (of the home room),
// category, brand and colour, and the year it was added.
const ITEM_SEGMENTS = ['campus', 'category', 'brand', 'colour', 'year'];

// The longest asset code. The phone scanner (useScanner.js) and the item, loan and label
// routes accept codes of at most 30 characters, so a code format may never make a longer code.
export const CODE_MAX_LENGTH = 30;

// 400 CODE_TOO_LONG (02 › Asset codes): A1 refuses such a format; Add item refuses such an item.
export function codeTooLong() {
  return new AppError(
    400,
    'CODE_TOO_LONG',
    `Codes can be at most ${CODE_MAX_LENGTH} characters. Remove a segment or shorten the fixed text.`,
  );
}

// Fixed text: the characters the scanner accepts in a typed code (A–Z, 0–9, / . _ -),
// starting with a letter or digit, 1–10 characters. "mp/26" is saved as "MP/26".
const textSegment = z.object({
  type: z.literal('text'),
  value: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9][A-Z0-9/._-]{0,9}$/,
      'Fixed text must be 1–10 characters: A–Z, 0–9, / . _ -, starting with a letter or digit.',
    ),
});

// z.object drops unknown fields, e.g. a "value" sent with a campus segment.
const itemOrNumberSegment = z.object({ type: z.enum([...ITEM_SEGMENTS, 'number']) });

// A scheme as sent by Settings → Asset codes (PUT and preview) and stored in Setting.codeScheme.
export const codeSchemeSchema = z
  .object({
    segments: z
      .array(z.union([textSegment, itemOrNumberSegment]))
      .min(1)
      .max(7),
    separator: z.enum(['-', '/', '']),
    numberLength: z.number().int().min(4).max(6),
  })
  .superRefine((scheme, ctx) => {
    const types = scheme.segments.map((segment) => segment.type);
    // The running number keeps every code unique ("Needed to keep every code unique").
    if (types.filter((type) => type === 'number').length !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['segments'],
        message: 'The running number must be in the code exactly once.',
      });
    }
    if (new Set(types).size !== types.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['segments'],
        message: 'Each segment can be used only once.',
      });
    }
  });

// The year segment: the last two digits of the year the item is added, in the app's
// time zone (TZ), so an item added just after midnight on 1 January gets the new year.
export function yearPart(date, timeZone) {
  return new Intl.DateTimeFormat('en-GB', { year: '2-digit', timeZone }).format(date);
}

// The longest code a scheme can make with today's short codes. `lengths` holds the longest
// short code in each list: { campus, category, brand, colour }. Brand and colour count fully,
// because an item with a brand and a colour gets both in its code.
export function longestCodeLength(scheme, lengths) {
  const sizes = scheme.segments.map((segment) => {
    switch (segment.type) {
      case 'text':
        return segment.value.length;
      case 'number':
        return scheme.numberLength;
      case 'year':
        return 2;
      default:
        return lengths[segment.type] ?? 0;
    }
  });
  const separators = (scheme.separator ?? '').length * (sizes.length - 1);
  return sizes.reduce((sum, size) => sum + size, 0) + separators;
}

// Campus, category and year are in every item's code when the scheme uses them; brand and
// colour are optional (an item without a brand gets no brand part).
const REQUIRED_PARTS = ['campus', 'category', 'year'];

// True when every part the scheme needs is known. On M6 the campus and category are only
// known after the moderator has chosen a category and a home room.
function hasRequiredParts(scheme, parts) {
  return scheme.segments.every(
    (segment) => !REQUIRED_PARTS.includes(segment.type) || Boolean(parts[segment.type]),
  );
}

// The parts of an item's code from its own data: the short codes of its category, the campus
// of its home room, its brand and colour, and the year it is added (Helsinki time, TZ).
// `ids` = { categoryId, homeRoomId, brandId, colourId }; a missing or unknown id gives null.
export async function itemCodeParts(db, ids, date = new Date()) {
  const { categoryId, homeRoomId, brandId, colourId } = ids;
  const code = { select: { code: true } };
  const [category, room, brand, colour] = await Promise.all([
    categoryId ? db.category.findUnique({ where: { id: categoryId }, ...code }) : null,
    homeRoomId
      ? db.room.findUnique({
          where: { id: homeRoomId },
          select: { building: { select: { campus: code } } },
        })
      : null,
    brandId ? db.brand.findUnique({ where: { id: brandId }, ...code }) : null,
    colourId ? db.colour.findUnique({ where: { id: colourId }, ...code }) : null,
  ]);
  return {
    campus: room?.building.campus.code ?? null,
    category: category?.code ?? null,
    brand: brand?.code ?? null,
    colour: colour?.code ?? null,
    year: yearPart(date, env.TZ),
  };
}

// Turns one running number into a code, e.g. 1 → "MP-00001", or 124 with
// parts { campus: 'KAR', category: 'CHR' } → "KAR-CHR-00124".
// `parts` holds the item's short codes and year: { campus, category, brand, colour, year }.
// An item may have no brand or colour: then that segment is left out of the code.
export function buildCode(scheme, number, parts = {}) {
  const values = scheme.segments.map((segment) => {
    switch (segment.type) {
      case 'text':
        return segment.value;
      case 'number':
        return String(number).padStart(scheme.numberLength, '0');
      case 'brand':
      case 'colour':
        return parts[segment.type] || null;
      default:
        // Campus, category and year: every item has them, so a missing one is a bug.
        if (!parts[segment.type]) {
          throw new AppError(
            500,
            'CODE_PART_MISSING',
            `The ${segment.type} part of the asset code is missing.`,
          );
        }
        return parts[segment.type];
    }
  });
  return values.filter((value) => value !== null).join(scheme.separator ?? '');
}

// Reserves running numbers for several groups of items in one step and returns each group's
// codes, in order: groups = [{ count, parts }] → [[codes of group 1], [codes of group 2], …].
// Each group has its own parts (e.g. the rows of a CSV import with different categories); the
// numbers run on from group to group. Must be called with the transaction client (tx) of
// prisma.$transaction, so the numbers are only used up if the items are really saved.
export async function reserveCodeGroups(tx, groups) {
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  // The atomic increment locks the settings row until the transaction ends,
  // so a second request waits instead of reading the same number.
  const setting = await tx.setting.update({
    where: { id: SETTINGS_ID },
    data: { nextNumber: { increment: total } },
    select: { nextNumber: true, codeScheme: true },
  });

  let number = setting.nextNumber - total;
  const codeGroups = groups.map(({ count, parts = {} }) =>
    Array.from({ length: count }, () => {
      const code = buildCode(setting.codeScheme, number, parts);
      number += 1;
      return code;
    }),
  );
  const codes = codeGroups.flat();

  // Safety net: a short code added after the format was saved can make a code too long for
  // the scanner and the item page. Throwing here rolls back the transaction, numbers included.
  if (codes.some((code) => code.length > CODE_MAX_LENGTH)) {
    throw codeTooLong();
  }

  // Safety net: a code must never be given twice (for example after a scheme change).
  const taken = await tx.item.findFirst({
    where: { code: { in: codes } },
    select: { code: true },
  });
  if (taken) {
    throw new AppError(409, 'CODE_TAKEN', `Asset code ${taken.code} already exists.`);
  }

  return codeGroups;
}

// Reserves `count` running numbers in one step and returns the new codes in order.
// Must be called with the transaction client (tx) of prisma.$transaction (see
// reserveCodeGroups, which does the work for one group).
export async function reserveCodes(tx, count, parts = {}) {
  const [codes] = await reserveCodeGroups(tx, [{ count, parts }]);
  return codes;
}

// One code for one new item.
export async function nextCode(tx, parts = {}) {
  const [code] = await reserveCodes(tx, 1, parts);
  return code;
}

// The codes the next `quantity` new items will get, for the preview on M6:
// "Next code: MP-00127" (quantity 1, first = last) or "Codes: MP-00127 – MP-00156".
// Read only: it does not use up numbers, so the real codes can differ if someone
// else saves an item first. While the form still lacks a part the scheme needs (e.g. no
// category chosen yet for KAR-CHR-00012), first and last are null and M6 shows no code.
export async function previewCodes(db, quantity = 1, parts = {}) {
  const setting = await db.setting.findUnique({
    where: { id: SETTINGS_ID },
    select: { nextNumber: true, codeScheme: true },
  });
  if (!setting) {
    throw new AppError(500, 'SETTINGS_MISSING', 'Settings are missing. Run the seed.');
  }
  if (!hasRequiredParts(setting.codeScheme, parts)) {
    return { first: null, last: null };
  }
  return {
    first: buildCode(setting.codeScheme, setting.nextNumber, parts),
    last: buildCode(setting.codeScheme, setting.nextNumber + quantity - 1, parts),
  };
}
