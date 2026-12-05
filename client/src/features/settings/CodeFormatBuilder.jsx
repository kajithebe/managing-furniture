import { useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import CodeFormatOptions from './CodeFormatOptions.jsx';
import CodePreview from './CodePreview.jsx';
import SaveFormatDialog from './SaveFormatDialog.jsx';
import SegmentChips from './SegmentChips.jsx';
import useCodePreview from './useCodePreview.js';

// A1 "Customize code format" card (segment chips, Separator / Number length, LIVE PREVIEW),
// then the note and the Save format / Reset to default buttons under it.
// draft: the format being edited { segments, separator, numberLength }; onChange gets the new one.
// defaultScheme: MP-00001 from GET /admin/code-scheme. onSaved gets the PUT reply.
export default function CodeFormatBuilder({ draft, onChange, defaultScheme, onSaved }) {
  const { preview, current } = useCodePreview(draft);
  const [confirming, setConfirming] = useState(false);

  // Only a preview of the draft as it is now can be confirmed. Not while it is loading, while
  // the fixed text is invalid (no preview is asked for then) or when a code could be over 30
  // characters (built differently from Figma, decided 26 Nov 2026).
  const canSave = Boolean(preview) && current && !preview.overLimit;

  return (
    <>
      <Card className="mt-4">
        <h2 className="text-base font-semibold text-ink">Customize code format</h2>
        <SegmentChips
          segments={draft.segments}
          onChange={(segments) => onChange({ ...draft, segments })}
        />
        <CodeFormatOptions
          separator={draft.separator}
          numberLength={draft.numberLength}
          onChange={(change) => onChange({ ...draft, ...change })}
        />
        <CodePreview preview={preview} current={current} />
      </Card>

      <p className="mt-4 text-[15px] text-ink">
        New codes use this format. Existing items keep their codes and labels.
      </p>
      <div className="mt-3 flex gap-3">
        <Button disabled={!canSave} onClick={() => setConfirming(true)}>
          Save format
        </Button>
        {/* Puts MP-00001 back in the builder; it is saved with Save format, after the pop-up. */}
        <Button variant="secondary" onClick={() => onChange(defaultScheme)}>
          Reset to default
        </Button>
      </div>

      {confirming && (
        <SaveFormatDialog
          scheme={draft}
          code={preview.sample}
          onClose={() => setConfirming(false)}
          onSaved={onSaved}
        />
      )}
    </>
  );
}
