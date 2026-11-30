// Reports (01 › Reports, M9 in design-screens). Each report is a filtered table with a
// Download CSV button. Sprint 1 has the Inventory report; Sprint 2 adds Loans and Item history.
import { env } from '../config/env.js';
import { prisma } from '../db.js';
import { AppError } from '../middleware/error.js';
import { toCsv } from '../utils/csv.js';
import { startOfToday, usersById } from './approvalService.js';
import { splitNote } from './dashboardService.js';
import { listItems } from './itemService.js';
import { roomsById } from './loanService.js';

// The CSV holds every matching item, not only one page. 01 expects about 10,000 items at
// Karaportti, so this limit leaves room to grow while keeping one download reasonable.
export const INVENTORY_CSV_MAX_ROWS = 20000;

// Status words as on the badges (03 › Item status badges).
const STATUS_LABELS = {
  AVAILABLE: 'Available',
  ON_LOAN: 'On loan',
  NEEDS_REPAIR: 'Needs repair',
  BROKEN: 'Broken',
  IN_REPAIR: 'In repair',
  DISPOSED: 'Disposed',
};

// The M9 columns, in the same order as on the screen.
const inventoryColumns = [
  { header: 'Code', value: (item) => item.code },
  { header: 'Category', value: (item) => item.category.name },
  { header: 'Name', value: (item) => item.name },
  { header: 'Brand', value: (item) => item.brand?.name },
  { header: 'Colour', value: (item) => item.colour?.name },
  // "No", or the number of wheels, as on M9.
  { header: 'Wheels', value: (item) => (item.hasWheels ? item.wheelCount : 'No') },
  { header: 'Home room', value: (item) => item.homeRoom.name },
  { header: 'Current room', value: (item) => item.currentRoom.name },
  { header: 'Status', value: (item) => STATUS_LABELS[item.status] },
];

// The report uses the same filters, sorting and status rules as the Items list (MF-08), so a
// filter gives the same items in both places. Disposed items are left out unless the Status
// filter is Disposed. Search is not part of this report.
function inventoryQuery(filters) {
  return { ...filters, showDisposed: false, q: undefined };
}

// GET /api/reports/inventory → { data, total } for one page of the table.
// filters: { category, campus, building, room, status, sort, order, page, pageSize },
// already validated by the route.
export function inventoryReport(filters) {
  return listItems(inventoryQuery(filters));
}

// GET /api/reports/inventory?format=csv → the CSV file as text, with all matching items
// in the chosen sort order.
export async function inventoryCsv(filters) {
  const { data } = await listItems({
    ...inventoryQuery(filters),
    page: 1,
    pageSize: INVENTORY_CSV_MAX_ROWS,
  });
  return toCsv(inventoryColumns, data);
}

// ---------- Loans report (MF-32) ----------

// "2026-11-20" → midnight at the start of that day in TZ, as a Date.
// 12:00 UTC is always on the same calendar day in Helsinki, so startOfToday finds that midnight.
export function startOfDay(dateText, timeZone = env.TZ) {
  return startOfToday(timeZone, new Date(`${dateText}T12:00:00Z`));
}

