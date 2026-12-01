import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLocations, updateLocation } from '../../api/settings.js';
import Button from '../../components/ui/Button.jsx';
import Checkbox from '../../components/ui/Checkbox.jsx';
import LoadError from '../../components/ui/LoadError.jsx';
import Toast from '../../components/ui/Toast.jsx';
import AddEntryDialog from '../items/AddEntryDialog.jsx';
import BulkAddRoomsDialog from './BulkAddRoomsDialog.jsx';
import { bulkResultText } from './bulkRooms.js';
import { lastChangedText } from './lastChanged.js';
import LocationActions from './LocationActions.jsx';
import LocationCard from './LocationCard.jsx';
import {
  buildingArchiveBlocked,
  campusArchiveBlocked,
  restoreBlocked,
  roomArchiveBlocked,
} from './locationRules.js';

// /admin/settings/locations – A1 Locations (MF-30): three cards side by side. Choosing a campus
// shows its buildings, choosing a building shows its rooms; the first one is chosen at the start.
// "+ Add campus / building / room" open the same P4–P6 pop-ups as "+ Add new" on the item form;
// Rename opens the same pop-up with the entry's values (P7). Archive is disabled while the entry
// is in use (the reason shows on hover). "Bulk add rooms" adds a pasted list of rooms to the
// chosen building. Ticking rooms and "Print door labels" opens the M8 print page (MF-09) with
// those rooms; archived rooms can be printed too (02 › Labels). Every action saves at once.
// Built differently from the A1 design (agreed with Kaji 30 Nov 2026): archived entries are
// shown greyed out with a Restore link, so an archive by mistake can be undone; and there is no
// "Save changes" button, only "Last changed by …".
// SettingsPage shows the heading and the tabs above it.
// The labels page prints at most 200 labels at a time (02 › Labels).
const LABELS_MAX = 200;

