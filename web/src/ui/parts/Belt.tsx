/** La ceinture de champion, dessinée : trois plaques d'or sur du cuir. */
export const BeltIcon = ({ size = 92 }: { size?: number }) => (
  <svg className="ceinture" width={size} height={size * 0.42} viewBox="0 0 240 100" aria-hidden="true">
    <path d="M4 34Q120 62 236 34v34Q120 96 4 68z" fill="#8e1626" />
    <path d="M4 34Q120 62 236 34M4 68Q120 96 236 68" fill="none" stroke="#ffcf4e" strokeWidth="5" />
    {[44, 196].map((x) => <g key={x}><rect x={x - 21} y={30} width="42" height="46" rx="8" fill="#ffcf4e" stroke="#a8741a" strokeWidth="3" /><circle cx={x} cy={53} r="10" fill="#1f5fb0" stroke="#fff0bd" strokeWidth="3" /></g>)}
    <circle cx="120" cy="54" r="44" fill="#ffcf4e" stroke="#a8741a" strokeWidth="3" /><circle cx="120" cy="54" r="32" fill="#b01c2e" stroke="#fff0bd" strokeWidth="4" />
    <path d="m120 29 7.400 15.600 17 2.200-12.500 11.800 3.200 16.900L120 67.200l-15.100 8.300 3.200-16.900-12.500-11.800 17-2.200z" fill="#ffe28a" />
  </svg>
);
