import { useId, useState } from 'react';
import { bulkAddRooms } from '../../api/settings.js';
import Modal from '../../components/ui/Modal.jsx';
import { BULK_ROOMS_MAX, NAME_MAX, roomCount, splitRoomNames } from './bulkRooms.js';

// A1 "Bulk add rooms" (MF-30; no pop-up for it in the Figma design, so it follows P6
// "Add new room"): the building it adds to, a box to paste the room list into, and the number of
// rooms found. "Add N rooms" saves them all in one request; onAdded(result) gets
// { created, skipped }. The pop-up cannot be closed while saving.
export default function BulkAddRoomsDialog({ building, onAdded, onClose }) {
  const id = useId();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');

  const names = splitRoomNames(text);
  const tooLong = names.find((name) => name.length > NAME_MAX);
  let error = '';
  if (names.length > BULK_ROOMS_MAX) {
    error = `At most ${BULK_ROOMS_MAX} rooms at a time.`;
  } else if (tooLong) {
    error = `Room names can be at most ${NAME_MAX} characters: ${tooLong.slice(0, 20)}…`;
  }
  const valid = names.length > 0 && !error;

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    setServerError('');
    try {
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
  else if (valid) saveLabel = `Add ${roomCount(names.length)}`;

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
          Room names *
        </label>
        <textarea
          id={id}
          value={text}
          rows={8}
          placeholder={'D501\nD502\nD503'}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setText(event.target.value);
            setServerError('');
          }}
          className={`block w-full rounded border bg-surface px-3 py-2 font-mono text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            error ? 'border-danger' : 'border-line'
          }`}
        />
        <p id={`${id}-hint`} className="text-xs text-muted">
          One room per line, or separate them with commas. At most {BULK_ROOMS_MAX} at a time. Rooms
          that already exist are skipped.
        </p>
        {error && (
          <p id={`${id}-error`} className="text-xs text-danger">
            ! {error}
          </p>
        )}
      </div>

      <p role="status" className="text-sm text-ink">
        {names.length > 0 ? `${roomCount(names.length)} found` : ''}
      </p>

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
