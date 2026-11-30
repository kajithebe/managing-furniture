import Button from '../../components/ui/Button.jsx';
import { lastChangedText } from './lastChanged.js';

// Bottom of the Loan rules and Categories tabs (A1): who changed the tab last on the left,
// "Save changes" on the right. The line is hidden before the first change (lastChanged is
// null). Save changes stays disabled until something on the tab has changed.
export default function SettingsFooter({ lastChanged, canSave, saving, onSave }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <p className="text-xs text-muted">{lastChangedText(lastChanged)}</p>
      <Button onClick={onSave} disabled={!canSave} aria-busy={saving}>
        Save changes
      </Button>
    </div>
  );
}
