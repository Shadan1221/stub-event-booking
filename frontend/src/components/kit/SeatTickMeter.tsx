export function SeatTickMeter({
  seatsAvailable,
  totalTicks = 12,
}: {
  seatsAvailable: number;
  totalTicks?: number;
}) {
  // Logarithmic/stepped fill gives visual tension as capacity drops toward single digits.
  const filledTicks =
    seatsAvailable === 0
      ? 0
      : Math.min(
          totalTicks,
          Math.max(1, Math.round((Math.min(seatsAvailable, 60) / 60) * totalTicks)),
        );

  const tone =
    seatsAvailable === 0
      ? 'Sold out'
      : seatsAvailable <= 5
        ? `Only ${String(seatsAvailable)} left`
        : `${String(seatsAvailable)} seats`;

  return (
    <div className="flex items-center gap-2.5" aria-label={tone}>
      <div className="flex items-center gap-[3px]" aria-hidden="true">
        {Array.from({ length: totalTicks }, (_, idx) => {
          const active = idx < filledTicks;
          const colorClass = !active
            ? 'bg-[#D3CBB9]'
            : seatsAvailable <= 5
              ? 'bg-[#D9381E]'
              : 'bg-[#171614]';
          return <span key={idx} className={`h-3 w-[3px] transition-colors ${colorClass}`} />;
        })}
      </div>
      <span
        className={`font-mono text-xs ${
          seatsAvailable === 0
            ? 'font-semibold text-[#D9381E]'
            : seatsAvailable <= 5
              ? 'font-semibold text-[#D9381E]'
              : 'text-[#57524A]'
        }`}
      >
        {tone}
      </span>
    </div>
  );
}
