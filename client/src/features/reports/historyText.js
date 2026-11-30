// Words for item history events in the Item history report (MF-32), the same words as its
// CSV (server reportService.js): "Status changed", "Returned" …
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

// A condition as the item's status badge shows it.
const CONDITION_LABELS = {
  GOOD: 'Available',
  NEEDS_REPAIR: 'Needs repair',
  BROKEN: 'Broken',
  IN_REPAIR: 'In repair',
  DISPOSED: 'Disposed',
};

export function eventLabel(event) {
  return EVENT_LABELS[event.type] ?? event.type;
}

// The "From → To" cell: "D751 → D569", "→ D751" when only the target room is known, or for a
// status change the new status, "→ Needs repair" (the old status is not stored). "—" otherwise.
export function eventFromTo(event) {
  const from = event.type === 'STATUS_CHANGED' && event.condition ? null : event.fromRoom?.name;
  const to =
    event.type === 'STATUS_CHANGED' && event.condition
      ? CONDITION_LABELS[event.condition]
      : event.toRoom?.name;
  if (from && to) return `${from} → ${to}`;
  if (to) return `→ ${to}`;
  if (from) return `${from} →`;
  return '—';
}
