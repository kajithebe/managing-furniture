import { useId, useState } from 'react';
import { bulkAddRooms } from '../../api/settings.js';
import Modal from '../../components/ui/Modal.jsx';
import {
  BULK_ROOMS_MAX,
  NAME_MAX,
  bulkPreviewText,
  compareWithRooms,
  roomCount,
  splitRoomNames,
} from './bulkRooms.js';

// P8 "Bulk add rooms" (figma-3 pop-ups, page 11; MF-30): the building it adds to, a box to paste
// the room list into, and before saving an info box with how many rooms will be added and which
// already exist in the building (`rooms`, archived ones included) and will be skipped.
// "Add 12 rooms" counts only the new rooms and saves them in one request; onAdded(result) gets
// { created, skipped }. The pop-up cannot be closed while saving.
export default function BulkAddRoomsDialog({ building, rooms, onAdded, onClose }) {
  const id = useId();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');

  const names = splitRoomNames(text);
  const preview = compareWithRooms(names, rooms);
  const tooLong = names.find((name) => name.length > NAME_MAX);
  let error = '';
  if (names.length > BULK_ROOMS_MAX) {
    error = `At most ${BULK_ROOMS_MAX} rooms at a time.`;
  } else if (tooLong) {
    error = `Room names can be at most ${NAME_MAX} characters: ${tooLong.slice(0, 20)}…`;
  }
  const valid = preview.toAdd.length > 0 && !error;

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    setServerError('');
    try {
      // The whole list goes to the server, which checks the existing rooms again.
      onAdded(await bulkAddRooms(building.id, names));
    } catch (err) {
      setSaving(false);
      setServerError(err.code === 'DUPLICATE_NAME' ? err.message : "Couldn't save. Try again.");
    }
  }

  function close() {
    if (!saving) onClose();
  }

  let saveLabel = 'Add rooms';
  if (saving) saveLabel = 'Saving…';
  else if (valid) saveLabel = `Add ${roomCount(preview.toAdd.length)}`;

  return (
    <Modal
      open
      title="Bulk add rooms"
      onClose={close}
      onSave={save}
      saveLabel={saveLabel}
      saveDisabled={!valid || saving}
    >
      <p className="text-[15px] text-muted">{building.text}</p>

      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          Room names, one per line or separated by commas
        </label>
        <textarea
          id={id}
          value={text}
          rows={4}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setText(event.target.value);
            setServerError('');
          }}
          className={`block w-full rounded border bg-surface px-3 py-2 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            error ? 'border-danger' : 'border-line'
          }`}
        />
        {error && (
          <p id={`${id}-error`} className="text-xs text-danger">
            ! {error}
          </p>
        )}
      </div>

      <div role="status">
        {names.length > 0 && !error && (
          <p className="rounded-card bg-brand-tint px-4 py-3 text-sm text-ink">
            i {bulkPreviewText(preview)}
          </p>
        )}
      </div>

      {serverError && (
        <p role="alert" className="rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
          ! {serverError}
        </p>
      )}
      {saving && (
        <p role="status" className="text-xs text-muted">
          Saving… This pop-up cannot be closed.
        </p>
      )}
    </Modal>
  );
}
