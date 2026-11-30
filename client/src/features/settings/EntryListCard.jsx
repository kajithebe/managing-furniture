import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import SortableTable from '../dashboard/SortableTable.jsx';
import RowActions from './RowActions.jsx';

// The Brands and Colours cards on the Categories tab (A1): heading, "+ Add brand" /
// "+ Add colour", and a table with Name, Short code, Items using it (all sortable) and
// Actions (Edit / Archive). Edit, Archive and Restore act at once; Archive is disabled while
// items use the entry.
// Archived entries are shown only with "Show archived" (the switch above the Categories table).
export default function EntryListCard({
  title,
  addLabel,
  entries,
  showArchived,
  onAdd,
  onEdit,
  onArchive,
}) {
  const rows = entries.filter((entry) => showArchived || !entry.archived);
  const headingId = `${title.toLowerCase()}-heading`;

  const columns = [
    {
      key: 'name',
      header: 'Name',
      sortValue: (entry) => entry.name,
      render: (entry) => (
        <>
          {entry.name}
          {entry.archived && <span className="ml-2 text-xs text-muted">Archived</span>}
        </>
      ),
    },
    {
      key: 'code',
      header: 'Short code',
      sortValue: (entry) => entry.code,
      render: (entry) => <span className="font-mono">{entry.code}</span>,
    },
    { key: 'itemCount', header: 'Items using it', sortValue: (entry) => entry.itemCount },
    {
      key: 'actions',
      header: 'Actions',
      render: (entry) => <RowActions entry={entry} onEdit={onEdit} onArchive={onArchive} />,
    },
  ];

  return (
    <Card as="section" aria-labelledby={headingId} className="mt-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id={headingId} className="text-base font-semibold text-ink">
          {title}
        </h2>
        <Button onClick={onAdd}>{addLabel}</Button>
      </div>

      <SortableTable
        className="mt-4"
        caption={title}
        columns={columns}
        rows={rows}
        emptyText={`No ${title.toLowerCase()} yet.`}
      />
    </Card>
  );
}
