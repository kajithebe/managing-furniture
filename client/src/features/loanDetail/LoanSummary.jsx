import Badge from '../../components/ui/Badge.jsx';
import Card from '../../components/ui/Card.jsx';
import { formatDateTime } from '../requests/format.js';
import { fromTo, loanBadge } from './loanDetailText.js';

// One label + value pair of the M3 summary card ("Reason  Group work").
function Fact({ label, children }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-sm text-ink">{children}</dd>
    </div>
  );
}

// M3 summary card: the borrower (name, email, status badge), the reason, from → to, and when
// the request was made and is due. The email is shown because the page is for staff only.
export default function LoanSummary({ loan }) {
  return (
    <Card className="mt-5 grid grid-cols-3 gap-6">
      <div>
        <p className="text-xl font-semibold text-ink">{loan.borrower.name}</p>
        <p className="mt-1 break-all text-[15px] text-ink">{loan.borrower.email}</p>
        <Badge status={loanBadge(loan)} className="mt-2" />
      </div>
      <dl className="flex flex-col gap-3">
        <Fact label="Reason">{loan.reason}</Fact>
        <Fact label="From → To">{fromTo(loan)}</Fact>
      </dl>
      <dl className="flex flex-col gap-3">
        <Fact label="Created">{formatDateTime(loan.createdAt)}</Fact>
        <Fact label="Until">{formatDateTime(loan.dueAt)}</Fact>
      </dl>
    </Card>
  );
}
