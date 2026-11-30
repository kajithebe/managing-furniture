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
