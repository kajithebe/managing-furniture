import { useEffect, useState } from 'react';
import { previewCodeScheme } from '../../api/codeScheme.js';
import { isFixedTextValid } from './codeSegments.js';

// Loaded again a moment after the last change, so typing in Fixed text sends one request,
// not one per letter. An older request still running is cancelled.
const DELAY_MS = 300;

// A scheme the server accepts: a fixed text, if there is one, must be valid. While it is not,
// no preview is asked for and the last one stays (dimmed).
function isSendable(scheme) {
  return scheme.segments.every(
    (segment) => segment.type !== 'text' || isFixedTextValid(segment.value),
  );
}

// A1 LIVE PREVIEW for the draft format: POST /admin/code-scheme/preview on every change.
// → { preview: { sample, examples, tooLong, overLimit } | null, current }
// current: the preview belongs to the draft as it is now (Save format uses it in a later step).
// When a request fails the old preview stays, like "Next code" on Add item (NextCodePreview).
export default function useCodePreview(scheme) {
  const key = JSON.stringify(scheme);
  const sendable = isSendable(scheme);
  const [result, setResult] = useState({ key: null, preview: null });

  useEffect(() => {
    if (!sendable) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      previewCodeScheme(JSON.parse(key), { signal: controller.signal })
        .then((preview) => setResult({ key, preview }))
        .catch(() => {});
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, sendable]);

  return { preview: result.preview, current: result.key === key };
}
