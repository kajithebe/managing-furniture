import ArchiveAction from './ArchiveAction.jsx';
import { linkButton } from './listActions.js';

// "Edit / Archive" in the Actions column of the Categories, Brands and Colours tables (A1).
// Edit opens the "+ Add new" pop-up with the entry's name and short code.
export default function RowActions({ entry, onEdit, onArchive }) {
  return (
    <span className="flex items-center gap-4">
      <button
        type="button"
        className={linkButton}
        aria-label={`Edit ${entry.name}`}
        onClick={() => onEdit(entry)}
      >
        Edit
      </button>
      <ArchiveAction entry={entry} onArchive={onArchive} />
    </span>
  );
}
