import Button from '../../components/ui/Button.jsx';
import Table from '../../components/ui/Table.jsx';
import Toggle from '../../components/ui/Toggle.jsx';
import { linkButton, usedByText } from './listActions.js';

// A1 Categories table: Name, Short code, Auto-approve, Items using it, Actions.
// autoApprove: the switch values not saved yet ({ [id]: true | false }); they are saved with
// "Save changes". Archive and Restore act at once.
// Archive is disabled while items use the category ("Used by 214 items").
export default function CategoriesTable({
  categories,
  showArchived,
  autoApprove,
  onAutoApproveChange,
  onArchive,
  onAdd,
  onShowArchivedChange,
}) {
  const rows = categories.filter((category) => showArchived || !category.archived);

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (category) => (
        <>
          {category.name}
          {category.archived && <span className="ml-2 text-xs text-muted">Archived</span>}
        </>
      ),
    },
    {
      key: 'code',
      header: 'Short code',
      render: (category) => <span className="font-mono">{category.code}</span>,
    },
    {
      key: 'autoApprove',
      header: 'Auto-approve',
      render: (category) => (
        <Toggle
          id={`auto-approve-${category.id}`}
          label={`Auto-approve ${category.name}`}
          hideLabel
          checked={autoApprove[category.id] ?? category.autoApprove}
          onChange={(value) => onAutoApproveChange(category, value)}
        />
      ),
    },
    { key: 'itemCount', header: 'Items using it' },
    {
      key: 'actions',
      header: 'Actions',
      render: (category) => {
        if (category.archived) {
          return (
            <button type="button" className={linkButton} onClick={() => onArchive(category, false)}>
              Restore
            </button>
          );
        }
        const inUse = category.itemCount > 0;
        return (
          <span title={inUse ? usedByText(category.itemCount) : undefined}>
            <button
              type="button"
              className={linkButton}
              disabled={inUse}
              aria-label={
                inUse
                  ? `Archive ${category.name}, not possible: ${usedByText(category.itemCount)}`
                  : `Archive ${category.name}`
              }
              onClick={() => onArchive(category, true)}
            >
              Archive
            </button>
          </span>
        );
      },
    },
  ];

  return (
    <section aria-labelledby="categories-heading">
      <div className="flex items-center justify-between gap-4">
        <h2 id="categories-heading" className="text-base font-semibold text-ink">
          Categories
        </h2>
        <div className="flex items-center gap-6">
          <Toggle
            id="show-archived"
            label="Show archived"
            checked={showArchived}
            onChange={onShowArchivedChange}
          />
          <Button onClick={onAdd}>+ Add category</Button>
        </div>
      </div>

      <Table
        className="mt-4"
        caption="Categories"
        columns={columns}
        rows={rows}
        emptyText="No categories yet."
      />
    </section>
  );
}
