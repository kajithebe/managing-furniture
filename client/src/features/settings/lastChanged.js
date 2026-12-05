const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Last changed by Sebastian Lindsten, 5 Nov 2026" under the Settings tabs (A1), from the
// API's lastChanged { at, by { id, name } }. Null before the first change, so the tab hides
// the line then (decided 26 Nov 2026).
export function lastChangedText(lastChanged) {
  if (!lastChanged) return null;
  const date = new Date(lastChanged.at);
  const day = `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  return `Last changed by ${lastChanged.by.name ?? '—'}, ${day}`;
}
