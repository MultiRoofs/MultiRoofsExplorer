export function ColorSwatch({ color }) {
  return (
    <i
      className="legend-swatch"
      style={{ backgroundColor: color }}
      aria-hidden="true"
    />
  );
}
