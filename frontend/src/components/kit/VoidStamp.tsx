export function VoidStamp({ label = 'VOID' }: { label?: string }) {
  return (
    <span
      className="stub-void-stamp pointer-events-none inline-block border-2 border-[#D9381E] px-2.5 py-0.5 font-mono text-xs font-bold tracking-[0.28em] text-[#D9381E] uppercase shadow-[inset_0_0_0_1px_#D9381E]"
      aria-label={`Status stamp: ${label}`}
    >
      {label}
    </span>
  );
}
