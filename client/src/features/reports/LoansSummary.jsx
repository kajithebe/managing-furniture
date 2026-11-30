// The Loans summary: five number tiles above the table, for ALL loans that match the filters,
// not only this page. Same box style as the dashboard tiles, but not links. No charts.
// The tiles are at least 10rem wide and move to a second row in a narrow window.
function SummaryTile({ label, value }) {
  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <span className="block text-[13px] text-muted">{label}</span>
      <span className="mt-1 block truncate text-[32px] font-semibold leading-tight text-ink">
        {value}
      </span>
    </div>
  );
}

export default function LoansSummary({ summary }) {
  return (
    <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-4">
      <SummaryTile label="Loans" value={summary.loans} />
      <SummaryTile label="Items moved" value={summary.itemsMoved} />
      {/* "—" until an item is due back. */}
      <SummaryTile
        label="Returned on time"
        value={summary.onTimePercent === null ? '—' : `${summary.onTimePercent}%`}
      />
      <SummaryTile label="Most borrowed" value={summary.mostBorrowed?.name ?? '—'} />
      <SummaryTile label="Busiest room" value={summary.busiestRoom?.name ?? '—'} />
    </div>
  );
}
