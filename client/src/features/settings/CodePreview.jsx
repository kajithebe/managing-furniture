// A1 LIVE PREVIEW box under Separator / Number length: the big code with running number 1
// and up to 3 example codes, codes only (no "· Chair" labels, decided 26 Nov 2026). Then the
// 20-character warning or the 30-character error (not in Figma, decided 26 Nov 2026).
// preview: { sample, examples, tooLong, overLimit } or null before the first answer.
// current: false while a newer preview is loading; the old one is dimmed until then.
export default function CodePreview({ preview, current }) {
  if (!preview) return null;

  return (
    <div aria-live="polite" className={current ? '' : 'opacity-60'}>
      <div className="mt-4 rounded-card bg-brand-tint px-4 py-3">
        <p className="text-xs font-semibold uppercase text-brand">Live preview</p>
        <p className="mt-1 break-all font-mono text-[26px] font-semibold leading-tight text-ink">
          {preview.sample}
        </p>
        {preview.examples.length > 0 && (
          <ul className="mt-2 font-mono text-sm text-ink">
            {preview.examples.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
        )}
      </div>

      {preview.overLimit ? (
        <p role="alert" className="mt-3 rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
          ! Codes can be at most 30 characters. Remove a segment or shorten the fixed text.
        </p>
      ) : (
        preview.tooLong && (
          <p className="mt-3 rounded-card bg-warn-bg px-4 py-3 text-sm text-warn">
            ! This code is longer than 20 characters.
          </p>
        )
      )}
    </div>
  );
}
