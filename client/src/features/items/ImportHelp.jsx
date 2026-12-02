// "1. Download the template" on the import page: what to write in each column. The rules are
// the server's (importRules.js), which are the same as the Add item form (M6).
const COLUMNS = [
  ['Category *', 'A category name from the list, e.g. Chair'],
  ['Name', 'Empty: the category name'],
  ['Brand, Colour', 'Names from the lists, or empty'],
  ['Wheels', 'Empty or 0: no wheels · 1–12: the number of wheels'],
  ['Campus *, Building *, Home room *', 'Where the item belongs'],
  ['Current room', 'Empty: the home room · otherwise a room in the same building'],
  ['Status', 'Good, Needs repair, Broken, In repair or Disposed · empty: Good'],
  ['Quantity', '1–200 items with the same details · empty: 1'],
  ['Notes', 'Free text'],
];

export default function ImportHelp() {
  return (
    <dl className="mt-4 grid grid-cols-[minmax(0,14rem)_1fr] gap-x-6 gap-y-2 text-sm">
      {COLUMNS.map(([column, text]) => (
        <div key={column} className="contents">
          <dt className="font-semibold text-ink">{column}</dt>
          <dd className="text-muted">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
