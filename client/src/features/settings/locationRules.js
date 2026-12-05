import { usedByText } from './listActions.js';

// Why Archive or Restore is disabled on the Locations tab, or null when it is possible.
// The same rules as the server (409 LOCATION_IN_USE, PARENT_ARCHIVED), so the buttons and
// the server agree; the server still checks, in case the page is out of date.

function count(number, word) {
  return number === 1 ? `1 ${word}` : `${number} ${word}s`;
}

function activeCount(entries) {
  return entries.filter((entry) => !entry.archived).length;
}

export function campusArchiveBlocked(campus) {
  const buildings = activeCount(campus.buildings);
  return buildings > 0 ? `Has ${count(buildings, 'building')}` : null;
}

export function buildingArchiveBlocked(building) {
  const rooms = activeCount(building.rooms);
  return rooms > 0 ? `Has ${count(rooms, 'room')}` : null;
}

export function roomArchiveBlocked(room) {
  if (room.itemCount > 0) return usedByText(room.itemCount);
  if (room.openLoanCount > 0) return `Room of ${count(room.openLoanCount, 'open loan')}`;
  return null;
}

// A building of an archived campus, or a room of an archived building.
export function restoreBlocked(parentName, parent) {
  return parent?.archived ? `Restore ${parentName} first` : null;
}
