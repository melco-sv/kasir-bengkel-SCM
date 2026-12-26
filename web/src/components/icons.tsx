const paths = {
  // Lambang lampu depan di panel motor.
  headlight: "M13 5c5 0 8.5 3 8.5 7s-3.5 7-8.5 7c-1.4-2-2-4.4-2-7s.6-5 2-7ZM8 6.5H2.5M7.2 10.2H2.5M7.2 13.8H2.5M8 17.5H2.5",
  shield: "M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.200L15.5 10",
  alert: "M12 4 2.5 20h19L12 4ZM12 10v4.500M12 17.300h.01",
  home: "M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10",
  cart: "M3 4h2l2.4 11h10.2L20 7H6M9 20h.01M17 20h.01",
  receipt: "M6 3v18l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V3H6ZM9 8h6M9 12h6",
  box: "M12 3 4 7v10l8 4 8-4V7l-8-4ZM4 7l8 4 8-4M12 11v10",
  wrench: "M15 6a4 4 0 0 0-5 5l-6 6 3 3 6-6a4 4 0 0 0 5-5l-3 3-3-3 3-3Z",
  truck: "M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19h.01M17 19h.01",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14c2.5.8 4 3 4 6",
  store: "M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  coins: "M12 3v18M17 7H9.5a2.75 2.75 0 0 0 0 5.5h5a2.75 2.75 0 0 1 0 5.5H6",
  swap: "M4 8h15l-4-4M20 16H5l4 4",
  layers: "m12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5",
  gear: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M6 6l12 12M18 6 6 18",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  printer: "M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z",
};

/** Velg yang berputar, dipakai selama menunggu. */
export function WheelSpinner({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" className={`wheel-spin shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="9.8" strokeWidth="3" />
      <circle cx="12" cy="12" r="2" strokeWidth="1.6" />
      {[0, 72, 144, 216, 288].map((angle) => (
        <path key={angle} d="M12 10V7.200L9.8 4M12 7.2 14.2 4" strokeWidth="1.5" transform={`rotate(${angle} 12 12)`} />
      ))}
    </svg>
  );
}

export type IconName = keyof typeof paths;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
