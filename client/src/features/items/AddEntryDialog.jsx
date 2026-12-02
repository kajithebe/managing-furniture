import { useEffect, useState } from 'react';
import { createLookupEntry, suggestShortCode } from '../../api/lookups.js';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Select from '../../components/ui/Select.jsx';
import Toggle from '../../components/ui/Toggle.jsx';

// "+ Add new" pop-ups P1–P6 (design-screens › pop-ups). One component for all six lists:
// category, brand, colour and campus have a short code (P1–P4; category also "Approve
// automatically"); building and room have only a name and show where they are added (P5, P6).
// With `entry`, the same pop-up edits that entry (P7 Edit category / brand / colour, from
// Settings › Categories): the fields start with its values, the button is "Save changes", and
// a line says that a new short code is used only for new items. Settings › Locations (MF-30)
// uses it the same way for P7 Edit campus / building / room (Rename). The P7 building and room
// designs also show the short-code line; it is left out there, because they have no short code.
// Where the entry goes (building, room): Settings › Locations passes `parent`, a fixed line
// (P5, P6). The item forms and P13 pass `campuses` instead: the pop-up then asks for the
// campus (building) or campus and building (room) first, starting with `startPlace`
// (changed from P5/P6, agreed by the team 2 Dec 2026).
const ENTRY_KINDS = {
  category: {
    title: 'Add new category',
    editTitle: 'Edit category',
    button: 'Add category',
    hasCode: true,
  },
  brand: { title: 'Add new brand', editTitle: 'Edit brand', button: 'Add brand', hasCode: true },
  colour: {
    title: 'Add new colour',
    editTitle: 'Edit colour',
    button: 'Add colour',
    hasCode: true,
  },
  campus: {
    title: 'Add new campus',
    editTitle: 'Edit campus',
    button: 'Add campus',
    hasCode: true,
  },
  building: {
    title: 'Add new building',
    editTitle: 'Edit building',
    button: 'Add building',
    nameLabel: 'Building name',
  },
  room: {
    title: 'Add new room',
    editTitle: 'Edit room',
    button: 'Add room',
    nameLabel: 'Room name',
  },
};

const CODE_PATTERN = /^[A-Z0-9]{2,5}$/;
const SUGGEST_DELAY_MS = 300;

