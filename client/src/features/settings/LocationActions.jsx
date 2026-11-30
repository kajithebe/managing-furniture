import { linkButton } from './listActions.js';

// "Rename · Archive" under each campus, building and room on the Locations tab (A1), or
// "Restore" for an archived entry (built differently from A1, agreed with Kaji 30 Nov 2026).
// archiveBlocked / restoreBlocked: why the action is not possible right now (e.g. "Used by
// 12 items", "Restore Karaportti first"), or null. A blocked action is shown disabled like
// Archive on the Categories tab: hovering shows the reason, and screen readers hear it too.
export default function LocationActions({
  entry,
  archiveBlocked,
  restoreBlocked,
  onRename,
  onArchive,
}) {
  const small = `${linkButton} text-xs`;

  if (entry.archived) {
    return (
      <span className="flex items-center gap-1 text-xs text-muted">
        <span title={restoreBlocked ?? undefined}>
          <button
            type="button"
            className={small}
            disabled={Boolean(restoreBlocked)}
            aria-label={
              restoreBlocked
                ? `Restore ${entry.name}, not possible: ${restoreBlocked}`
                : `Restore ${entry.name}`
            }
            onClick={() => onArchive(entry, false)}
          >
            Restore
          </button>
        </span>
      </span>
    );
  }

  return (
    <span className="flex items-center gap-1 text-xs text-muted">
      <button
        type="button"
        className={small}
        aria-label={`Rename ${entry.name}`}
        onClick={() => onRename(entry)}
      >
        Rename
      </button>
      <span aria-hidden="true">·</span>
      <span title={archiveBlocked ?? undefined}>
        <button
          type="button"
          className={small}
          disabled={Boolean(archiveBlocked)}
          aria-label={
            archiveBlocked
              ? `Archive ${entry.name}, not possible: ${archiveBlocked}`
              : `Archive ${entry.name}`
          }
          onClick={() => onArchive(entry, true)}
        >
          Archive
        </button>
      </span>
    </span>
  );
}
