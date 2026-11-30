import { useEffect, useState } from 'react';
import { getAdminLists, updateListEntry } from '../../api/settings.js';
import LoadError from '../../components/ui/LoadError.jsx';
import Toast from '../../components/ui/Toast.jsx';
import AddEntryDialog from '../items/AddEntryDialog.jsx';
import CategoriesTable from './CategoriesTable.jsx';
import EntryListCard from './EntryListCard.jsx';
import SettingsFooter from './SettingsFooter.jsx';

// /admin/settings/categories – A1 Categories: the categories with their Auto-approve switch
// (saved with "Save changes"), then the Brands and Colours cards. "+ Add category / brand /
// colour" open the P1–P3 pop-ups from "+ Add new", and Edit opens the same pop-up with the
// entry's name and short code; Archive (only when no item uses the entry) and Restore (with
// "Show archived") act at once.
// SettingsPage shows the heading and the tabs above it.
export default function CategoriesTab() {
  // A new value loads the lists again, e.g. after a save. The old lists stay on screen meanwhile.
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, data: null, failed: false });
  const [showArchived, setShowArchived] = useState(false);
  // Auto-approve switches changed but not saved yet: { [categoryId]: true | false }.
  const [autoApprove, setAutoApprove] = useState({});
  // The open pop-up: { kind } to add, { kind, entry } to edit; null when none is open.
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getAdminLists({ signal: controller.signal })
      .then((data) => setResult({ key: reloadKey, data, failed: false }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ key: reloadKey, data: null, failed: true });
      });
    return () => controller.abort();
  }, [reloadKey]);

  function reload() {
    setReloadKey((current) => current + 1);
  }

  // A switch set back to its saved value is no longer a change.
  function changeAutoApprove(category, value) {
    setError('');
    setAutoApprove((current) => {
      const next = { ...current };
      if (value === category.autoApprove) delete next[category.id];
      else next[category.id] = value;
      return next;
    });
  }

  // "Save changes": one request per changed switch. A switch that was saved is removed from
  // the changes at once, so after an error only the unsaved ones are still marked.
  async function saveChanges() {
    setSaving(true);
    setError('');
    try {
      for (const [id, value] of Object.entries(autoApprove)) {
        await updateListEntry('category', Number(id), { autoApprove: value });
        setAutoApprove((current) => {
          const next = { ...current };
          delete next[id];
          return next;
        });
      }
      setToast('Changes saved');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      reload();
    }
  }

  // Archive (archived = true) or Restore (false), at once.
  async function setArchived(kind, entry, archived) {
    setError('');
    try {
      await updateListEntry(kind, entry.id, { archived });
      setToast(`${entry.name} ${archived ? 'archived' : 'restored'}`);
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  if (result.failed) {
    return (
      <LoadError
        message="Couldn't load the categories. Try again."
        text="We couldn't load the categories, brands and colours."
        onRetry={() => {
          setResult({ key: -1, data: null, failed: false });
          reload();
        }}
      />
    );
  }

  if (!result.data) {
    return <p className="text-sm text-muted">Loading…</p>;
  }

  const lists = result.data;

  return (
    <>
      <CategoriesTable
        categories={lists.categories}
        showArchived={showArchived}
        autoApprove={autoApprove}
        onAutoApproveChange={changeAutoApprove}
        onArchive={(category, archived) => setArchived('category', category, archived)}
        onAdd={() => setDialog({ kind: 'category' })}
        onEdit={(category) => setDialog({ kind: 'category', entry: category })}
        onShowArchivedChange={setShowArchived}
      />

      <EntryListCard
        title="Brands"
        addLabel="+ Add brand"
        entries={lists.brands}
        showArchived={showArchived}
        onAdd={() => setDialog({ kind: 'brand' })}
        onEdit={(brand) => setDialog({ kind: 'brand', entry: brand })}
        onArchive={(brand, archived) => setArchived('brand', brand, archived)}
      />

      <EntryListCard
        title="Colours"
        addLabel="+ Add colour"
        entries={lists.colours}
        showArchived={showArchived}
        onAdd={() => setDialog({ kind: 'colour' })}
        onEdit={(colour) => setDialog({ kind: 'colour', entry: colour })}
        onArchive={(colour, archived) => setArchived('colour', colour, archived)}
      />

      {error && (
        <p role="alert" className="mt-4 rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
          ! {error}
        </p>
      )}

      <SettingsFooter
        lastChanged={lists.lastChanged}
        canSave={Object.keys(autoApprove).length > 0 && !saving}
        saving={saving}
        onSave={saveChanges}
      />

      <Toast className="mt-4" message={toast} onDismiss={() => setToast('')} />

      {dialog && !dialog.entry && (
        <AddEntryDialog
          kind={dialog.kind}
          onAdded={(entry) => {
            setDialog(null);
            setToast(`${entry.name} added`);
            reload();
          }}
          // "Use Chair": the entry already exists, so there is nothing to add.
          onUse={() => setDialog(null)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.entry && (
        <AddEntryDialog
          kind={dialog.kind}
          entry={dialog.entry}
          submit={(body) => updateListEntry(dialog.kind, dialog.entry.id, body)}
          onAdded={(entry) => {
            if (dialog.kind === 'category') changeAutoApprove(entry, entry.autoApprove);
            setDialog(null);
            setToast(`${entry.name} saved`);
            reload();
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