// kind: a key of ENTRY_KINDS. parent (building, room): { id, text } with text such as
// "Campus: Karaportti" or "Karaportti · Building D". Or campuses (the lookups list with
// buildings) and startPlace { campus, building } (ids as text, may be empty): then the pop-up
// shows the Campus and Building selects. onAdded(entry, place) gets the saved entry,
// onUse(entry, place) the existing one ("Use Chair"; the button is left out without onUse).
// place is the { campus, building } chosen in the pop-up (ids as text), or null with parent.
// Editing: entry is the entry to edit and submit(body) saves { name, code, autoApprove? }
// → the saved entry.
export default function AddEntryDialog({
  kind,
  parent,
  campuses,
  startPlace,
  entry,
  submit,
  onAdded,
  onUse,
  onClose,
}) {
  const config = ENTRY_KINDS[kind];
  const editing = Boolean(entry);
  // The Campus (building, room) and Building (room) selects, shown only with `campuses`.
  const choosesPlace = Boolean(campuses) && (kind === 'building' || kind === 'room');
  const [place, setPlace] = useState(() => ({
    campus: startPlace?.campus ?? '',
    building: kind === 'room' ? (startPlace?.building ?? '') : '',
  }));
  const [name, setName] = useState(entry?.name ?? '');
  const [nameTouched, setNameTouched] = useState(false);
  const [code, setCode] = useState(entry?.code ?? '');
  // Once the user types a code, the suggestion no longer replaces it. An edited entry already
  // has its code: P7 shows it as the suggestion, and no new suggestion is fetched.
  const [codeEdited, setCodeEdited] = useState(editing);
  const [suggested, setSuggested] = useState(entry?.code ?? '');
  const [autoApprove, setAutoApprove] = useState(entry?.autoApprove ?? false);
  const [saving, setSaving] = useState(false);
  // { field: 'name' | 'code' | 'form', message, existing? }
  const [serverError, setServerError] = useState(null);

  // Suggested short code ("Suggested: CHR · you can change it"), a moment after typing stops.
  const trimmedName = name.trim();
  useEffect(() => {
    if (editing || !config.hasCode || !trimmedName) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      suggestShortCode(kind, trimmedName, { signal: controller.signal })
        .then((result) => {
          setSuggested(result.code);
          if (!codeEdited) setCode(result.code);
        })
        .catch(() => {});
    }, SUGGEST_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [kind, config.hasCode, trimmedName, codeEdited, editing]);

  const chosenCampus = choosesPlace
    ? campuses.find((campus) => String(campus.id) === place.campus)
    : undefined;
  const chosenBuilding = chosenCampus?.buildings.find(
    (building) => String(building.id) === place.building,
  );
  const placeChosen = !choosesPlace || (kind === 'building' ? chosenCampus : chosenBuilding);

  const nameError = nameTouched && !trimmedName ? `Enter a ${kind} name` : undefined;
  const valid = trimmedName && placeChosen && (!config.hasCode || CODE_PATTERN.test(code));
  // Editing without a change: nothing to save.
  const unchanged =
    editing &&
    trimmedName === entry.name &&
    (!config.hasCode || code === entry.code) &&
    (kind !== 'category' || autoApprove === entry.autoApprove);

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    setServerError(null);
    const body = { name: trimmedName };
    if (config.hasCode) body.code = code;
    if (kind === 'category') body.autoApprove = autoApprove;
    if (kind === 'building') body.campusId = choosesPlace ? chosenCampus.id : parent.id;
    if (kind === 'room') body.buildingId = choosesPlace ? chosenBuilding.id : parent.id;
    try {
      onAdded(await (submit ? submit(body) : createLookupEntry(kind, body)), chosenPlace());
    } catch (error) {
      setSaving(false);
      if (error.code === 'DUPLICATE_NAME') {
        setServerError({ field: 'name', message: error.message, existing: error.details.existing });
      } else if (error.code === 'DUPLICATE_CODE' || error.code === 'CODE_TOO_LONG') {
        setServerError({ field: 'code', message: error.message });
      } else {
        setServerError({ field: 'form', message: "Couldn't save. Try again." });
      }
    }
  }

  // The place to select in the form together with the entry, or null with a fixed parent.
  function chosenPlace() {
    return choosesPlace ? { ...place } : null;
  }

  // A name taken in one campus or building may be free in another, so the error goes.
  function changePlace(next) {
    setPlace(next);
    if (serverError?.field === 'name') setServerError(null);
  }

  // P6 "saving": the pop-up cannot be closed while the request runs.
  function close() {
    if (!saving) onClose();
  }

  return (
    <Modal
      open
      title={editing ? config.editTitle : config.title}
      onClose={close}
      onSave={save}
      saveLabel={saving ? 'Saving…' : editing ? 'Save changes' : config.button}
      saveDisabled={!valid || unchanged || saving || serverError?.field === 'name'}
    >
      {!choosesPlace && parent && <p className="text-[15px] text-muted">{parent.text}</p>}

      {choosesPlace && (
        <>
          <Select
            id={`add-${kind}-campus`}
            label="Campus"
            required
            options={campuses.map((campus) => ({ value: String(campus.id), label: campus.name }))}
            value={place.campus}
            disabled={saving}
            onChange={(event) => changePlace({ campus: event.target.value, building: '' })}
          />
          {kind === 'room' && (
            <Select
              id="add-room-building"
              label="Building"
              required
              placeholder={chosenCampus ? 'Choose…' : 'Choose campus'}
              options={(chosenCampus?.buildings ?? []).map((building) => ({
                value: String(building.id),
                label: building.name,
              }))}
              value={place.building}
              disabled={!chosenCampus || saving}
              onChange={(event) => changePlace({ ...place, building: event.target.value })}
            />
          )}
        </>
      )}

      <div className="flex flex-col items-start gap-2">
        <div className="w-full">
          <Input
            id={`add-${kind}-name`}
            label={config.nameLabel ?? 'Name'}
            required
            maxLength={60}
            value={name}
            error={serverError?.field === 'name' ? serverError.message : nameError}
            onChange={(event) => {
              setName(event.target.value);
              if (serverError?.field !== 'form') setServerError(null);
            }}
            onBlur={() => setNameTouched(true)}
          />
        </div>
        {serverError?.existing && onUse && (
          <Button variant="secondary" onClick={() => onUse(serverError.existing, chosenPlace())}>
            Use {serverError.existing.name}
          </Button>
        )}
      </div>

      {config.hasCode && (
        <div>
          <Input
            id={`add-${kind}-code`}
            label="Short code"
            required
            mono
            maxLength={5}
            value={code}
            hint={suggested ? `Suggested: ${suggested} · you can change it` : undefined}
            error={serverError?.field === 'code' ? serverError.message : undefined}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              setCodeEdited(true);
              if (serverError?.field === 'code') setServerError(null);
            }}
          />
          <p className="mt-3 text-xs text-muted">
            2–5 characters · capital letters and digits only · unique in this list
          </p>
        </div>
      )}

      {kind === 'category' && (
        <div>
          <Toggle
            id="add-category-auto-approve"
            label="Approve automatically"
            checked={autoApprove}
            onChange={setAutoApprove}
          />
          <p className="text-xs text-muted">
            On: borrow requests for this category are approved without a moderator
          </p>
        </div>
      )}

      {editing && config.hasCode && (
        <p className="text-sm text-muted">Changing a short code affects only codes of new items.</p>
      )}

      {serverError?.field === 'form' && (
        <p role="alert" className="rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
          ! {serverError.message}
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
