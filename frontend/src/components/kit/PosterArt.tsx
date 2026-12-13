import { CATEGORY_COLORS } from '../../lib/format.ts';
import type { EventCategory } from '../../lib/types.ts';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function PosterArt({
  code,
  category,
  className = '',
}: {
  code: string;
  category: EventCategory;
  className?: string;
}) {
  const seed = hashSeed(`${code}:${category}`);
  const accent = CATEGORY_COLORS[category];
  const variant = seed % 4;
  const rot = ((seed >> 3) % 30) - 15;
  const cx = 34 + ((seed >> 5) % 52);
  const cy = 28 + ((seed >> 7) % 44);
  const bars = 4 + (seed % 5);

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={`Generative print motif for ${code}`}
      className={`select-none border border-[#D3CBB9] bg-[#EFE9DC] ${className}`}
    >
      <rect width="120" height="120" fill="#EFE9DC" />
      <g stroke="#D3CBB9" strokeWidth="1">
        {Array.from({ length: 6 }, (_, i) => (
          <line key={i} x1="0" y1={(i + 1) * 20} x2="120" y2={(i + 1) * 20} />
        ))}
      </g>

      {variant === 0 && (
        <g>
          <circle
            cx={cx}
            cy={cy}
            r="32"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="2"
          />
          <circle cx={cx} cy={cy} r="16" fill="#D9381E" fillOpacity="0.86" />
          <line x1="12" y1="98" x2="108" y2="98" stroke="#171614" strokeWidth="2" />
        </g>
      )}

      {variant === 1 && (
        <g transform={`rotate(${String(rot)} 60 60)`}>
          <rect
            x="24"
            y="24"
            width="72"
            height="72"
            fill={accent}
            fillOpacity="0.18"
            stroke={accent}
            strokeWidth="2"
          />
          <path d="M24 96 L96 24" stroke="#D9381E" strokeWidth="3" />
          <circle cx="84" cy="36" r="10" fill="#171614" />
        </g>
      )}

      {variant === 2 && (
        <g>
          <path
            d={`M 18 98 A 42 42 0 0 1 102 98 Z`}
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="2"
          />
          {Array.from({ length: bars }, (_, idx) => (
            <rect
              key={idx}
              x={22 + idx * 14}
              y={22 + ((idx + seed) % 3) * 8}
              width="7"
              height="28"
              fill={idx % 2 === 0 ? '#171614' : '#D9381E'}
            />
          ))}
        </g>
      )}

      {variant === 3 && (
        <g>
          <polygon
            points="18,96 60,20 102,96"
            fill={accent}
            fillOpacity="0.18"
            stroke={accent}
            strokeWidth="2"
          />
          <circle cx="60" cy="70" r="13" fill="#D9381E" />
          <line
            x1="16"
            y1="26"
            x2="104"
            y2="26"
            stroke="#171614"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        </g>
      )}

      <text
        x="8"
        y="112"
        fill="#171614"
        fontSize="8"
        fontFamily="JetBrains Mono Variable, monospace"
        letterSpacing="1"
      >
        {code.slice(0, 12)}
      </text>
    </svg>
  );
}
