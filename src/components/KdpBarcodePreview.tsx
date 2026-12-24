interface KdpBarcodePreviewProps {
  variant?: 'isbn' | 'mfg';
  className?: string;
}

// Crisp EAN-13 / ISBN-13 bar widths (100% black upright bars on pure solid white)
const ISBN_BAR_PATTERN = [
  1, 1, 1, 2, 2, 1, 1, 3, 1, 1, 2, 2, 1, 1, 1, 3, 2, 1, 2, 1,
  1, 2, 1, 1, 3, 1, 2, 1, 2, 2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 2,
  1, 1, 1, 2, 1, 1, 2, 2, 1, 3, 1, 1, 2, 1, 1, 1,
];

const MFG_BARS = [
  1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 1, 3, 1, 1, 2, 2, 1, 1, 2, 1,
  1, 2, 3, 1, 1, 2, 1, 2, 1, 1,
];

/**
 * Website-only preview of Amazon KDP's printed barcode (NEVER rendered inside exported PDFs).
 * Back Cover ISBN barcode matches exact KDP spec: 2.0" × 1.2" (50.8 × 30.5 mm),
 * 0.25" from spine and bottom trim, 100% black upright bars on solid white.
 */
export function KdpBarcodePreview({ variant = 'isbn', className = '' }: KdpBarcodePreviewProps) {
  if (variant === 'mfg') {
    let x = 0;
    const rects = MFG_BARS.map((w, idx) => {
      const startX = x;
      x += w + (idx % 2 === 0 ? 1 : 1.4);
      if (idx % 2 !== 0) return null;
      return <rect key={idx} x={startX} y={0} width={w} height={24} fill="#000000" />;
    });

    return (
      <div
        title="Preview only — Amazon KDP prints a manufacturing barcode on the final interior page. Left blank in your exported PDF."
        className={`bg-white border border-dashed border-amber-500/80 rounded-[2px] px-2 py-1.5 flex flex-col items-center justify-center shadow-2xs pointer-events-none select-none ${className}`}
      >
        <svg viewBox={`0 0 ${Math.ceil(x)} 24`} className="w-full h-3.5" aria-hidden="true">
          {rects}
        </svg>
        <span className="font-mono text-[6px] tracking-widest text-slate-800 mt-0.5 leading-none">
          KDP MFG BARCODE
        </span>
        <span className="text-[5.5px] font-medium text-amber-700 mt-0.5 leading-none whitespace-nowrap">
          Inside last page · blank in PDF
        </span>
      </div>
    );
  }

  // Exact 2.0 : 1.2 proportion (200 × 120 viewBox)
  const barsAreaStartX = 16;
  const barsAreaWidth = 168;
  const totalUnits = ISBN_BAR_PATTERN.reduce((acc, w) => acc + w, 0);
  const unitW = barsAreaWidth / totalUnits;
  let cursorX = barsAreaStartX;
  const barRects = ISBN_BAR_PATTERN.map((u, idx) => {
    const bx = cursorX;
    const bw = u * unitW;
    cursorX += bw;
    if (idx % 2 === 1) return null;
    // Slightly taller guard bars at left, middle, right just like a real ISBN EAN-13 barcode
    const isGuard =
      idx <= 2 || idx >= ISBN_BAR_PATTERN.length - 3 || (idx >= 26 && idx <= 29);
    return (
      <rect
        key={idx}
        x={bx}
        y={24}
        width={Math.max(0.8, bw)}
        height={isGuard ? 74 : 66}
        fill="#000000"
      />
    );
  });

  return (
    <div
      title='Preview only — Amazon KDP automatically places the 2.0" × 1.2" ISBN barcode here (0.25" from spine and bottom trim). No white box or barcode is drawn in your PDF; leave "My cover has a barcode" unchecked on KDP.'
      className={`bg-white border border-dashed border-amber-500 pointer-events-none select-none overflow-hidden shadow-2xs ${className}`}
    >
      <svg
        viewBox="0 0 200 120"
        className="w-full h-full block"
        role="img"
        aria-label="Amazon KDP ISBN barcode placement preview"
      >
        <rect x="0" y="0" width="200" height="120" fill="#ffffff" />
        <text
          x="16"
          y="16"
          fill="#000000"
          fontSize="10.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight="700"
        >
          ISBN 978-0-000-00000-0
        </text>
        <text
          x="184"
          y="16"
          fill="#b45309"
          fontSize="8.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight="700"
          textAnchor="end"
        >
          PREVIEW
        </text>
        {barRects}
        <text
          x="100"
          y="108"
          fill="#000000"
          fontSize="12.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight="700"
          letterSpacing="1.8"
          textAnchor="middle"
        >
          9 780000 000000
        </text>
        <text
          x="184"
          y="108"
          fill="#000000"
          fontSize="10.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight="700"
          textAnchor="end"
        >
          90000&gt;
        </text>
      </svg>
    </div>
  );
}
