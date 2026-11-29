import { useEffect, useState } from 'react';
import { getItemHistory } from '../../api/items.js';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import LoadError from '../../components/ui/LoadError.jsx';
import { formatDateTime } from '../requests/format.js';

// M7 "History" panel (MF-32): the item's history events, newest first, from
// GET /items/:code/history. 25 at a time; "Show more" loads the next 25.
// As in M7, each event has one line saying what happened (with the reason or note) and a small
// line with who did it and when, e.g.
//   Location corrected: D740 → D569 · found in corridor
//   Mikko Laine · 5 Nov 2026, 14:00
// React shows all names, reasons and notes as plain text.

// A condition as the item's status badge shows it (02 › Item status shown in the app).
const CONDITION_LABELS = {
  GOOD: 'Available',
  NEEDS_REPAIR: 'Needs repair',
  BROKEN: 'Broken',
  IN_REPAIR: 'In repair',
  DISPOSED: 'Disposed',
};

const room = (value) => value?.name ?? '—';

// What happened, in the words of M7. One case per event type of ItemEvent (02 › Data model).
// The old status is not stored, so a status change says only the new one.
function describe(event) {
  switch (event.type) {
    case 'CREATED':
      return 'Created';
    case 'EDITED':
      return 'Edited';
    case 'BORROWED':
      return event.user
        ? `Borrowed to ${room(event.toRoom)} by ${event.user.name}`
        : `Borrowed to ${room(event.toRoom)}`;
    case 'APPROVED':
      return `Approved → ${room(event.toRoom)}`;
    case 'DECLINED':
      return 'Declined';
    case 'RETURNED':
      return `Returned to ${room(event.toRoom)} (scanned)`;
    case 'MARKED_RETURNED':
      return `Marked returned to ${room(event.toRoom)}`;
    case 'OVERDUE':
      return 'Not yet returned';
    case 'STATUS_CHANGED':
      return event.condition
        ? `Status changed to ${CONDITION_LABELS[event.condition]}`
        : 'Status changed';
    case 'LOCATION_CORRECTED':
      return `Location corrected: ${room(event.fromRoom)} → ${room(event.toRoom)}`;
    case 'HOME_CHANGED':
      return `Home room changed: ${room(event.fromRoom)} → ${room(event.toRoom)}`;
    default:
      return 'Updated';
  }
}

// "· Reason: wobbly leg" for the actions that ask for a reason (M7), "· Group work" otherwise.
function noteText(event) {
  if (!event.note) return '';
  const reasonTypes = ['STATUS_CHANGED', 'LOCATION_CORRECTED', 'HOME_CHANGED'];
  return reasonTypes.includes(event.type) ? ` · Reason: ${event.note}` : ` · ${event.note}`;
}

function HistoryEntry({ event }) {
  // Events made by the system (e.g. "Not yet returned") have no person.
  const byWhen = [event.user?.name, formatDateTime(event.createdAt)].filter(Boolean).join(' · ');
  return (
    <li className="flex gap-2">
      <span aria-hidden="true" className="text-muted">
        ◷
      </span>
      <div>
        <p className="text-sm text-ink">
          {describe(event)}
          {noteText(event)}
        </p>
        <p className="mt-0.5 text-xs text-muted">{byWhen}</p>
      </div>
    </li>
  );
}

// `item`: the item shown on the page. A new item object (after Change status, Correct
// location, Change home room or Mark returned) loads the history again from the first page.
export default function ItemHistoryCard({ item }) {
  const code = item.code;
  // How many pages are shown, and "Try again" clicks.
  const [pages, setPages] = useState(1);
  const [attempt, setAttempt] = useState(0);
  // Loaded events with the item, page and attempt they belong to (no setState in the effect
  // body, so a slow answer for an older item never replaces the current one).
  const [result, setResult] = useState({ item: null, pages: 0, attempt: 0, events: [], total: 0 });
  const [failed, setFailed] = useState(null);

  // A changed item starts again at the first page.
  const [shownItem, setShownItem] = useState(item);
  if (shownItem !== item) {
    setShownItem(item);
    setPages(1);
  }

  useEffect(() => {
    const controller = new AbortController();
    // The first page replaces the list; "Show more" adds the next page to it.
    getItemHistory(code, pages, { signal: controller.signal })
      .then(({ data, total }) => {
        setFailed(null);
        setResult((current) => ({
          item,
          pages,
          attempt,
          events: pages === 1 || current.item !== item ? data : [...current.events, ...data],
          total,
        }));
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setFailed({ item, pages, attempt });
      });
    return () => controller.abort();
  }, [code, item, pages, attempt]);

  const loading = result.item !== item || result.pages !== pages || result.attempt !== attempt;
  const loadFailed =
    failed && failed.item === item && failed.pages === pages && failed.attempt === attempt;

  return (
    <Card>
      <h2 className="text-base font-semibold text-ink">History</h2>

      {loadFailed ? (
        <LoadError
          className="mt-4"
          message="Couldn't load the history. Try again."
          text="Check your connection and try again."
          onRetry={() => setAttempt((value) => value + 1)}
        />
      ) : result.item !== item ? (
        <p role="status" className="mt-4 text-sm text-muted">
          Loading history…
        </p>
      ) : result.events.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nothing has happened yet.</p>
      ) : (
        <>
          <ol className="mt-4 space-y-3">
            {result.events.map((event) => (
              <HistoryEntry key={event.id} event={event} />
            ))}
          </ol>
          {result.events.length < result.total && (
            <Button
              variant="secondary"
              className="mt-4"
              disabled={loading}
              onClick={() => setPages((value) => value + 1)}
            >
              {loading ? 'Loading…' : 'Show more'}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
