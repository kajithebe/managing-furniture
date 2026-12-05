const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

// A text button in the Actions column ("Approve / Decline").
function ActionLink({ children, ...rest }) {
  return (
    <button
      type="button"
      className={`rounded text-left text-brand hover:underline disabled:text-muted disabled:no-underline ${focusRing}`}
      {...rest}
    >
      {children}
    </button>
  );
}

// "Approve / Decline" or "Mark returned / Email borrower", with " / " between the links.
function Links({ links }) {
  return (
    <span>
      {links.map((link, index) => (
        <span key={link.label}>
          {index > 0 && <span className="text-muted"> / </span>}
          <ActionLink
            aria-label={`${link.label} ${link.item}`}
            disabled={link.disabled}
            onClick={link.onClick}
          >
            {link.label}
          </ActionLink>
        </span>
      ))}
    </span>
  );
}

// The M3 Actions cell for one loan item, by its status:
// Waiting → Approve / Decline · Approved (on loan) → Mark returned ·
// Not yet returned → Mark returned / Email borrower (the email is the late email) ·
// Declined or Returned → nothing to do ("—").
export default function LoanItemActions({ item, busy, onApprove, onDecline, onReturn, onEmail }) {
  const name = `${item.name} ${item.code}`;
  const link = (label, onClick) => ({ label, item: name, onClick, disabled: busy });

  if (item.status === 'PENDING') {
    return (
      <Links
        links={[link('Approve', () => onApprove(item)), link('Decline', () => onDecline(item))]}
      />
    );
  }
  if (item.status === 'APPROVED') {
    return <Links links={[link('Mark returned', () => onReturn(item))]} />;
  }
  if (item.status === 'OVERDUE') {
    return (
      <Links
        links={[
          link('Mark returned', () => onReturn(item)),
          link('Email borrower', () => onEmail(item)),
        ]}
      />
    );
  }
  return <span className="text-muted">—</span>;
}
