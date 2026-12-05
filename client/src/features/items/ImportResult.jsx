import { Link } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import ImportReport from './ImportReport.jsx';

// The Labels page prints at most 200 labels at a time (02 › GET /labels/items).
const MAX_LABELS = 200;

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

// After "Import": "✓ 42 items added: MP-00200 – MP-00241" like Add item (M6 "Items added"),
// Print labels for the new items, and the rows that were skipped.
// report: the reply of POST /items/import with dryRun false ({ …, errors, created }).
export default function ImportResult({ report, onImportAnother }) {
  const { created, errors } = report;
  const first = created[0];
  const last = created[created.length - 1];
  const labelsLink = `/mod/labels?type=items&codes=${encodeURIComponent(created.join(','))}`;

  return (
    <>
      <Card className="mt-6">
        <p aria-hidden="true" className="text-[32px] leading-none text-brand">
          ✓
        </p>
        <p role="status" className="mt-4 text-[20px] font-semibold text-ink">
          {created.length} {created.length === 1 ? 'item' : 'items'} added:{' '}
          <span className="font-mono font-normal">
            {first}
            {created.length > 1 && ` – ${last}`}
          </span>
        </p>
        {created.length > MAX_LABELS && (
          <p className="mt-2 text-sm text-muted">
            Labels can be printed for up to {MAX_LABELS} items at a time: select them on the Items
            list.
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {created.length <= MAX_LABELS && (
            <Link
              to={labelsLink}
              className={`inline-flex h-11 items-center rounded bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover ${focusRing}`}
            >
              Print labels
            </Link>
          )}
          <Button variant="secondary" onClick={onImportAnother}>
            Import another file
          </Button>
          <Link to="/mod/items" className={`rounded font-semibold text-brand ${focusRing}`}>
            Go to Items
          </Link>
        </div>
      </Card>

      {errors.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-2 text-base font-semibold text-ink">Skipped rows</h2>
          <p className="mb-4 text-[15px] text-ink">
            Fix these rows in the file, delete the rows that were added, and import it again.
          </p>
          <ImportReport report={{ validRows: 0, items: 0, errors }} errorsOnly />
        </Card>
      )}
    </>
  );
}
