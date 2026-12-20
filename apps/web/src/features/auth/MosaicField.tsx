// grid cell is 56px (44px tile + 12px gap), keep in sync with the lit tiles below
const CELL = 56;
const TILE_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${CELL}' height='${CELL}'><rect x='6' y='6' width='44' height='44' rx='11' fill='white'/></svg>`,
)}")`;

// [column, row] offsets from the center cell, all outside the card
const LIT: ReadonlyArray<readonly [number, number, number]> = [
  [-7, -3, 0],
  [-6, 2, 2.2],
  [-9, 4, 4.1],
  [6, -4, 1.1],
  [8, 1, 3.3],
  [7, 5, 5.2],
  [-5, -6, 3.8],
  [4, -7, 0.6],
  [-4, 6, 1.7],
  [10, -2, 4.6],
  [-10, -1, 2.9],
  [5, 7, 4.4],
];

export function MosaicField() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden md:block"
    >
      <div
        className="absolute inset-0 bg-foreground opacity-[0.035]"
        style={{
          maskImage: `${TILE_MASK}, radial-gradient(75% 85% at 50% 48%, transparent 14%, rgba(0, 0, 0, 0.3) 50%, black 100%)`,
          maskSize: `${CELL}px ${CELL}px, 100% 100%`,
          maskPosition: "50% 50%, 50% 50%",
          maskComposite: "intersect",
          WebkitMaskComposite: "source-in",
        }}
      />
      {LIT.map(([column, row, delay]) => (
        <span
          key={`${column}:${row}`}
          className="mosaic-glow absolute size-[44px] rounded-[11px] bg-[color-mix(in_oklab,var(--accent)_20%,transparent)] opacity-0 animate-[tile-glow_7s_ease-in-out_infinite]"
          style={{
            left: `calc(50% + ${column * CELL - 22}px)`,
            top: `calc(48% + ${row * CELL - 22}px)`,
            animationDelay: `${delay}s`,
          }}
        />
      ))}
    </div>
  );
}
