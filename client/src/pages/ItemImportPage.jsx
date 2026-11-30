import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IMPORT_TEMPLATE_URL, importItems } from '../api/items.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import ImportHelp from '../features/items/ImportHelp.jsx';
import ImportReport from '../features/items/ImportReport.jsx';
import ImportResult from '../features/items/ImportResult.jsx';

// The API accepts 100 kB per request (02 › Security), and the file travels as JSON text,
// so a larger file is refused before it is sent.
const MAX_FILE_BYTES = 95_000;

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

// /mod/items/import – bulk item import from a CSV file (MF-26; there is no Figma screen, so the
// page uses the Add item form's look: breadcrumb, title, cards). Moderators and admins.
// 1. Download the template  2. Choose the file  3. Check file → the report → Import → the result.
export default function ItemImportPage() {
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  // The check result for the chosen file: { csv, report }. The same text is imported later,
  // so a file changed on disk after the check is not imported unchecked.
  const [checked, setChecked] = useState(null);
  const [importing, setImporting] = useState(false);
  // The reply of the import: { …, created, errors }; shows the result instead of the form.
  const [result, setResult] = useState(null);
  // A new value gives the file field a fresh, empty input after "Import another file".
  const [formKey, setFormKey] = useState(0);

  function chooseFile(event) {
    const chosen = event.target.files?.[0] ?? null;
    setChecked(null);
    setError('');
    if (chosen && chosen.size > MAX_FILE_BYTES) {
      setFile(null);
      setFileError('The file is too large (at most 95 kB). Split it into smaller files.');
      return;
    }
    setFile(chosen);
    setFileError('');
  }

  async function checkFile() {
    setChecking(true);
    setError('');
    setChecked(null);
    try {
      const csv = await file.text();
      setChecked({ csv, report: await importItems(csv, true) });
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  }

  // The text that was checked is imported, so the result matches the report the moderator saw
  // (the server checks every row again and creates only the rows that are still ready).
  async function importFile() {
    setImporting(true);
    setError('');
    try {
      setResult(await importItems(checked.csv, false));
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  }

  function importAnother() {
    setResult(null);
    setChecked(null);
    setFile(null);
    setError('');
    setFormKey((current) => current + 1);
  }

  const breadcrumb = (
    <nav aria-label="Breadcrumb" className="text-[13px] text-brand">
      <Link to="/mod/items" className={focusRing}>
        Items
      </Link>{' '}
      / Import CSV
    </nav>
  );

  if (result) {
    return (
      <>
        {breadcrumb}
        <h1 className="mt-4 text-[28px] font-semibold text-ink">Items imported</h1>
        <ImportResult report={result} onImportAnother={importAnother} />
      </>
    );
  }

  const readyRows = checked?.report.validRows ?? 0;

  return (
    <>
      {breadcrumb}
      <h1 className="mt-4 text-[28px] font-semibold text-ink">Import items</h1>

      <Card className="mt-6">
        <h2 className="text-base font-semibold text-ink">1. Download the template</h2>
        <p className="mt-2 text-[15px] text-ink">
          Fill in one row per kind of item and save it as CSV (UTF-8). Names must match the lists in
          the app; capitals do not matter. * = required.
        </p>
        <ImportHelp />
        <a
          href={IMPORT_TEMPLATE_URL}
          download
          className={`mt-4 inline-flex h-11 items-center rounded border border-line bg-surface px-4 text-[15px] font-semibold text-brand hover:bg-page ${focusRing}`}
        >
          Download template
        </a>
      </Card>

      <Card className="mt-6">
        <h2 className="text-base font-semibold text-ink">2. Choose the file</h2>
        <div key={formKey} className="mt-4 max-w-xl">
          <Input
            id="import-file"
            type="file"
            label="CSV file"
            required
            accept=".csv,text/csv"
            hint="At most 1000 rows and 2000 items per file."
            error={fileError}
            className="py-2 file:mr-3 file:rounded file:border-0 file:bg-brand-tint file:px-3 file:py-1 file:font-semibold file:text-brand"
            onChange={chooseFile}
          />
        </div>
        <Button
          className="mt-4"
          disabled={!file || checking}
          aria-busy={checking}
          onClick={checkFile}
        >
          {checking ? 'Checking…' : 'Check file'}
        </Button>
        {error && (
          <p role="alert" className="mt-4 rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
            ! {error}
          </p>
        )}
      </Card>

      {checked && (
        <Card className="mt-6">
          <h2 className="mb-2 text-base font-semibold text-ink">3. Check the file</h2>
          <ImportReport report={checked.report} />
          {readyRows > 0 && (
            <Button
              className="mt-4"
              disabled={importing}
              aria-busy={importing}
              onClick={importFile}
            >
              {importing ? 'Importing…' : `Import ${readyRows} ${readyRows === 1 ? 'row' : 'rows'}`}
            </Button>
          )}
        </Card>
      )}
    </>
  );
}
