import Card from '../../components/ui/Card.jsx';

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

// One of the three cards on the Locations tab (A1): Campuses, Buildings or Rooms.
// The heading, an optional `header` (the "+ Add …" button), the entries, and `footer` below.
// With onSelect, each name is a button and the selected one is shown in brand colour, as in
// A1 (the selected campus shows its buildings, the selected building its rooms). Archived
// entries are greyed out with "Archived" after the name.
// renderEntry(entry) replaces the default name, e.g. the room checkboxes.
export default function LocationCard({
  title,
  header,
  entries,
  label = (entry) => entry.name,
  selectedId,
  onSelect,
  renderEntry,
  actions,
  emptyText,
  footer,
}) {
  const headingId = `locations-${title.toLowerCase()}-heading`;

  return (
    <Card as="section" aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="text-base font-semibold text-ink">
        {title}
      </h2>
      {header}

      {entries.length === 0 ? (
        <p className="text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => (
            <li key={entry.id}>
              {renderEntry ? (
                renderEntry(entry)
              ) : onSelect ? (
                <button
                  type="button"
                  aria-pressed={entry.id === selectedId}
                  onClick={() => onSelect(entry.id)}
                  className={`min-h-11 text-left text-[15px] ${focusRing} ${
                    entry.id === selectedId ? 'font-semibold' : ''
                  } ${entry.archived ? 'text-muted' : entry.id === selectedId ? 'text-brand' : 'text-ink'}`}
                >
                  {label(entry)}
                  {entry.archived && <span className="ml-2 text-xs text-muted">Archived</span>}
                </button>
              ) : (
                <span className={`text-[15px] ${entry.archived ? 'text-muted' : 'text-ink'}`}>
                  {label(entry)}
                  {entry.archived && <span className="ml-2 text-xs">Archived</span>}
                </span>
              )}
              {actions?.(entry)}
            </li>
          ))}
        </ul>
      )}

      {footer}
    </Card>
  );
}
