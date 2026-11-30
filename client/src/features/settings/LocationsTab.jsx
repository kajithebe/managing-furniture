import { useEffect, useState } from 'react';
import { getLocations } from '../../api/settings.js';
import LoadError from '../../components/ui/LoadError.jsx';
import { lastChangedText } from './lastChanged.js';
import LocationCard from './LocationCard.jsx';

// /admin/settings/locations – A1 Locations (MF-30): three cards side by side. Choosing a campus
// shows its buildings, choosing a building shows its rooms; the first one is chosen at the start.
// Built differently from the A1 design (agreed with Kaji 30 Nov 2026): archived entries are
// shown greyed out with a Restore link, so an archive by mistake can be undone; and every
// action saves at once, so there is no "Save changes" button, only "Last changed by …".
// SettingsPage shows the heading and the tabs above it.
export default function LocationsTab() {
  // A new value loads the tree again, e.g. after a change. The old tree stays on screen meanwhile.
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ data: null, failed: false });
  const [campusId, setCampusId] = useState(null);
  const [buildingId, setBuildingId] = useState(null);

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

  return (
    <>
      <div className="grid items-start gap-4 md:grid-cols-3">
        <LocationCard
          title="Campuses"
          entries={campuses}
          label={(entry) => `${entry.name} · ${entry.code}`}
          selectedId={campus?.id}
          onSelect={(id) => {
            setCampusId(id);
            setBuildingId(null);
          }}
          emptyText="No campuses yet."
        />

        <LocationCard
          title="Buildings"
          entries={buildings}
          selectedId={building?.id}
          onSelect={setBuildingId}
          emptyText={campus ? `No buildings in ${campus.name} yet.` : 'Add a campus first.'}
        />

        <LocationCard
          title="Rooms"
          entries={rooms}
          emptyText={
            building ? `No rooms in building ${building.name} yet.` : 'Add a building first.'
          }
        />
      </div>

      <p className="mt-4 text-xs text-muted">{lastChangedText(result.data.lastChanged)}</p>
    </>
  );
}
