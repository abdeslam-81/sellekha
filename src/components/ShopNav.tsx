"use client";
import { usePathname } from "next/navigation";

const ICON: Record<string, string> = {
  "": "M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z",
  stock: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  caisse: "M4 4h16v6H4zM6 10v10h12V10M9 14h6",
  mouvements: "M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4",
  fournisseurs: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.1M17 19a2 2 0 1 0 0-.1",
  magasins: "M4 10V20h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6",
  commandes: "M9 4h6v3H9zM6 5H4v16h16V5h-2M8 12h8M8 16h5",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5",
  panier: "M3 4h3l2 11h11l2-8H7M10 20a1 1 0 1 0 0-.1M18 20a1 1 0 1 0 0-.1",
  montages: "M8 3h8l-1 4H9zM12 7v5M5 12h14v3H5zM7 15v6M17 15v6",
  profil: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  mecaniciens: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z",
};

export function ShopNav({ base, items }: { base: string; items: { k: string; l: string; s: string; icon?: string; badge?: number; href?: string }[] }) {
  const path = usePathname() || "";
  const cur = path.slice(base.length).split("/")[1] ?? "";
  return (
    <nav className="tabs">
      {items.map(({ k, l, s, icon, badge, href }) => (
        <a key={k} href={href ?? (k ? `${base}/${k}` : base)} className={!href && cur === k ? "on" : ""} aria-label={l} title={l} aria-current={!href && cur === k ? "page" : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={ICON[icon ?? k]} /></svg>
          <span className="l">{l}</span><span className="s">{s}</span>
          {!!badge && <span className="nbadge">{badge}</span>}
        </a>
      ))}
    </nav>
  );
}

export function StoreSelect({ stores, current, label, action, locale }: { stores: { id: string; name: string }[]; current: string; label: string; action: (f: FormData) => void; locale: string }) {
  return (
    <form action={action}>
      <input type="hidden" name="locale" value={locale} />
      <select name="store" dir="auto" defaultValue={current} aria-label={label} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </form>
  );
}
