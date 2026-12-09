/* Vraies photos de pièces, détourées (fond transparent), dans /public/parts.
   Sources libres de droits (Wikimedia Commons) : voir /public/parts/CREDITS.md.
   La photo sert aussi de masque pour faire glisser un reflet lumineux sur la pièce seulement. */

type Kind = "disc" | "plug" | "filter" | "turbo" | "battery";

export function PartArt({ kind, className, uid }: { kind: Kind; className?: string; spin?: boolean; uid?: string }) {
  const id = `p-${kind}${uid ? "-" + uid : ""}`;
  const src = `/parts/${kind}.webp`;
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-m`} style={{ maskType: "alpha" }}>
          <image href={src} x="0" y="0" width="200" height="200" preserveAspectRatio="xMidYMid meet" />
        </mask>
      </defs>
      <image href={src} x="0" y="0" width="200" height="200" preserveAspectRatio="xMidYMid meet" />
      {/* Reflet : une bande de lumière qui traverse la pièce, limitée à sa silhouette. */}
      <g mask={`url(#${id}-m)`}>
        <g transform="rotate(20 100 100)"><rect className="shine" x="-120" y="-60" width="70" height="320" fill={`url(#${id}-shine)`} /></g>
      </g>
    </svg>
  );
}

export type { Kind as PartKind };
