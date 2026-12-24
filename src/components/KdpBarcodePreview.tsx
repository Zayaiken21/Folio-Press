interface KdpBarcodePreviewProps {
  variant?: 'isbn' | 'mfg';
  className?: string;
}

const ISBN_BARS = [
  2, 1, 1, 2, 1, 3, 1, 1, 2, 2, 1, 1, 1, 3, 2, 1, 2, 1, 1, 2,
  1, 1, 3, 1, 2, 1, 2, 2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 2, 1, 1,
];

const MFG_BARS = [
  1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 1, 3, 1, 1, 2, 2, 1, 1, 2, 1,
  1, 2, 3, 1, 1, 2, 1, 2, 1, 1,
];

/**
 * Website-only preview of Amazon KDP's printed barcode (NEVER rendered inside exported PDFs).
 * Helps authors visually verify text, borders, and artwork stay completely clear of the barcode zone.
 */
export function KdpBarcodePreview({ variant = 'isbn', className = '' }: KdpBarcodePreviewProps) {
  const bars = variant === 'isbn' ? ISBN_BARS : MFG_BARS;
  let x = 0;
  const rects = bars.map((w, idx) => {
    const startX = x;
    x += w + (idx % 2 === 0 ? 1 : 1.4);
    const show = idx % 2 === 0;
    return show ? (
      <rect
        key={idx}
        x={startX}
        y={0}
        width={w}
        height={variant === 'isbn' ? 42 : 24}
        fill="#0f172a"
      />
    ) : null;
  });

  if (variant === 'mfg') {
    return (
      <div
        title="Preview only — Amazon KDP prints a manufacturing barcode on the final page. Left blank in your exported PDF."
        className={`bg-white border border-dashed border-amber-500/80 rounded-[2px] px-2 py-1.5 flex flex-col items-center justify-center shadow-2xs pointer-events-none select-none ${className}`}
      >
        <svg viewBox={`0 0 ${Math.ceil(x)} 24`} className="w-full h-3.5" aria-hidden="true">
          {rects}
        </svg>
        <span className="font-mono text-[6px] tracking-widest text-slate-700 mt-0.5 leading-none">
          KDP MFG BARCODE
        </span>
        <span className="text-[5.5px] font-medium text-amber-700 mt-0.5 leading-none whitespace-nowrap">
          Preview only · blank in PDF
        </span>
      </div>
    );
  }

  return (
    <div
      title="Preview only — exact 2.0 × 1.2 in Amazon KDP ISBN barcode zone. Left completely blank in your exported Cover Wrap PDF."
      className={`bg-white border border-dashed border-amber-500/90 rounded-[2px] px-1.5 py-1 flex flex-col items-center justify-between shadow-2xs pointer-events-none select-none ${className}`}
    >
      <div className="w-full flex items-center justify-between text-[5px] font-mono font-semibold text-slate-600 leading-none">
        <span>ISBN 978-0-000-00000-0</span>
        <span className="text-amber-700">PREVIEW</span>
      </div>
      <svg viewBox={`0 0 ${Math.ceil(x)} 42`} className="w-full flex-1 my-0.5" preserveAspectRatio="none" aria-hidden="true">
        {rects}
      </svg>
      <div className="w-full flex items-center justify-between font-mono text-[5.5px] tracking-wider text-slate-800 leading-none">
        <span>9 780000 000000</span>
        <span>90000&gt;</span>
      </div>
    </div>
  );
}
