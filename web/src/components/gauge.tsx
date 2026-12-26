import { compactNumber } from "@/lib/format";
import { Rolling } from "./rolling";

const START = -135;
const SWEEP = 270;

/** Titik pada lingkaran panel; 0 derajat di atas, searah jarum jam. */
function point(angle: number, radius: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  // Dibulatkan supaya hasil server dan browser sama persis.
  return [160 + radius * Math.cos(radians), 160 + radius * Math.sin(radians)].map((value) => Number(value.toFixed(2)));
}

function arc(radius: number) {
  return `M${point(START, radius)} A${radius} ${radius} 0 1 1 ${point(START + SWEEP, radius)}`;
}

/** Takometer: jarum menunjuk `value` pada skala 0 sampai `max`. */
export function Gauge({
  label,
  value,
  text,
  max,
  mark,
}: {
  label: string;
  value: number;
  text: string;
  max: number;
  /** Penanda kecil di tepi, misalnya hari terbaik. */
  mark?: number;
}) {
  const share = Math.min(1, Math.max(0, value / max));
  const markAngle = mark === undefined ? undefined : START + SWEEP * Math.min(1, mark / max);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-88">
      <svg viewBox="0 0 320 320" className="size-full" aria-hidden="true">
        <defs>
          <radialGradient id="gauge-face">
            <stop offset="0.55" stopColor="#0c0e11" />
            <stop offset="1" stopColor="#1b2026" />
          </radialGradient>
          <linearGradient id="gauge-bezel" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#c9cdd2" />
            <stop offset="0.35" stopColor="#4a525b" />
            <stop offset="0.7" stopColor="#20252b" />
            <stop offset="1" stopColor="#7d858e" />
          </linearGradient>
        </defs>
        <circle cx="160" cy="160" r="154" fill="url(#gauge-face)" stroke="url(#gauge-bezel)" strokeWidth="5" />
        <path d={arc(136)} fill="none" stroke="var(--color-line)" strokeWidth="7" />
        <path
          d={arc(136)}
          pathLength={100}
          className="gauge-arc"
          fill="none"
          stroke="var(--color-lamp)"
          strokeWidth="7"
          style={{ "--share": share * 100 } as React.CSSProperties}
        />
        {Array.from({ length: 41 }, (_, index) => {
          const angle = START + (SWEEP / 40) * index;
          const major = index % 10 === 0;
          const [x1, y1] = point(angle, 127);
          const [x2, y2] = point(angle, major ? 110 : index % 5 === 0 ? 116 : 121);
          return (
            <line
              key={index}
              {...{ x1, y1, x2, y2 }}
              stroke={major ? "var(--color-ink)" : "var(--color-edge)"}
              strokeWidth={major ? 3 : 1.5}
            />
          );
        })}
        {[0, 1, 2, 3, 4].map((index) => {
          const [x, y] = point(START + (SWEEP / 4) * index, 89);
          return (
            <text key={index} x={x} y={y + 5} textAnchor="middle" fill="var(--color-soft)" fontSize="14" fontWeight="600">
              {compactNumber((max / 4) * index)}
            </text>
          );
        })}
        {markAngle !== undefined && (
          <path d="M160 34 L153 46 L167 46 Z" fill="var(--color-beam)" transform={`rotate(${markAngle.toFixed(2)} 160 160)`} />
        )}
        <g className="needle" style={{ "--angle": `${(START + SWEEP * share).toFixed(2)}deg` } as React.CSSProperties}>
          <path d="M157 178 L158.8 40 L161.2 40 L163 178 Z" fill="var(--color-oil)" />
        </g>
        <circle cx="160" cy="160" r="15" fill="#23292f" stroke="#59626c" strokeWidth="2" />
        <circle cx="160" cy="160" r="4" fill="#0c0e11" />
      </svg>
      <p className="absolute inset-x-0 bottom-[6.5%] text-center">
        <Rolling value={text} className="block text-[1.45rem] leading-none font-bold tracking-tight" />
        <span className="text-sm text-muted">{label}</span>
      </p>
    </div>
  );
}
