// Text and list helpers for the return screens (S9, S10) and the room page (S12).
// Pure functions, no React.
import { countItems, formatDueTime, returnableItems } from '../loans/loanFormat.js';

// Items shown in the S9 list: the ones the student has (APPROVED, OVERDUE) and the ones already
// back (RETURNED). Waiting and declined items were never taken, so they are not listed.
const IN_LIST = ['APPROVED', 'OVERDUE', 'RETURNED'];

export function returnListItems(items) {
  return items.filter((item) => IN_LIST.includes(item.status));
}

// Items of the list that are not back yet.
export function notReturnedItems(listItems) {
  return listItems.filter((item) => item.status !== 'RETURNED');
}

// Ids of the items that are already back when step 2 starts (earlier visits, other rooms).
export function returnedIds(items) {
  return items.filter((item) => item.status === 'RETURNED').map((item) => item.id);
}

// Items returned during this visit: RETURNED now, but not yet when step 2 started.
export function returnedThisVisit(listItems, alreadyBackIds) {
  return listItems.filter(
    (item) => item.status === 'RETURNED' && !alreadyBackIds.includes(item.id),
  );
}

// S9 "3 of 5 scanned".
export function scannedText(listItems) {
  const scanned = listItems.length - notReturnedItems(listItems).length;
  return `${scanned} of ${listItems.length} scanned`;
}

// S9 Finish return? pop-up, the text around the item names:
// "1 item is not returned yet (" … "). It stays on your loan until 14:00."
// "2 items are not returned yet (" … "). They stay on your loan until 14:00."
export function finishPromptText(count, dueAt, now = new Date()) {
  const one = count === 1;
  return {
    before: `${countItems(count)} ${one ? 'is' : 'are'} not returned yet (`,
    after: `). ${one ? 'It stays' : 'They stay'} on your loan until ${formatDueTime(dueAt, now)}.`,
  };
}

// S10 headline: "All 5 items are back in D569. Thank you!" (loan closed)
// or "4 items are back in D569." (partly returned).
export function doneText(backCount, allBack, roomName) {
  const verb = backCount === 1 ? 'is' : 'are';
  return allBack
    ? `All ${countItems(backCount)} ${verb} back in ${roomName}. Thank you!`
    : `${countItems(backCount)} ${verb} back in ${roomName}.`;
}

// S10 partly returned, the warn box around the item names:
// "1 item not yet returned: " … " · due 14:00. After that, a moderator will contact you."
export function notYetReturnedText(count, dueAt, now = new Date()) {
  return {
    before: `${countItems(count)} not yet returned: `,
    after: ` · due ${formatDueTime(dueAt, now)}. After that, a moderator will contact you.`,
  };
}

// True when one of the items the student still has (APPROVED, OVERDUE) has this room as its
// home room, so the items can be returned there.
export function belongsInRoom(loan, roomId) {
  return returnableItems(loan.items).some((item) => item.homeRoom.id === roomId);
}

// S12 Room page: the open loan to return to this room, or null when there is none.
// Several matching loans: the one due first (earliest dueAt). One door scan returns one loan;
// for the next loan the student scans the door again.
export function loanForRoom(openLoans, roomId) {
  const matching = openLoans.filter((loan) => belongsInRoom(loan, roomId));
  matching.sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
  return matching[0] ?? null;
}
