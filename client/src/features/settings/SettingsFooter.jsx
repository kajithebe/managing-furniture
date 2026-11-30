import Button from '../../components/ui/Button.jsx';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Last changed by Sebastian Lindsten, 5 Nov 2026" (A1), written like on the Asset codes tab.
function lastChangedText({ at, by }) {
  const date = new Date(at);
  const day = `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  return `Last changed by ${by.name ?? '—'}, ${day}`;
}

// Bottom of the Loan rules and Categories tabs (A1): who changed the tab last on the left,
// "Save changes" on the right. The line is hidden before the first change (lastChanged is
// null). Save changes stays disabled until something on the tab has changed.
export default function SettingsFooter({ lastChanged, canSave, saving, onSave }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <p className="text-xs text-muted">{lastChanged ? lastChangedText(lastChanged) : ''}</p>
      <Button onClick={onSave} disabled={!canSave} aria-busy={saving}>
        Save changes
      </Button>
    </div>
  );
}
