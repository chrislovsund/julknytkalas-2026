const TREES = Array.from({ length: 16 }, (_, i) => ({
  x: i * 66 - 10,
  h: 62 + ((i * 37) % 5) * 9 + (i % 3) * 7,
}));

const BASE = 120;

function firPath(x: number, h: number) {
  const w = h * 0.5;
  const points: [number, number][] = [
    [x, BASE - h],
    [x + w * 0.45, BASE - h * 0.68],
    [x + w * 0.25, BASE - h * 0.68],
    [x + w * 0.78, BASE - h * 0.38],
    [x + w * 0.45, BASE - h * 0.38],
    [x + w, BASE - h * 0.08],
    [x + w * 0.14, BASE - h * 0.08],
    [x + w * 0.14, BASE],
    [x - w * 0.14, BASE],
    [x - w * 0.14, BASE - h * 0.08],
    [x - w, BASE - h * 0.08],
    [x - w * 0.45, BASE - h * 0.38],
    [x - w * 0.78, BASE - h * 0.38],
    [x - w * 0.25, BASE - h * 0.68],
    [x - w * 0.45, BASE - h * 0.68],
  ];
  return `M${points.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join("L")}Z`;
}

export function FirRow({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 1000 ${BASE}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {TREES.map((tree) => (
        <path key={tree.x} d={firPath(tree.x, tree.h)} fill="currentColor" />
      ))}
    </svg>
  );
}

export function Snowfall({ page = false }: { page?: boolean }) {
  return <div className={page ? "snowfall page-wide" : "snowfall"} aria-hidden="true" />;
}
