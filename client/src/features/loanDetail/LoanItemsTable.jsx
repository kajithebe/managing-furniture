import Badge from '../../components/ui/Badge.jsx';
import { ItemName } from '../dashboard/DashboardPanel.jsx';
import SortableTable from '../dashboard/SortableTable.jsx';
import { byItem, byTime } from '../dashboard/sortValues.js';
import { ITEM_BADGE, decidedBy, returnedText } from './loanDetailText.js';

// Status order for sorting: what needs a moderator first.
const STATUS_ORDER = { OVERDUE: 0, PENDING: 1, APPROVED: 2, RETURNED: 3, DECLINED: 4 };

// The M3 item table. The rows come in the order of the request; the headers sort them in
// the browser (the page already has every item of the loan).
const columns = [
  { key: 'item', header: 'Item', sortValue: byItem, render: (row) => <ItemName row={row} /> },
  {
    key: 'homeRoom',
    header: 'Home room',
    sortValue: (row) => row.homeRoom.name,
    render: (row) => row.homeRoom.name,
  },
  {
    key: 'currentRoom',
    header: 'Current room',
    sortValue: (row) => row.currentRoom.name,
    render: (row) => row.currentRoom.name,
  },
  {
    key: 'status',
    header: 'Status',
    sortValue: (row) => STATUS_ORDER[row.status],
    render: (row) => <Badge status={ITEM_BADGE[row.status]} />,
  },
  { key: 'decidedBy', header: 'Decided by', sortValue: decidedBy, render: decidedBy },
  {
    key: 'returned',
    header: 'Returned at / method',
    // Not returned yet ("—") sorts after every returned item.
    sortValue: (row) => (row.returnedAt ? byTime(row.returnedAt) : Number.MAX_SAFE_INTEGER),
    render: returnedText,
  },
];

// renderActions(row): the Actions cell (Approve / Decline, Mark returned, Email borrower).
export default function LoanItemsTable({ items, renderActions }) {
  return (
    <SortableTable
      className="mt-4"
      columns={[...columns, { key: 'actions', header: 'Actions', render: renderActions }]}
      rows={items}
      caption="Items in this loan"
      emptyText="This loan has no items."
    />
  );
}
