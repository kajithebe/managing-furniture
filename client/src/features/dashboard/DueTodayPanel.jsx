import { Link } from 'react-router-dom';
import { formatClock } from '../requests/format.js';
import DashboardPanel, { ItemName } from './DashboardPanel.jsx';
import SortableTable from './SortableTable.jsx';
import { byBorrower, byItem, byTime } from './sortValues.js';

// M1 "Due back today": items on loan that are due between now and midnight, soonest first
// (sorted by the API). Items that are already late are in "Not yet returned" instead.
// The headers sort the rows in the browser. The item opens its loan detail (M3), where the
// moderator sees the whole request and can mark items returned.
const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

const columns = [
  {
    key: 'item',
    header: 'Item',
    sortValue: byItem,
    render: (row) => (
      <Link
        to={`/mod/loans/${encodeURIComponent(row.loanId)}`}
        className={`rounded text-brand hover:underline ${focusRing}`}
      >
        <ItemName row={row} />
      </Link>
    ),
  },
  {
    key: 'borrower',
    header: 'Borrower',
    sortValue: byBorrower,
    render: (row) => row.borrower.name,
  },
  {
    key: 'due',
    header: 'Due',
    sortValue: (row) => byTime(row.dueAt),
    render: (row) => formatClock(row.dueAt),
  },
];

export default function DueTodayPanel({ rows }) {
  return (
    <DashboardPanel title="Due back today">
      <SortableTable
        columns={columns}
        rows={rows}
        caption="Items due back today"
        emptyText="Nothing is due back today."
      />
    </DashboardPanel>
  );
}