export default function LocationsTab() {
  const navigate = useNavigate();
  // A new value loads the tree again, e.g. after a change. The old tree stays on screen meanwhile.
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ data: null, failed: false });
  const [campusId, setCampusId] = useState(null);
  const [buildingId, setBuildingId] = useState(null);
  // The open pop-up: { kind, parent? } to add, { kind, parent?, entry } to rename,
  // { kind: 'bulk' } for Bulk add rooms; null if none.
  const [dialog, setDialog] = useState(null);
  // What Bulk add rooms did, shown until the next action (too long for a toast).
  const [bulkResult, setBulkResult] = useState('');
  // Ticked rooms for "Print door labels", in the order they were ticked. They belong to one
  // building: choosing another campus or building clears them (see chooseCampus/chooseBuilding).
  const [selection, setSelection] = useState({ buildingId: null, roomIds: [] });
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getLocations({ signal: controller.signal })
      .then((data) => setResult({ data, failed: false }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ data: null, failed: true });
      });
    return () => controller.abort();
  }, [reloadKey]);

  function reload() {
    setReloadKey((current) => current + 1);
  }

  // Archive (archived = true) or Restore (false), at once.
  async function setArchived(kind, entry, archived) {
    setError('');
    setBulkResult('');
    try {
      await updateLocation(kind, entry.id, { archived });
      setToast(`${entry.name} ${archived ? 'archived' : 'restored'}`);
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  if (result.failed) {
    return (
      <LoadError
        message="Couldn't load the locations. Try again."
        text="We couldn't load the campuses, buildings and rooms."
        onRetry={() => {
          setResult({ data: null, failed: false });
          reload();
        }}
      />
    );
  }

  if (!result.data) {
    return <p className="text-sm text-muted">Loading…</p>;
  }

  // The chosen campus and building, or the first one when nothing is chosen yet.
  const { campuses } = result.data;
  const campus = campuses.find((entry) => entry.id === campusId) ?? campuses[0] ?? null;
  const buildings = campus?.buildings ?? [];
  const building = buildings.find((entry) => entry.id === buildingId) ?? buildings[0] ?? null;
  const rooms = building?.rooms ?? [];
  const selectedRoomIds = selection.buildingId === building?.id ? selection.roomIds : [];

  function toggleRoom(roomId, checked) {
    const others = selectedRoomIds.filter((id) => id !== roomId);
    setSelection({ buildingId: building.id, roomIds: checked ? [...others, roomId] : others });
  }

  const noSelection = { buildingId: null, roomIds: [] };

  function chooseCampus(id) {
    setCampusId(id);
    setBuildingId(null);
    setSelection(noSelection);
  }

  function chooseBuilding(id) {
    setBuildingId(id);
    if (id !== building?.id) setSelection(noSelection);
  }

  function printDoorLabels() {
    navigate(`/mod/labels?type=rooms&ids=${selectedRoomIds.join(',')}`);
  }

  // The line at the top of the P5 / P6 pop-ups: where the building or room is added.
  const campusParent = campus && { id: campus.id, text: `Campus: ${campus.name}` };
  const buildingParent = building && {
    id: building.id,
    text: `${campus.name} · Building ${building.name}`,
  };

  function actions(kind, blocked, restore, parent) {
    return function renderActions(entry) {
      return (
        <LocationActions
          entry={entry}
          archiveBlocked={blocked(entry)}
          restoreBlocked={restore}
          onRename={() => setDialog({ kind, parent, entry })}
          onArchive={(target, archived) => setArchived(kind, target, archived)}
        />
      );
    };
  }

  // After "+ Add …" or Rename: close, say so, load again, and choose a new campus or building.
  function saved(entry) {
    const { kind, entry: renamed } = dialog;
    setDialog(null);
    setToast(`${entry.name} ${renamed ? 'saved' : 'added'}`);
    if (!renamed && kind === 'campus') {
      setCampusId(entry.id);
      setBuildingId(null);
    }
    if (!renamed && kind === 'building') setBuildingId(entry.id);
    reload();
  }

  return (
    <>
      <div className="grid items-start gap-4 md:grid-cols-3">
        <LocationCard
          title="Campuses"
          header={
            <div>
              <Button onClick={() => setDialog({ kind: 'campus' })}>+ Add campus</Button>
            </div>
          }
          entries={campuses}
          label={(entry) => `${entry.name} · ${entry.code}`}
          selectedId={campus?.id}
          onSelect={chooseCampus}
          actions={actions('campus', campusArchiveBlocked, null)}
          emptyText="No campuses yet."
        />

        <LocationCard
          title="Buildings"
          header={
            <div>
              <Button
                disabled={!campus || campus.archived}
                onClick={() => setDialog({ kind: 'building', parent: campusParent })}
              >
                + Add building
              </Button>
            </div>
          }
          entries={buildings}
          selectedId={building?.id}
          onSelect={chooseBuilding}
          actions={actions(
            'building',
            buildingArchiveBlocked,
            restoreBlocked(campus?.name, campus),
            campusParent,
          )}
          emptyText={campus ? `No buildings in ${campus.name} yet.` : 'Add a campus first.'}
        />

        <LocationCard
          title="Rooms"
          header={
            <div>
              <Button
                disabled={!building || building.archived}
                onClick={() => setDialog({ kind: 'room', parent: buildingParent })}
              >
                + Add room
              </Button>
            </div>
          }
          entries={rooms}
          renderEntry={(room) => (
            <Checkbox
              id={`room-${room.id}`}
              label={
                <span className={room.archived ? 'text-muted' : undefined}>
                  {room.name}
                  {room.archived && <span className="ml-2 text-xs">Archived</span>}
                </span>
              }
              checked={selectedRoomIds.includes(room.id)}
              onChange={(event) => toggleRoom(room.id, event.target.checked)}
            />
          )}
          actions={actions(
            'room',
            roomArchiveBlocked,
            restoreBlocked(building && `building ${building.name}`, building),
            buildingParent,
          )}
          emptyText={
            building ? `No rooms in building ${building.name} yet.` : 'Add a building first.'
          }
          footer={
            <div className="flex flex-col items-start gap-2">
              {selectedRoomIds.length > LABELS_MAX && (
                <p role="alert" className="text-xs text-danger">
                  ! You can print up to {LABELS_MAX} labels at a time.
                </p>
              )}
              <Button
                variant="secondary"
                disabled={!building || building.archived}
                onClick={() => {
                  setBulkResult('');
                  setDialog({ kind: 'bulk' });
                }}
              >
                Bulk add rooms
              </Button>
              <Button
                disabled={selectedRoomIds.length === 0 || selectedRoomIds.length > LABELS_MAX}
                aria-describedby="locations-selected-rooms"
                onClick={printDoorLabels}
              >
                Print door labels
              </Button>
              <p id="locations-selected-rooms" className="text-xs text-muted">
                {selectedRoomIds.length === 0
                  ? 'Tick rooms to print their door labels.'
                  : `${selectedRoomIds.length === 1 ? '1 room' : `${selectedRoomIds.length} rooms`} selected`}
              </p>
            </div>
          }
        />
      </div>

      {bulkResult && (
        <p role="status" className="mt-4 rounded-card bg-brand-tint px-4 py-3 text-sm text-ink">
          i {bulkResult}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
          ! {error}
        </p>
      )}

      <p className="mt-4 text-xs text-muted">{lastChangedText(result.data.lastChanged)}</p>

      <Toast className="mt-4" message={toast} onDismiss={() => setToast('')} />

      {dialog?.kind === 'bulk' && (
        <BulkAddRoomsDialog
          building={buildingParent}
          rooms={rooms}
          onAdded={(bulk) => {
            setDialog(null);
            setBulkResult(bulkResultText(bulk));
            reload();
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog && dialog.kind !== 'bulk' && (
        <AddEntryDialog
          kind={dialog.kind}
          parent={dialog.parent}
          entry={dialog.entry}
          submit={
            dialog.entry ? (body) => updateLocation(dialog.kind, dialog.entry.id, body) : undefined
          }
          onAdded={saved}
          // "Use D575": the entry already exists, so there is nothing to add.
          onUse={dialog.entry ? undefined : () => setDialog(null)}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
