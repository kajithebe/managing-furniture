// The white square shows where QR codes are read: useScanner reads only the camera picture
// inside it. html5-qrcode always puts its scan area in the exact middle of the camera
// frame, so the square is centred on its own and the caption sits below it (MF-41).
// data-scan-box lets useScanner measure the square's real size on each phone.
export default function Scanner({
  caption = 'Point at the QR sticker',
  onTypeCode,
  typeCodeLabel = 'Type the code instead',
  className = '',
  children,
}) {
  const classes = [
    'relative flex min-h-[320px] w-full items-center justify-center overflow-hidden rounded-modal bg-scanner',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div>
      <div className={classes}>
        {/* The camera video from useScanner goes in here as children. */}
        {children}
        <div
          aria-hidden="true"
          data-scan-box
          className="absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 border-2 border-white"
        />
        <p className="absolute inset-x-0 top-[calc(50%+7rem)] text-center text-sm text-white">
          {caption}
        </p>
      </div>
      {onTypeCode && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onTypeCode}
            className="inline-flex min-h-11 items-center rounded text-[15px] font-semibold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {typeCodeLabel}
          </button>
        </div>
      )}
    </div>
  );
}
