import { ICONES, PILIERS } from "@/engine/catalogue";

type Props = { pillar: number; size?: number };

export function PillarIcon({ pillar, size = 36 }: Props) {
  const icon = ICONES[pillar]!;
  return (
    <span className="ic" aria-hidden="true" style={{ width: size, height: size, background: PILIERS[pillar]!.css }}>
      <svg viewBox="0 0 32 32" strokeLinecap="round" strokeLinejoin="round">
        <path d={icon.plein} fill="#2b1608" stroke="#2b1608" strokeWidth="1.6" />
        <path d={icon.clair} fill="#fff3d2" />
        <path d={icon.trait} fill="none" stroke="#fff3d2" strokeWidth="2.4" />
      </svg>
    </span>
  );
}
