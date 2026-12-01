// Bulk add rooms (A1, MF-30): reading the pasted list and the result line.

export const BULK_ROOMS_MAX = 200;
export const NAME_MAX = 60;

// The pasted text as room names: one per line or separated by commas, spaces trimmed, empty
// ones dropped, and a name pasted twice (ignoring case) kept once, as the server does.
export function splitRoomNames(text) {
  const seen = new Set();
  return text
    .split(/[\n,]+/)
    .map((name) => name.trim())
    .filter((name) => {
      const key = name.toLowerCase();
      if (!name || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function roomCount(count) {
  return count === 1 ? '1 room' : `${count} rooms`;
}

// "Added 4 rooms · skipped D569 (already exists), D512 (archived – restore it instead)"
// from the reply { created, skipped: [{ name, archived }] } (MF-30, agreed with Kaji 30 Nov 2026).
export function bulkResultText({ created, skipped }) {
  const parts = [`Added ${roomCount(created.length)}`];
  if (skipped.length > 0) {
    const names = skipped.map(
      (room) =>
        `${room.name} (${room.archived ? 'archived – restore it instead' : 'already exists'})`,
    );
    parts.push(`skipped ${names.join(', ')}`);
  }
  return parts.join(' · ');
}

// The pasted names split into the rooms that will be added and the ones that already exist in
// the building (archived ones included, ignoring case), as the server will do it. `existing`
// uses the saved spelling: "d569" → "D569". → { toAdd: [names], existing: [names] }
export function compareWithRooms(names, rooms) {
  const byKey = new Map(rooms.map((room) => [room.name.toLowerCase(), room.name]));
  const toAdd = [];
  const existing = [];
  for (const name of names) {
    const saved = byKey.get(name.toLowerCase());
    if (saved) existing.push(saved);
    else toAdd.push(name);
  }
  return { toAdd, existing };
}

// P8, before saving: "12 rooms will be added · 2 already exist (D569, D751) and will be skipped"
export function bulkPreviewText({ toAdd, existing }) {
  const added =
    toAdd.length === 0 ? 'No rooms will be added' : `${roomCount(toAdd.length)} will be added`;
  if (existing.length === 0) return added;
  const verb = existing.length === 1 ? 'already exists' : 'already exist';
  return `${added} · ${existing.length} ${verb} (${existing.join(', ')}) and will be skipped`;
}
