import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { approveLoanItem, getLoanDetail } from '../api/moderator.js';
import LoadError from '../components/ui/LoadError.jsx';
import Toast from '../components/ui/Toast.jsx';
import LoanItemActions from '../features/loanDetail/LoanItemActions.jsx';
import LoanItemsTable from '../features/loanDetail/LoanItemsTable.jsx';
import LoanSummary from '../features/loanDetail/LoanSummary.jsx';
import EmailBorrowerDialog from '../features/overdue/EmailBorrowerDialog.jsx';
import MarkReturnedDialog from '../features/overdue/MarkReturnedDialog.jsx';
import DeclineDialog from '../features/requests/DeclineDialog.jsx';
import { notifyRequestsChanged } from '../features/requests/useWaitingCount.js';

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

// Item statuses that count as "approved" for the P10 info line
// ("The other items in this request stay approved.").
const LENT = ['APPROVED', 'OVERDUE', 'RETURNED'];

// "Requests / Aino Virtanen" (the name once the loan has loaded).
function Breadcrumb({ name }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-brand">
      <Link to="/mod/requests" className={`rounded ${focusRing}`}>
        Requests
      </Link>
      {name && <span> / {name}</span>}
    </nav>
  );
}

// /mod/loans/:id – M3 Loan detail (MF-37), for moderators and admins (the server checks the
// role too). Reads GET /api/moderator/loans/:id. Each row has its own actions: Approve /
// Decline (P10), Mark returned (P12) and Email borrower (P11), the same pop-ups as on the
// Requests and Not yet returned pages.
export default function LoanDetailPage() {
  const { id } = useParams();
  // Counts "Try again" clicks; a new value loads the loan again and shows "Loading…".
  const [attempt, setAttempt] = useState(0);
  // Counts finished actions; a new value loads the loan again behind the current table.
  const [changes, setChanges] = useState(0);
  // The last answer, with the id and attempt it belongs to: { id, attempt, loan, error }.
  const [result, setResult] = useState(null);
  // The loan item being approved; blocks a second click while the call runs.
  const [busyId, setBusyId] = useState(null);
  // The row whose pop-up is open: P10 Decline, P12 Mark returned or P11 Email borrower.
  const [declining, setDeclining] = useState(null);
  const [returning, setReturning] = useState(null);
  const [emailing, setEmailing] = useState(null);
  const [toast, setToast] = useState('');
  // The API's message when an action could not be done (e.g. someone else was faster).
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getLoanDetail(id, { signal: controller.signal })
      .then((loan) => setResult({ id, attempt, loan, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setResult({ id, attempt, loan: null, error });
      });
    return () => controller.abort();
  }, [id, attempt, changes]);

  const loading = !result || result.id !== id || result.attempt !== attempt;
  const loan = loading ? null : result.loan;
  const error = loading ? null : result.error;
  // An unknown loan (404), or an address like /mod/loans/abc (400).
  const notFound = error && (error.status === 404 || error.status === 400);

  // After an action: the loan and the side menu counts load again.
  const reload = useCallback(() => {
    setChanges((current) => current + 1);
    notifyRequestsChanged();
  }, []);

  function done(message) {
    setDeclining(null);
    setReturning(null);
    setEmailing(null);
    setNotice('');
    setToast(message);
    reload();
  }

  // 404 / 409 from a pop-up or Approve: the loan changed meanwhile; show why and reload.
  const handleConflict = useCallback(
    (message) => {
      setDeclining(null);
      setReturning(null);
      setEmailing(null);
      setToast('');
      setNotice(message);
      reload();
    },
    [reload],
  );

  // Approve has no pop-up, the same as on the Requests page.
  async function approve(item) {
    setBusyId(item.id);
    setToast('');
    setNotice('');
    try {
      await approveLoanItem(item.id);
      done(`${item.name} ${item.code} approved`);
    } catch (err) {
      if (err.status === 409) {
        handleConflict(err.message);
      } else {
        // e.g. the server can't be reached.
        setNotice(err.message);
      }
    } finally {
      setBusyId(null);
    }
  }

  function open(setRow) {
    return (item) => {
      setToast('');
      setRow(item);
    };
  }

  let content;
  if (loading) {
    content = (
      <p role="status" className="mt-5 text-sm text-muted">
        Loading…
      </p>
    );
  } else if (notFound) {
    content = (
      <p role="alert" className="mt-5 rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
        ! Not found.
      </p>
    );
  } else if (error) {
    content = (
      <LoadError
        className="mt-5"
        message="Couldn't load this loan. Try again."
        text="We couldn't load this loan."
        onRetry={() => setAttempt((current) => current + 1)}
      />
    );
  } else {
    content = (
      <>
        <LoanSummary loan={loan} />
        {notice && (
          <p role="alert" className="mt-4 rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
            ! {notice}
          </p>
        )}
        <LoanItemsTable
          items={loan.items}
          renderActions={(item) => (
            <LoanItemActions
              item={item}
              busy={busyId === item.id}
              onApprove={approve}
              onDecline={open(setDeclining)}
              onReturn={open(setReturning)}
              onEmail={open(setEmailing)}
            />
          )}
        />
        {/* The toast appears under the list. */}
        <Toast className="mt-4" message={toast} onDismiss={() => setToast('')} />

        {declining && (
          <DeclineDialog
            request={{
              borrower: loan.borrower,
              approved: loan.items.filter(
                (item) => item.id !== declining.id && LENT.includes(item.status),
              ),
            }}
            item={declining}
            onClose={() => setDeclining(null)}
            onDeclined={(item) => done(`${item.name} ${item.code} declined`)}
            onConflict={handleConflict}
          />
        )}

        {returning && (
          <MarkReturnedDialog
            row={returning}
            onClose={() => setReturning(null)}
            onReturned={(item) => done(`${item.name} ${item.code} marked returned`)}
            onConflict={handleConflict}
          />
        )}

        {emailing && (
          <EmailBorrowerDialog
            row={emailing}
            onClose={() => setEmailing(null)}
            onSent={() => done(`Email sent to ${loan.borrower.name}`)}
            onConflict={handleConflict}
          />
        )}
      </>
    );
  }

  return (
    <>
      <Breadcrumb name={loan?.borrower.name} />
      <h1 className="mt-2 text-[28px] font-semibold text-ink">Loan detail</h1>
      {content}
    </>
  );
}
