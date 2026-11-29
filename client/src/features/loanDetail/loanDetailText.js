import { formatDayClock } from '../dashboard/format.js';

// Badge for each loan item status ("Waiting", "Not yet returned", "Returned ✓" …).
export const ITEM_BADGE = {
  PENDING: 'pending',
  APPROVED: 'approved',
  DECLINED: 'declined',
  OVERDUE: 'overdue',
  RETURNED: 'returned',
};

// The badge under the borrower's name: the status that needs a moderator most.
// Not yet returned > Waiting > Approved (on loan); a closed loan shows Returned ✓, or
// Declined when nothing in it was ever lent.
export function loanBadge(loan) {
  const statuses = loan.items.map((item) => item.status);
  if (statuses.includes('OVERDUE')) return 'overdue';
  if (statuses.includes('PENDING')) return 'pending';
  if (statuses.includes('APPROVED')) return 'approved';
  return statuses.includes('RETURNED') ? 'returned' : 'declined';
}

// "From → To": the rooms the items came from (usually one) and the loan's room, "D569 → D751".
export function fromTo(loan) {
  const from = [...new Set(loan.items.map((item) => item.fromRoom?.name).filter(Boolean))];
  return `${from.length > 0 ? from.join(', ') : '—'} → ${loan.toRoom?.name ?? '—'}`;
}

// "Decided by": the moderator, "Auto-approved" (its category approves automatically), or "—".
export function decidedBy(item) {
  if (item.decidedBy) return item.decidedBy.name;
  return item.autoApproved ? 'Auto-approved' : '—';
}

// "Returned at / method": "9 Nov, 13:55 · scanned" or "9 Nov, 13:56 · marked by Mikko Laine".
export function returnedText(item) {
  if (!item.returnedAt) return '—';
  const how =
    item.returnMethod === 'MODERATOR'
      ? `marked by ${item.returnedBy?.name ?? 'a moderator'}`
      : 'scanned';
  return `${formatDayClock(item.returnedAt)} · ${how}`;
}