// "2026-11-20" → "2026-11-21". Used so the "to" day is included in full.
function nextDay(dateText) {
  const date = new Date(`${dateText}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

// Prisma filter for the Loans tab. All filters must match (AND).
// - from / to: the day the loan was requested (createdAt), both days included, in TZ.
// - category: the loan has at least one item of that category.
// - room: the room is the loan's target room, or the room one of its items came from.
// - status: the loan's own status, OPEN or CLOSED.
function loansWhere({ from, to, category, room, status }) {
  const and = [];
  if (from) and.push({ createdAt: { gte: startOfDay(from) } });
  if (to) and.push({ createdAt: { lt: startOfDay(nextDay(to)) } });
  if (status) and.push({ status });
  if (category) and.push({ items: { some: { item: { categoryId: category } } } });
  if (room) {
    and.push({ OR: [{ toRoomId: room }, { items: { some: { fromRoomId: room } } }] });
  }
  return { AND: and };
}

// What one loan row needs. Loan.toRoomId and LoanItem.fromRoomId have no Prisma relation,
// so the room names are loaded separately (roomNames below).
const LOAN_SELECT = {
  id: true,
  createdAt: true,
  dueAt: true,
  closedAt: true,
  status: true,
  reason: true,
  toRoomId: true,
  user: { select: { id: true, name: true, email: true } },
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      status: true,
      fromRoomId: true,
      returnedAt: true,
      item: { select: { code: true, name: true, category: { select: { name: true } } } },
    },
  },
};

// Room id → { id, name } for every room the given loans mention.
function roomNames(loans) {
  const ids = new Set();
  for (const loan of loans) {
    ids.add(loan.toRoomId);
    for (const loanItem of loan.items) {
      if (loanItem.fromRoomId) ids.add(loanItem.fromRoomId);
    }
  }
  return roomsById([...ids]);
}

// A loan is late when one of its items came back after the due time, is "Not yet returned"
// (OVERDUE), or is still out after the due time. The last case covers the few minutes before
// the MF-20 job marks the item OVERDUE.
export function isLate(loan, now = new Date()) {
  return loan.items.some(
    (loanItem) =>
      loanItem.status === 'OVERDUE' ||
      (loanItem.status === 'APPROVED' && loan.dueAt < now) ||
      (loanItem.status === 'RETURNED' && loanItem.returnedAt > loan.dueAt),
  );
}

// "Returned at" for a closed loan: when its last item came back. Open loans and loans
// where every item was declined have none.
function lastReturnedAt(loan) {
  if (loan.status !== 'CLOSED') return null;
  const times = loan.items.map((loanItem) => loanItem.returnedAt).filter(Boolean);
  return times.length ? new Date(Math.max(...times.map((time) => time.getTime()))) : null;
}

// One row of the Loans table (01 › Reports: loan date, borrower, items, from → to, reason,
// due, returned at, late). The borrower's email is included: /reports is moderators and
// admins only (requireRole in the route).
function loanRow(loan, rooms, now) {
  const fromIds = [...new Set(loan.items.map((loanItem) => loanItem.fromRoomId))].filter(Boolean);
  return {
    id: loan.id,
    createdAt: loan.createdAt,
    borrower: loan.user,
    items: loan.items.map((loanItem) => ({
      id: loanItem.id,
      code: loanItem.item.code,
      name: loanItem.item.name,
      category: loanItem.item.category.name,
      status: loanItem.status,
    })),
    fromRooms: fromIds.map((id) => rooms.get(id)).filter(Boolean),
    toRoom: rooms.get(loan.toRoomId) ?? null,
    reason: loan.reason,
    dueAt: loan.dueAt,
    status: loan.status,
    returnedAt: lastReturnedAt(loan),
    late: isLate(loan, now),
  };
}

// LoanItem statuses where the item really left its room. Waiting and declined items never moved.
const MOVED_STATUSES = ['APPROVED', 'OVERDUE', 'RETURNED'];

// Value → how many times it appears.
function countBy(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

// The [value, count] that appears most often; equal counts keep a fixed order (by value).
// undefined when there is nothing to count.
function mostCommon(counts) {
  return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))[0];
}

// An item that should be back by now: returned (with a return time), "Not yet returned"
// (OVERDUE), or still out after the due time (the few minutes before the MF-20 job marks it
// OVERDUE). The same rule as isLate().
function isDue(loanItem, now) {
  return (
    Boolean(loanItem.returnedAt) ||
    loanItem.status === 'OVERDUE' ||
    (loanItem.status === 'APPROVED' && loanItem.loan.dueAt < now)
  );
}

// The Loans summary over ALL loans that match the filters, not only one page:
// - itemsMoved: items that really left their room (approved, not yet returned or returned)
// - onTimePercent: of the items that should be back by now, the ones returned by the due
//   time, in whole percent; items still out after the due time count as not on time.
//   null when no item is due yet. Returned items without a return time are skipped.
// - mostBorrowed: the category with the most moved items
// - busiestRoom: the room with the most moves; each moved item counts once for the room it
//   came from and once for the room it went to
// With a Category filter, only items of that category are counted, not the other items of
// the same loans.
async function loansSummary(where, category, now) {
  const moved = await prisma.loanItem.findMany({
    where: {
      loan: where,
      status: { in: MOVED_STATUSES },
      ...(category && { item: { categoryId: category } }),
    },
    select: {
      status: true,
      returnedAt: true,
      fromRoomId: true,
      loan: { select: { dueAt: true, toRoomId: true } },
      item: { select: { category: { select: { name: true } } } },
    },
  });

  const due = moved.filter((loanItem) => isDue(loanItem, now));
  const onTime = due.filter(
    (loanItem) => loanItem.returnedAt && loanItem.returnedAt <= loanItem.loan.dueAt,
  );

  const topCategory = mostCommon(countBy(moved.map((loanItem) => loanItem.item.category.name)));
  const room = mostCommon(
    countBy(
      moved.flatMap((loanItem) => [loanItem.fromRoomId, loanItem.loan.toRoomId]).filter(Boolean),
    ),
  );
  const rooms = room ? await roomsById([room[0]]) : new Map();

  return {
    itemsMoved: moved.length,
    onTimePercent: due.length ? Math.round((onTime.length / due.length) * 100) : null,
    mostBorrowed: topCategory ? { name: topCategory[0], count: topCategory[1] } : null,
    busiestRoom: room
      ? { id: room[0], name: rooms.get(room[0])?.name ?? null, count: room[1] }
      : null,
  };
}

// The sort arrows of the Loans table, in the order of the columns. Newest loan first by default.
export const LOANS_SORT_COLUMNS = [
  'loanDate',
  'borrower',
  'items',
  'fromTo',
  'reason',
  'due',
  'returnedAt',
  'late',
];

// Columns the database can sort by. The id comes last, so equal values keep a stable order
// across pages.
const LOANS_DB_SORT = {
  loanDate: (order) => [{ createdAt: order }],
  borrower: (order) => [{ user: { name: { sort: order, nulls: 'last' } } }],
  items: (order) => [{ items: { _count: order } }],
  reason: (order) => [{ reason: order }],
  due: (order) => [{ dueAt: order }],
};

// Columns that are worked out from the rows (room names, last return time, late), so they are
// sorted here: the value to compare, or null for an empty cell.
const LOANS_ROW_SORT = {
  fromTo: (row) =>
    `${row.fromRooms.map((room) => room.name).join(', ')} → ${row.toRoom?.name ?? ''}`.toLowerCase(),
  returnedAt: (row) => row.returnedAt?.getTime() ?? null,
  late: (row) => (row.late ? 1 : 0),
};

// Rows sorted by `value(row)`; empty cells (null) always last, equal values keep their order.
function sortRows(rows, value, order) {
  const sign = order === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === y) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return (x < y ? -1 : 1) * sign;
  });
}

// Loans that match the filters as table rows, sorted by one column. A column the database
// cannot sort by is sorted here: all matching loans (up to the CSV limit) are loaded and one
// page is cut out after sorting.
async function findLoanRows(where, { sort = 'loanDate', order = 'desc', skip = 0, take }, now) {
  const dbSort = LOANS_DB_SORT[sort];
  const loans = await prisma.loan.findMany({
    where,
    select: LOAN_SELECT,
    orderBy: dbSort ? [...dbSort(order), { id: order }] : [{ createdAt: 'desc' }, { id: 'desc' }],
    ...(dbSort ? { skip, take } : { take: LOANS_CSV_MAX_ROWS }),
  });
  const rooms = await roomNames(loans);
  const rows = loans.map((loan) => loanRow(loan, rooms, now));
  return dbSort ? rows : sortRows(rows, LOANS_ROW_SORT[sort], order).slice(skip, skip + take);
}

// GET /api/reports/loans → { data, total, summary } for one page, sorted by one column
// (newest loan first by default). summary: { loans, itemsMoved, onTimePercent, mostBorrowed,
// busiestRoom } for all matching loans.
// filters: { from, to, category, room, status, sort, order, page, pageSize }, already validated.
export async function loansReport({ page, pageSize, sort, order, ...filters }, now = new Date()) {
  const where = loansWhere(filters);
  const [total, data, summary] = await Promise.all([
    prisma.loan.count({ where }),
    findLoanRows(where, { sort, order, skip: (page - 1) * pageSize, take: pageSize }, now),
    loansSummary(where, filters.category, now),
  ]);
  return { data, total, summary: { loans: total, ...summary } };
}

// The CSV holds every matching loan, not only one page (same limit as the Inventory CSV).
export const LOANS_CSV_MAX_ROWS = 20000;

// Loan item statuses as on the badges (03 › Badge), for the Items cell.
const LOAN_ITEM_STATUS_LABELS = {
  PENDING: 'Waiting',
  APPROVED: 'Approved',
  DECLINED: 'Declined',
  RETURNED: 'Returned',
  OVERDUE: 'Not yet returned',
};

// Date and time in the app's time zone, in a form Excel sorts correctly: "2026-11-24 13:00".
// Same format as the Not yet returned CSV (overdueService.js).
function localDateTime(value) {
  if (!value) return null;
  return value
    .toLocaleString('sv-SE', {
      timeZone: env.TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace(',', '');
}

// The Loans columns (01 › Reports: loan date, borrower, items, from → to, reason, due,
// returned at, late), plus the borrower's email and the loan status. Moderators and admins only.
const loansColumns = [
  { header: 'Loan date', value: (row) => localDateTime(row.createdAt) },
  { header: 'Borrower', value: (row) => row.borrower.name },
  { header: 'Email', value: (row) => row.borrower.email },
  {
    header: 'Items',
    value: (row) =>
      row.items
        .map((item) => `${item.name} ${item.code} (${LOAN_ITEM_STATUS_LABELS[item.status]})`)
        .join(', '),
  },
  { header: 'From', value: (row) => row.fromRooms.map((room) => room.name).join(', ') },
  { header: 'To', value: (row) => row.toRoom?.name },
  { header: 'Reason', value: (row) => row.reason },
  { header: 'Due', value: (row) => localDateTime(row.dueAt) },
  { header: 'Returned at', value: (row) => localDateTime(row.returnedAt) },
  { header: 'Late', value: (row) => (row.late ? 'Yes' : 'No') },
  { header: 'Status', value: (row) => (row.status === 'OPEN' ? 'Open' : 'Closed') },
];

// GET /api/reports/loans?format=csv → the CSV file as text, all matching loans in the chosen
// sort order. filters: as for loansReport, without the page.
export async function loansCsv({ sort, order, ...filters }, now = new Date()) {
  const rows = await findLoanRows(
    loansWhere(filters),
    { sort, order, take: LOANS_CSV_MAX_ROWS },
    now,
  );
  return toCsv(loansColumns, rows);
}

// ---------- Item history report (MF-32) ----------

// Prisma filter for the Item history tab (01 › Reports: one item or a date range).
// - code: one item's events (asset code, already upper-cased by the route)
// - from / to: the day the event happened, both days included, in TZ
function itemHistoryWhere({ code, from, to }) {
  const and = [];
  if (code) and.push({ item: { code } });
  if (from) and.push({ createdAt: { gte: startOfDay(from) } });
  if (to) and.push({ createdAt: { lt: startOfDay(nextDay(to)) } });
  return { AND: and };
}

// The sort arrows of the Item history table, in the order of the columns. Newest event first
// by default.
export const ITEM_HISTORY_SORT_COLUMNS = ['date', 'item', 'event', 'person', 'fromTo', 'note'];

// Columns the database can sort by; then newest first and the id, for a stable order.
const HISTORY_DB_SORT = {
  date: (order) => [{ createdAt: order }, { id: order }],
  item: (order) => [{ item: { code: order } }, { createdAt: 'desc' }, { id: 'desc' }],
  event: (order) => [{ type: order }, { createdAt: 'desc' }, { id: 'desc' }],
  note: (order) => [
    { note: { sort: order, nulls: 'last' } },
    { createdAt: 'desc' },
    { id: 'desc' },
  ],
};

// A condition as the item's status badge shows it (Available, Needs repair …).
const CONDITION_LABELS = {
  GOOD: 'Available',
  NEEDS_REPAIR: 'Needs repair',
  BROKEN: 'Broken',
  IN_REPAIR: 'In repair',
  DISPOSED: 'Disposed',
};

// The "From → To" of an event: the rooms, or for a status change the new status (the old one
// is not stored), e.g. { from: 'D751', to: 'D569' } or { from: null, to: 'Needs repair' }.
export function eventFromTo(row) {
  if (row.type === 'STATUS_CHANGED' && row.condition) {
    return { from: null, to: CONDITION_LABELS[row.condition] };
  }
  return { from: row.fromRoom?.name ?? null, to: row.toRoom?.name ?? null };
}

// Columns that come from other tables (no relation in the schema), so they are sorted here.
const HISTORY_ROW_SORT = {
  person: (row) => row.user?.name?.toLowerCase() ?? null,
  fromTo: (row) => {
    const { from, to } = eventFromTo(row);
    return from || to ? `${from ?? ''} → ${to ?? ''}`.toLowerCase() : null;
  },
};

// Item events that match `where`, sorted by one column (newest first by default), in the same
// shape as the dashboard's Recent activity:
// { id, type, createdAt, user, item, loanId, fromRoom, toRoom, condition, note }.
// ItemEvent has no relations for the user and the rooms, so their names come from two extra
// queries. A column the database cannot sort by is sorted here: all matching events (up to the
// CSV limit) are loaded and one page is cut out after sorting. Also used by the item page.
export async function itemEvents(where, { sort = 'date', order = 'desc', skip = 0, take }) {
  const dbSort = HISTORY_DB_SORT[sort];
  const events = await prisma.itemEvent.findMany({
    where,
    orderBy: dbSort ? dbSort(order) : HISTORY_DB_SORT.date('desc'),
    ...(dbSort ? { skip, take } : { take: ITEM_HISTORY_CSV_MAX_ROWS }),
    select: {
      id: true,
      type: true,
      createdAt: true,
      userId: true,
      loanId: true,
      fromRoomId: true,
      toRoomId: true,
      note: true,
      item: { select: { code: true, name: true } },
    },
  });

  const [users, rooms] = await Promise.all([
    usersById(events.map((event) => event.userId)),
    roomsById(events.flatMap((event) => [event.fromRoomId, event.toRoomId])),
  ]);

  const rows = events.map((event) => ({
    id: event.id,
    type: event.type,
    createdAt: event.createdAt,
    user: users.get(event.userId) ?? null,
    item: event.item,
    loanId: event.loanId,
    fromRoom: rooms.get(event.fromRoomId) ?? null,
    toRoom: rooms.get(event.toRoomId) ?? null,
    ...splitNote(event),
  }));
  return dbSort ? rows : sortRows(rows, HISTORY_ROW_SORT[sort], order).slice(skip, skip + take);
}

// GET /api/reports/item-history → { data, total } for one page, sorted by one column (newest
// event first by default). filters: { code, from, to, sort, order, page, pageSize }, already
// validated by the route.
export async function itemHistoryReport({ page, pageSize, sort, order, ...filters }) {
  const where = itemHistoryWhere(filters);
  const [total, data] = await Promise.all([
    prisma.itemEvent.count({ where }),
    itemEvents(where, { sort, order, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return { data, total };
}

// GET /api/items/:code/history → { data, total } for one page of one item's events, newest
// first (M7 History card). An unknown code gives 404 ITEM_NOT_FOUND with the M8 wording, which
// is the wording of the staff screens.
export async function itemHistoryOf(code, { page, pageSize }) {
  const item = await prisma.item.findUnique({ where: { code }, select: { id: true } });
  if (!item) {
    throw new AppError(404, 'ITEM_NOT_FOUND', `No item with code ${code}`, { itemCode: code });
  }
  const where = { itemId: item.id };
  const [total, data] = await Promise.all([
    prisma.itemEvent.count({ where }),
    itemEvents(where, { skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return { data, total };
}

// The CSV holds every matching event, not only one page (same limit as the other reports).
export const ITEM_HISTORY_CSV_MAX_ROWS = 20000;

// Event names, as in the Item history table.
const EVENT_LABELS = {
  CREATED: 'Created',
  EDITED: 'Edited',
  BORROWED: 'Borrowed',
  APPROVED: 'Approved',
  DECLINED: 'Declined',
  RETURNED: 'Returned',
  MARKED_RETURNED: 'Marked returned',
  OVERDUE: 'Not yet returned',
  STATUS_CHANGED: 'Status changed',
  LOCATION_CORRECTED: 'Location corrected',
  HOME_CHANGED: 'Home room changed',
};

// The Item history columns (date, item, event, person, from → to, note), with the code in
// its own cell, so a date-range file can be filtered by item in Excel.
const itemHistoryColumns = [
  { header: 'Date', value: (row) => localDateTime(row.createdAt) },
  { header: 'Item', value: (row) => row.item.name },
  { header: 'Code', value: (row) => row.item.code },
  { header: 'Event', value: (row) => EVENT_LABELS[row.type] ?? row.type },
  { header: 'Person', value: (row) => row.user?.name },
  { header: 'From', value: (row) => eventFromTo(row).from },
  { header: 'To', value: (row) => eventFromTo(row).to },
  { header: 'Note', value: (row) => row.note },
];

// GET /api/reports/item-history?format=csv → the CSV file as text, all matching events in the
// chosen sort order. filters: as for itemHistoryReport, without the page.
export async function itemHistoryCsv({ sort, order, ...filters }) {
  const rows = await itemEvents(itemHistoryWhere(filters), {
    sort,
    order,
    take: ITEM_HISTORY_CSV_MAX_ROWS,
  });
  return toCsv(itemHistoryColumns, rows);
}
