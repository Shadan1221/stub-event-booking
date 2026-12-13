export function StubBarcode({ code, className = '' }: { code: string; className?: string }) {
  const clean = code.toUpperCase().trim() || 'STUB';
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 2;

  for (let i = 0; i < clean.length; i += 1) {
    const charCode = clean.charCodeAt(i);
    for (let bit = 0; bit < 4; bit += 1) {
      const wide = ((charCode >> bit) & 1) === 1;
      const w = wide ? 3 : 1.5;
      bars.push({ x: cursor, w });
      cursor += w + (bit % 2 === 0 ? 2 : 1.2);
    }
  }

  const totalWidth = Math.max(cursor + 4, 80);

  return (
    <div className={`inline-flex flex-col items-start ${className}`}>
      <svg
        viewBox={`0 0 ${String(totalWidth)} 28`}
        className="h-7 w-full max-w-[160px]"
        role="img"
        aria-label={`Ticket barcode ${clean}`}
      >
        {bars.map((bar, idx) => (
          <rect key={idx} x={bar.x} y="0" width={bar.w} height="28" fill="#171614" />
        ))}
      </svg>
      <span className="mt-1 font-mono text-[10px] tracking-[0.2em] text-[#57524A]">{clean}</span>
    </div>
  );
}
