import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

// In-app QR scanner (02 › hooks/useScanner), shared by "+ Add item" (MF-12),
// "Scan an item" on My loans (MF-13) and the return flow (MF-27).
//
//   const { regionId, error } = useScanner({ onScan: (text) => … });
//   <Scanner><div id={regionId} className={SCANNER_VIDEO_CLASSES} /></Scanner>
//
// The camera starts when the component mounts (or `active` becomes true) and stops when it
// unmounts. onScan gets the raw QR text; use parseScan() to get the item code or room token.
// error is 'denied' when the camera can't be used (permission refused, no camera, or not HTTPS).
// Only QR codes inside the Scanner's white square are read (MF-41).

// Same QR seen again within this time is ignored (the camera reads ~10 frames a second).
const REPEAT_DELAY = 2500;

// html5-qrcode refuses a scan area smaller than 50 px.
const MIN_SCAN_AREA = 50;

// After the frame changes size (phone turned, window resized), wait this long for the size to
// settle, then restart the camera so the scan area is worked out again (MF-41).
const RESIZE_RESTART_DELAY = 400;

// Makes the camera video fill the UI kit Scanner frame.
// "!" (important) is needed: html5-qrcode sets inline styles when it starts (position: relative
// on this element, and a pixel width on the <video> measured when the element had no width),
// which made the video 0 px wide, so only the empty frame was visible on the phone.
// #qr-shaded-region is html5-qrcode's own dark shading with corner marks around the scan area;
// it is hidden because the design shows only the white square (MF-41).
export const SCANNER_VIDEO_CLASSES =
  '!absolute inset-0 [&_video]:!h-full [&_video]:!w-full [&_video]:object-cover [&_#qr-shaded-region]:hidden';

// Works out the scan area html5-qrcode needs so that it reads exactly the picture inside the
// white square (MF-41). html5-qrcode always puts the scan area in the middle of the frame and
// turns screen pixels into camera pixels by stretching width and height separately. Our video
// uses object-cover (the camera picture is enlarged until it fills the frame and the overflow
// is cut off), so a plain 192 px scan area would read a different part of the picture.
// Called by html5-qrcode once, when the camera starts playing, with the frame size in px.
function scanAreaForSquare(regionId, frameWidth, frameHeight) {
  const region = document.getElementById(regionId);
  const video = region?.querySelector('video');
  const square = region?.parentElement?.querySelector('[data-scan-box]');
  const side = square?.offsetWidth || 192;
  const cameraWidth = video?.videoWidth;
  const cameraHeight = video?.videoHeight;

  let width = side;
  let height = side;
  if (cameraWidth && cameraHeight) {
    // object-cover: screen px per camera px, the larger of the two directions.
    const scale = Math.max(frameWidth / cameraWidth, frameHeight / cameraHeight);
    // The square covers side / scale camera px; html5-qrcode turns a scan area of w screen px
    // into w * cameraWidth / frameWidth camera px, so solve for w (and the same for height).
    width = (side * frameWidth) / (scale * cameraWidth);
    height = (side * frameHeight) / (scale * cameraHeight);
  }

  return {
    width: Math.min(frameWidth, Math.max(MIN_SCAN_AREA, Math.floor(width))),
    height: Math.min(frameHeight, Math.max(MIN_SCAN_AREA, Math.floor(height))),
  };
}

async function stopScanner(scanner) {
  try {
    if (scanner.isScanning) await scanner.stop();
    scanner.clear();
  } catch {
    // Already stopped: nothing to clean up.
  }
}

export function useScanner({ onScan, active = true }) {
  // useId gives ":r1:"; html5-qrcode finds the element with getElementById, so colons are fine.
  const regionId = `scanner${useId()}`;
  const [error, setError] = useState(null);
  // Goes up by one when the frame changes size; the camera effect then restarts the scanner.
  const [restartCount, setRestartCount] = useState(0);
  const onScanRef = useRef(onScan);
  const lastScan = useRef({ text: '', at: 0 });
  // The previous camera must be fully stopped before a new one starts (React StrictMode
  // mounts twice in development, and a phone allows only one camera stream).
  const stopped = useRef(Promise.resolve());

  useEffect(() => {
    onScanRef.current = onScan;
  });

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    let scanner = null;

    function handleText(text) {
      const now = Date.now();
      if (text === lastScan.current.text && now - lastScan.current.at < REPEAT_DELAY) return;
      lastScan.current = { text, at: now };
      onScanRef.current?.(text);
    }

    const config = {
      fps: 10,
      qrbox: (frameWidth, frameHeight) => scanAreaForSquare(regionId, frameWidth, frameHeight),
    };

    const started = stopped.current.then(async () => {
      if (cancelled) return;
      scanner = new Html5Qrcode(regionId, { verbose: false });
      try {
        await scanner.start({ facingMode: 'environment' }, config, handleText, () => {});
      } catch {
        scanner = null;
        if (!cancelled) setError('denied');
      }
    });

    // Restart when the frame really changes size. The first report is the starting size;
    // changes under 2 px (rounding) are ignored, and going back to the starting size
    // cancels a planned restart.
    const region = document.getElementById(regionId);
    let startSize = null;
    let restartTimer = null;
    const observer =
      region && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            if (!startSize) {
              startSize = { width, height };
              return;
            }
            clearTimeout(restartTimer);
            const sameSize =
              Math.abs(width - startSize.width) < 2 && Math.abs(height - startSize.height) < 2;
            if (sameSize) return;
            restartTimer = setTimeout(
              () => setRestartCount((count) => count + 1),
              RESIZE_RESTART_DELAY,
            );
          })
        : null;
    observer?.observe(region);

    return () => {
      cancelled = true;
      observer?.disconnect();
      clearTimeout(restartTimer);
      stopped.current = started.then(() => scanner && stopScanner(scanner));
    };
  }, [regionId, active, restartCount]);

  return { regionId, error };
}

// What a scanned QR means: an item label (BASE_URL/i/<code>), a room door label
// (BASE_URL/r/<qrToken>), or a plain code. Returns null for anything else.
export function parseScan(text) {
  const value = String(text ?? '').trim();
  try {
    const { pathname } = new URL(value);
    const match = pathname.match(/^\/(i|r)\/(.+)$/);
    if (!match) return null;
    const part = decodeURIComponent(match[2]);
    return match[1] === 'i'
      ? { type: 'item', code: part.toUpperCase() }
      : { type: 'room', token: part };
  } catch {
    // Not a link: accept a plain asset code such as "MP-00123".
    return /^[A-Z0-9][A-Z0-9/._-]{0,29}$/i.test(value)
      ? { type: 'item', code: value.toUpperCase() }
      : null;
  }
}
