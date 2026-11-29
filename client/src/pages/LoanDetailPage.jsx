import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getLoanDetail } from '../api/moderator.js';
import LoadError from '../components/ui/LoadError.jsx';
import LoanItemsTable from '../features/loanDetail/LoanItemsTable.jsx';
import LoanSummary from '../features/loanDetail/LoanSummary.jsx';

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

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
// role too). Reads GET /api/moderator/loans/:id.
export default function LoanDetailPage() {
  const { id } = useParams();
  // Counts "Try again" clicks; a new value loads the loan again.
  const [attempt, setAttempt] = useState(0);
  // The last answer, with the id and attempt it belongs to: { id, attempt, loan, error }.
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getLoanDetail(id, { signal: controller.signal })
      .then((loan) => setResult({ id, attempt, loan, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setResult({ id, attempt, loan: null, error });
      });
    return () => controller.abort();
  }, [id, attempt]);

  const loading = !result || result.id !== id || result.attempt !== attempt;
  const loan = loading ? null : result.loan;
  const error = loading ? null : result.error;
  // An unknown loan (404), or an address like /mod/loans/abc (400).
  const notFound = error && (error.status === 404 || error.status === 400);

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
        <LoanItemsTable items={loan.items} />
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
