import Table from '../../components/ui/Table.jsx';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// "3. Check the file" on the import page: how many rows are ready and how many items they
// add, then every skipped row with its problems (the row numbers Excel shows).
// report: { rows, validRows, items, errors: [{ row, messages }] } from POST /items/import.
// errorsOnly: only the table (the skipped rows after an import).
export default function ImportReport({ report, errorsOnly = false }) {
  const { validRows, items, errors } = report;

  return (
    <>
      {!errorsOnly && (
        <p role="status" className="text-[15px] text-ink">
          <span className="font-semibold">{plural(validRows, 'row', 'rows')} ready</span>
          {validRows > 0 && ` · ${plural(items, 'item', 'items')} will be added`}
          {errors.length > 0 && (
            <span className="text-danger">
              {' '}
              · {plural(errors.length, 'row has', 'rows have')} errors and will be skipped
            </span>
          )}
        </p>
      )}

      {errors.length > 0 && (
        <Table
          className={errorsOnly ? '' : 'mt-4'}
          caption="Rows with errors"
          rowKey="row"
          columns={[
            { key: 'row', header: 'Row' },
            {
              key: 'messages',
              header: 'Problems',
              render: (error) => (
                <ul className="flex flex-col gap-1">
                  {error.messages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              ),
            },
          ]}
          rows={errors}
        />
      )}
    </>
  );
}
