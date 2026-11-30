import { linkButton, usedByText } from './listActions.js';

// The Archive / Restore row action of the Categories, Brands and Colours tables (A1).
// An archived entry gets Restore. Archive is disabled while items use the entry; hovering
// shows "Used by 214 items", and screen readers hear the same reason.
// onArchive(entry, archived) is called with true for Archive and false for Restore.
export default function ArchiveAction({ entry, onArchive }) {
  if (entry.archived) {
    return (
      <button type="button" className={linkButton} onClick={() => onArchive(entry, false)}>
        Restore
      </button>
    );
  }

  const inUse = entry.itemCount > 0;
  return (
    <span title={inUse ? usedByText(entry.itemCount) : undefined}>
      <button
        type="button"
        className={linkButton}
        disabled={inUse}
        aria-label={
          inUse
            ? `Archive ${entry.name}, not possible: ${usedByText(entry.itemCount)}`
            : `Archive ${entry.name}`
        }
        onClick={() => onArchive(entry, true)}
      >
        Archive
      </button>
    </span>
  );
}
