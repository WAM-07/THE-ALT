"use client";
import { useMemo } from "react";
import QRCode from "qrcode";
import { BrandLogo } from "./BrandLogo";

/** The three corner squares a scanner looks for first: drawn as rounded rings, not dots. */
function isFinder(r, c, n) {
  const inBox = (r0, c0) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7;
  return inBox(0, 0) || inBox(0, n - 7) || inBox(n - 7, 0);
}

/**
 * A QR code for `value`, drawn with round dots and rounded corner squares, dark on light (`bg-paper`) so every
 * scanner reads it. With `logo` (alter, altera, altar, alt) the app's mark sits in the middle: the code uses the
 * highest error correction (H, 30%), and the mark covers about 6% of it.
 */
export function QrCode({ value, logo, className = "h-56 w-56", label }) {
  const qr = useMemo(() => {
    try {
      const { modules } = QRCode.create(value, { errorCorrectionLevel: logo ? "H" : "M" });
      return { n: modules.size, at: (r, c) => modules.get(r, c) };
    } catch {
      return null;
    }
  }, [value, logo]);
  if (!qr) return null;

  const { n, at } = qr;
  const quiet = 3;
  const size = n + quiet * 2;
  // The middle left clear for the mark: an odd number of modules, about a quarter of the side.
  const hole = logo ? Math.floor((n * 0.26) / 2) * 2 + 1 : 0;
  const lo = (n - hole) / 2;
  const inHole = (r, c) => logo && r >= lo - 0.5 && r < lo + hole && c >= lo - 0.5 && c < lo + hole;

  const dots = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (at(r, c) && !isFinder(r, c, n) && !inHole(r, c)) dots.push(<circle key={`${r}-${c}`} cx={c + quiet + 0.5} cy={r + quiet + 0.5} r={0.43} />);
    }
  }
  const finder = (r0, c0) => (
    <g key={`f${r0}-${c0}`} transform={`translate(${c0 + quiet} ${r0 + quiet})`}>
      <rect x="0.5" y="0.5" width="6" height="6" rx="1.9" fill="none" stroke="currentColor" strokeWidth="1" />
      <rect x="2" y="2" width="3" height="3" rx="0.9" />
    </g>
  );

  return (
    <div className={`relative rounded-[22px] bg-paper p-2 text-paper-ink ${className}`} role="img" aria-label={label ?? `QR code for ${value}`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full" fill="currentColor" shapeRendering="geometricPrecision" aria-hidden="true">
        {dots}
        {finder(0, 0)}
        {finder(0, n - 7)}
        {finder(n - 7, 0)}
      </svg>
      {logo && (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          {/* The logo's own colours on the paper, whatever the page's theme sets them to. */}
          <span
            className="flex items-center justify-center rounded-[28%] bg-paper p-[3%]"
            style={{ width: `${((hole + 1) / size) * 100}%`, height: `${((hole + 1) / size) * 100}%`, "--logo-mark": "initial", "--logo-dot": "initial" }}
          >
            <BrandLogo kind={logo} className="h-full w-full text-paper-ink" title="" />
          </span>
        </span>
      )}
    </div>
  );
}
