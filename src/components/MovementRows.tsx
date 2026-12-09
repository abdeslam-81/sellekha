import { money, shortDate, tf, type Dict, type Locale } from "@/lib/i18n";

export interface MvRow {
  id: string; kind: "in" | "out" | "transfer" | "count" | "sale"; qty: number; store_id: string; to_store_id: string | null;
  unit_price: number | null; note: string | null; created_at: string; ref: string; name: string;
}

export function MovementRows({ rows, t, locale, storeId, stores }: { rows: MvRow[]; t: Dict; locale: Locale; storeId: string; stores: { id: string; name: string }[] }) {
  const nameOf = (id: string | null) => stores.find((s) => s.id === id)?.name ?? "—";
  const m = t.mv;
  return (
    <table className="stack">
      <thead><tr><th>{m.thDate}</th><th>{m.thType}</th><th>{m.thPart}</th><th className="n">{m.thQty}</th><th>{m.thDetail}</th></tr></thead>
      <tbody>
        {rows.map((r) => {
          const inbound = r.kind === "transfer" && r.to_store_id === storeId && r.store_id !== storeId;
          const q = inbound ? -r.qty : r.qty;
          const det = r.kind === "transfer"
            ? inbound ? tf(m.from, { x: nameOf(r.store_id) }) : tf(m.to, { x: nameOf(r.to_store_id) })
            : [r.note, r.kind === "in" && r.unit_price ? tf(m.buyAt, { x: money(r.unit_price, locale) }) : ""].filter(Boolean).join(" · ");
          return (
            <tr key={r.id}>
              <td data-l={m.thDate} style={{ whiteSpace: "nowrap" }}>{shortDate(r.created_at, locale)}</td>
              <td data-l={m.thType}><span className={`bd ${q > 0 ? "ok" : q < 0 ? "out" : "in"}`}>{m.kinds[r.kind]}</span></td>
              <td data-l={m.thPart}>{r.name}<br /><span className="ref">{r.ref}</span></td>
              <td className="n" data-l={m.thQty}><b dir="ltr">{q > 0 ? "+" : ""}{q}</b></td>
              <td className="veh" data-l={m.thDetail}>{det}</td>
            </tr>
          );
        })}
        {!rows.length && <tr><td colSpan={5} className="empty">{m.none}</td></tr>}
      </tbody>
    </table>
  );
}
