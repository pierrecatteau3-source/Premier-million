/** Un cercle, écrit comme un tracé. */
export const circle = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const ICONS = {
  chart: "M4 4v16h16M8 15l4-5 3 3 5-7",
  settings: `M4 7h9M19 7h1M4 17h1M11 17h9${circle(16, 7, 2.6)}${circle(8, 17, 2.6)}`,
  plus: "M12 5v14M5 12h14",
  island: "M3 11h18l-4 5-5 5-5-5zM8 11c0-3.500 1.500-7 4-7s4 3.500 4 7",
  pencil: "M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4",
  cross: "M6 6l12 12M18 6L6 18",
  check: "M5 13l4 4L19 7",
  search: `${circle(11, 11, 6.5)}M16 16l4.5 4.5`,
};

type Props = { d: string; fill?: string; size?: number; width?: number };

export function Icon({ d, fill = "", size = 19, width = 2 }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>
      <path d={d} />
      {fill && <path d={fill} fill="currentColor" stroke="none" />}
    </svg>
  );
}
