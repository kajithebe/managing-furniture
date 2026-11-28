import Card from '../../components/ui/Card.jsx';
import CodeFormatOptions from './CodeFormatOptions.jsx';
import CodePreview from './CodePreview.jsx';
import SegmentChips from './SegmentChips.jsx';
import useCodePreview from './useCodePreview.js';

// A1 "Customize code format" card: segment chips, Separator / Number length and LIVE PREVIEW.
// draft: the format being edited { segments, separator, numberLength }; onChange gets the new one.
export default function CodeFormatBuilder({ draft, onChange }) {
  const { preview, current } = useCodePreview(draft);

  return (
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
  );
}
