/* Pièces auto dessinées en SVG, rendu métal + reflet animé (aucune photo externe, léger et net à toute taille).
   Chaque pièce a sa silhouette réutilisée comme masque pour faire glisser un reflet lumineux dessus. */

type Kind = "disc" | "piston" | "plug" | "gear" | "filter" | "turbo";

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-steel`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#F4F4F2" /><stop offset=".35" stopColor="#A9ABB0" /><stop offset=".55" stopColor="#E9EAEC" /><stop offset=".8" stopColor="#6E7076" /><stop offset="1" stopColor="#C9CBCF" />
      </linearGradient>
      <linearGradient id={`${id}-dark`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4A4A52" /><stop offset="1" stopColor="#16161A" />
      </linearGradient>
      <linearGradient id={`${id}-yel`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFE07A" /><stop offset=".5" stopColor="#FFC400" /><stop offset="1" stopColor="#B88700" />
      </linearGradient>
      <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

function Shape({ kind, id }: { kind: Kind; id: string }) {
  const S = `url(#${id}-steel)`, D = `url(#${id}-dark)`, Y = `url(#${id}-yel)`;
  switch (kind) {
    case "disc":
      return (
        <g>
          <circle cx="100" cy="100" r="92" fill={S} />
          <circle cx="100" cy="100" r="80" fill="none" stroke="#8A8C92" strokeWidth="1.5" strokeDasharray="2 6" />
          {[...Array(12)].map((_, i) => { const a = (i * Math.PI) / 6; return <circle key={i} cx={100 + 62 * Math.cos(a)} cy={100 + 62 * Math.sin(a)} r="4.5" fill="#3A3A40" />; })}
          <circle cx="100" cy="100" r="40" fill={D} />
          <circle cx="100" cy="100" r="30" fill={S} />
          {[...Array(5)].map((_, i) => { const a = (i * 2 * Math.PI) / 5 - Math.PI / 2; return <circle key={i} cx={100 + 18 * Math.cos(a)} cy={100 + 18 * Math.sin(a)} r="4" fill="#16161A" />; })}
          <circle cx="100" cy="100" r="8" fill="#16161A" />
          <path d="M150 28a92 92 0 0 1 38 50l-30 10a60 60 0 0 0-24-32z" fill={Y} />
          <rect x="160" y="52" width="10" height="16" rx="3" transform="rotate(35 165 60)" fill="#16161A" />
        </g>
      );
    case "piston":
      return (
        <g>
          <rect x="45" y="20" width="110" height="86" rx="10" fill={S} />
          {[34, 46, 58].map((y) => <rect key={y} x="45" y={y} width="110" height="4" fill="#5A5C62" />)}
          <circle cx="100" cy="92" r="12" fill={D} />
          <path d="M70 100h60l-14 70h-32z" fill={S} />
          <circle cx="100" cy="176" r="20" fill="none" stroke={S} strokeWidth="12" />
          <rect x="86" y="190" width="28" height="8" rx="3" fill="#6E7076" />
        </g>
      );
    case "plug":
      return (
        <g>
          <rect x="88" y="6" width="24" height="26" rx="4" fill={S} />
          <path d="M80 32h40l6 70H74z" fill="#F7F5F0" stroke="#C9C6BC" />
          {[44, 56, 68, 80].map((y) => <rect key={y} x="76" y={y} width="48" height="5" rx="2" fill="#E2DFD6" />)}
          <path d="M66 102h68v26l-8 8H74l-8-8z" fill={S} />
          <rect x="78" y="136" width="44" height="40" fill={S} />
          {[140, 148, 156, 164, 172].map((y) => <rect key={y} x="76" y={y} width="48" height="3" fill="#6E7076" />)}
          <rect x="96" y="176" width="8" height="12" fill="#6E7076" />
          <path d="M104 188h10v6h-10z" fill="#6E7076" />
        </g>
      );
    case "gear":
      return (
        <g>
          {[...Array(14)].map((_, i) => <rect key={i} x="92" y="6" width="16" height="24" rx="3" fill={S} transform={`rotate(${(i * 360) / 14} 100 100)`} />)}
          <circle cx="100" cy="100" r="76" fill={S} />
          <circle cx="100" cy="100" r="54" fill="none" stroke="#7C7E84" strokeWidth="3" />
          {[...Array(6)].map((_, i) => <circle key={i} cx={100 + 38 * Math.cos((i * Math.PI) / 3)} cy={100 + 38 * Math.sin((i * Math.PI) / 3)} r="9" fill="#3A3A40" />)}
          <circle cx="100" cy="100" r="20" fill={Y} />
          <path d="M100 86l12 7v14l-12 7-12-7V93z" fill="#16161A" />
        </g>
      );
    case "filter":
      return (
        <g>
          <rect x="40" y="30" width="120" height="150" rx="14" fill={Y} />
          <rect x="40" y="30" width="120" height="22" rx="8" fill={D} />
          {[...Array(9)].map((_, i) => <rect key={i} x={50 + i * 12.5} y="62" width="4" height="98" rx="2" fill="#16161A" opacity=".18" />)}
          <rect x="54" y="96" width="92" height="30" rx="4" fill="#16161A" />
          <text x="100" y="117" textAnchor="middle" fontFamily="Archivo, sans-serif" fontWeight="900" fontSize="17" fill="#FFC400">SELLEKHA</text>
          <ellipse cx="100" cy="180" rx="60" ry="10" fill={D} />
        </g>
      );
    case "turbo":
      return (
        <g>
          <path d="M100 18a82 82 0 1 1-80 100h40a42 42 0 1 0 40-58z" fill={S} />
          <circle cx="100" cy="100" r="44" fill={D} />
          {[...Array(10)].map((_, i) => <path key={i} d="M100 100 L100 62 Q118 70 112 96z" fill={S} transform={`rotate(${i * 36} 100 100)`} />)}
          <circle cx="100" cy="100" r="9" fill={Y} />
          <rect x="16" y="118" width="46" height="34" rx="6" fill={S} />
          <rect x="10" y="114" width="10" height="42" rx="3" fill="#6E7076" />
        </g>
      );
  }
}

export function PartArt({ kind, className, spin, uid }: { kind: Kind; className?: string; spin?: boolean; uid?: string }) {
  const id = `p-${kind}${uid ? "-" + uid : ""}`;
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <Defs id={id} />
      <clipPath id={`${id}-clip`}><Shape kind={kind} id={id} /></clipPath>
      <g className={spin ? "spin" : undefined} style={{ transformOrigin: "100px 100px" }}><Shape kind={kind} id={id} /></g>
      {/* Reflet : une bande de lumière qui traverse la pièce, limitée à sa silhouette. */}
      <g clipPath={`url(#${id}-clip)`}>
        <g transform="rotate(20 100 100)"><rect className="shine" x="-120" y="-60" width="70" height="320" fill={`url(#${id}-shine)`} /></g>
      </g>
    </svg>
  );
}

export type { Kind as PartKind };
