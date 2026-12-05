import { useState } from 'react';
import { saveCodeScheme } from '../../api/codeScheme.js';
import Modal from '../../components/ui/Modal.jsx';

// "Save new code format?" pop-up (Asset codes · Save format confirmation): the warning before
// a new format is saved. It applies only to items created afterwards; existing codes never change.
// scheme: the format to save; code: its preview with running number 1, e.g. KAR-CHR-00001.
// onSaved gets the PUT reply ({ scheme, format, defaultScheme, lastChanged }).
export default function SaveFormatDialog({ scheme, code, onClose, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setSaving(true);
    setError('');
    try {
      onSaved(await saveCodeScheme(scheme));
    } catch (err) {
      // e.g. CODE_TOO_LONG after a longer short code was added meanwhile, or no connection:
      // the pop-up stays open with the server's message.
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title="Save new code format?"
      onClose={onClose}
      onSave={save}
      saveLabel="Save format"
      saveDisabled={saving}
    >
      <p className="text-[15px] text-ink">Use {code} for new items from now on?</p>
      <p className="rounded-card bg-brand-tint px-4 py-3 text-sm text-ink">
        <span aria-hidden="true" className="mr-2 text-brand">
          i
        </span>
        New codes use this format. Existing items keep their codes and labels.
      </p>
      {error && (
        <p role="alert" className="rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
          ! {error}
        </p>
      )}
    </Modal>
  );
}
