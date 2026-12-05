const STAGGERED_LATTICE_POINTS: readonly [number, number][] = [
  [8, 8],
  [0, 0],
  [16, 0],
  [0, 16],
  [16, 16],
];

export function ChromeHeartsCardBackDefs() {
  return (
    <svg
      width="0"
      height="0"
      className="ch-svg-defs"
      aria-hidden="true"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    >
      <defs>
        <g id="ch-arm-north">
          <path d="M -2.1,-13.2 C -2.3,-22.5 -4.4,-33.8 -5.6,-38.8 L 0,-46.2 L 5.6,-38.8 C 4.4,-33.8 2.3,-22.5 2.1,-13.2 A 13.4 13.4 0 0 0 -2.1,-13.2 Z" />
          <path d="M -4.2,-12.7 C -4.9,-21.8 -7.2,-32.4 -9.0,-37.4 C -12.4,-38.1 -16.1,-38.9 -20.4,-40.2 C -19.2,-33.8 -15.4,-26.4 -11.9,-20.2 C -9.8,-16.5 -8.6,-13.4 -8.1,-10.6 A 13.4 13.4 0 0 1 -4.2,-12.7 Z" />
          <path d="M 4.2,-12.7 C 4.9,-21.8 7.2,-32.4 9.0,-37.4 C 12.4,-38.1 16.1,-38.9 20.4,-40.2 C 19.2,-33.8 15.4,-26.4 11.9,-20.2 C 9.8,-16.5 8.6,-13.4 8.1,-10.6 A 13.4 13.4 0 0 0 4.2,-12.7 Z" />
        </g>

        <g id="ch-motif-full">
          <circle cx="0" cy="0" r="10.2" />
          <use href="#ch-arm-north" />
          <use href="#ch-arm-north" transform="rotate(90)" />
          <use href="#ch-arm-north" transform="rotate(180)" />
          <use href="#ch-arm-north" transform="rotate(270)" />
        </g>

        <pattern
          id="ch-grid-dense-3"
          x="0"
          y="0"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          {STAGGERED_LATTICE_POINTS.map(([x, y]) => (
            <g
              key={`${x}-${y}`}
              transform={`translate(${x}, ${y}) scale(0.118)`}
              fill="#FCFBF9"
              stroke="#84868E"
              strokeWidth="4.0"
              strokeLinejoin="round"
            >
              <use href="#ch-motif-full" />
            </g>
          ))}
        </pattern>
      </defs>
    </svg>
  );
}

export function ChromeHeartsCardBack({
  slot,
  className,
}: {
  slot?: number;
  className?: string;
}) {
  return (
    <svg
      className={`ch-card-back-svg${className ? ` ${className}` : ""}`}
      viewBox="0 0 160 224"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-testid={slot !== undefined ? `ch-card-back-${slot}` : "ch-card-back"}
    >
      <rect x="0" y="0" width="160" height="224" rx="12" fill="#FCFBF9" />
      <rect x="7" y="7" width="146" height="210" rx="7" fill="url(#ch-grid-dense-3)" />
      <g transform="translate(80, 112) scale(0.92)" className="ch-center-medallion">
        <use
          href="#ch-motif-full"
          fill="none"
          stroke="#FCFBF9"
          strokeWidth="4.8"
          strokeLinejoin="round"
        />
        <use href="#ch-motif-full" fill="#18191C" />
      </g>
    </svg>
  );
}
