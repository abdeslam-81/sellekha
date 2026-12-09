"use client";
import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { placeOrder, type OrderState } from "@/app/actions/orders";
import { money, tf, type Dict, type Locale } from "@/lib/i18n";

/* Panier gardé dans le navigateur (localStorage). Les prix affichés sont indicatifs :
   le serveur relit prix et stock au moment de la commande. */
export interface CartItem { part_id: string; store_id: string; store: string; wilaya?: string | null; ref: string; name: string; price: number; max: number; qty?: number }
const KEY = "sk_cart";
const listeners = new Set<() => void>();
let cache: CartItem[] | null = null;
const read = (): CartItem[] => {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { cache = []; }
  return cache!;
};
const write = (v: CartItem[]) => { cache = v; localStorage.setItem(KEY, JSON.stringify(v)); listeners.forEach((f) => f()); };
const EMPTY: CartItem[] = [];
function useCart() {
  return useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, read, () => EMPTY);
}

export function AddToCart({ item, label, done }: { item: CartItem; label: string; done: string }) {
  const cart = useCart();
  const [flash, setFlash] = useState(false);
  const inCart = cart.find((c) => c.part_id === item.part_id && c.store_id === item.store_id);
  return (
    <button
      type="button"
      className={`btn s ${flash ? "" : "k"}`}
      disabled={!!inCart && (inCart.qty ?? 1) >= item.max}
      onClick={() => {
        const c = read();
        const i = c.findIndex((x) => x.part_id === item.part_id && x.store_id === item.store_id);
        write(i >= 0 ? c.map((x, j) => (j === i ? { ...x, qty: Math.min(item.max, (x.qty ?? 1) + 1) } : x)) : [...c, { ...item, qty: 1 }]);
        setFlash(true); setTimeout(() => setFlash(false), 1200);
      }}
    >
      {flash ? done : `${label}${inCart ? ` (${inCart.qty ?? 1})` : ""}`}
    </button>
  );
}

export interface Mech { id: string; name: string; wilaya: string | null; avatar_id: string | null; mobile: boolean; workshop: string | null; rating: number | null; reviews: number }

export function CartView({ locale, t, phone, mechs }: { locale: Locale; t: Dict; phone: string; mechs: Mech[] }) {
  const cart = useCart();
  const b = t.buy;
  const stores = [...new Map(cart.map((c) => [c.store_id, c.store])).entries()];
  if (!cart.length) return <p className="empty card">{b.cartEmpty}</p>;
  return (
    <>
      <p className="sub" style={{ marginTop: 0 }}>{b.perStore}</p>
      <div className="grid g2">
        {stores.map(([sid, name]) => <StoreOrder key={sid} storeId={sid} storeName={name} items={cart.filter((c) => c.store_id === sid)} locale={locale} t={t} phone={phone} mechs={mechs} />)}
      </div>
    </>
  );
}

type Svc = "pickup" | "home" | "install_home" | "install_workshop";

function StoreOrder({ storeId, storeName, items, locale, t, phone, mechs }: { storeId: string; storeName: string; items: CartItem[]; locale: Locale; t: Dict; phone: string; mechs: Mech[] }) {
  const b = t.buy, S = t.service;
  const [svc, setSvc] = useState<Svc>("pickup");
  const delivery = svc === "pickup" ? "pickup" : "delivery";
  const install = svc === "install_home" || svc === "install_workshop";
  const wilaya = items[0]?.wilaya ?? null;
  // Montage chez le client : seulement les mécaniciens qui se déplacent. Toujours dans la wilaya du magasin.
  const offered = mechs.filter((m) => (!wilaya || m.wilaya === wilaya) && (svc !== "install_home" || m.mobile));
  const options: [Svc, string, string][] = [["pickup", b.pickup, S.pickupSub], ["home", S.home, S.homeSub],
    ...(mechs.length ? [["install_home", S.installHome, S.installHomeSub], ["install_workshop", S.installShop, S.installShopSub]] as [Svc, string, string][] : [])];
  const [st, action, pending] = useActionState<OrderState, FormData>(placeOrder, {});
  useEffect(() => {
    if (!st.number) return;
    write(read().filter((c) => c.store_id !== storeId));
    if (!read().length) window.location.href = `/${locale}/pieces/commandes?sent=${encodeURIComponent(st.number)}`;
  }, [st.number, storeId, locale]);
  const setQty = (pid: string, q: number) => write(read().map((c) => (c.part_id === pid && c.store_id === storeId ? { ...c, qty: q } : c)).filter((c) => (c.qty ?? 1) > 0));
  const total = items.reduce((a, c) => a + (c.qty ?? 1) * c.price, 0);
  const err = st.error ? (st.error === "errStock" ? tf(b.errStock, { ref: st.ref ?? "" }) : ((b as Record<string, unknown>)[st.error] ?? (S as Record<string, unknown>)[st.error]) as string ?? t.common.invalid) : "";
  return (
    <form className="card" action={action}>
      <h2>{tf(b.from, { store: storeName })}</h2>
      {err && <p className="alert" role="alert">{err}</p>}
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="store_id" value={storeId} />
      <input type="hidden" name="delivery" value={delivery} />
      <input type="hidden" name="service" value={install ? svc : "none"} />
      <input type="hidden" name="lines" value={JSON.stringify(items.map((c) => ({ part_id: c.part_id, qty: c.qty ?? 1 })))} />
      <div className="cart">
        {items.map((c) => (
          <div key={c.part_id}>
            <span><b>{c.name}</b><br /><span className="ref">{c.ref}</span></span>
            <b className="n" style={{ textAlign: "end" }}>{money((c.qty ?? 1) * c.price, locale)}</b>
            <span className="qty">
              <button type="button" aria-label={t.pos.less} onClick={() => setQty(c.part_id, (c.qty ?? 1) - 1)}>−</button>
              <input value={c.qty ?? 1} readOnly aria-label={t.pos.qty} />
              <button type="button" aria-label={t.pos.more} disabled={(c.qty ?? 1) >= c.max} onClick={() => setQty(c.part_id, (c.qty ?? 1) + 1)}>+</button>
            </span>
            <button type="button" className="btn s" onClick={() => setQty(c.part_id, 0)}>{b.remove}</button>
          </div>
        ))}
      </div>
      <div className="tot"><span>{b.subtotal}</span><span>{money(total, locale)}</span></div>
      <h3 style={{ marginTop: 6 }}>{S.title}</h3>
      <div className="svc" role="radiogroup">
        {options.map(([k, label, sub]) => (
          <label key={k}><input type="radio" name={`svc-${storeId}`} checked={svc === k} onChange={() => setSvc(k)} />{label}<small>{sub}</small></label>
        ))}
      </div>
      {install && (
        <>
          <label>{S.chooseMech}</label>
          {offered.length ? (
            <div className="mechs">
              {offered.map((m) => (
                <label key={m.id}>
                  <input type="radio" name="mechanic_id" value={m.id} required />
                  <span style={{ flex: 1 }}><b>{m.name}</b>{m.workshop ? ` · ${m.workshop}` : ""}<br /><small className="veh">{m.reviews ? `★ ${(m.rating ?? 0).toFixed(1)} (${m.reviews})` : t.profile.noRating}{m.wilaya ? ` · ${m.wilaya}` : ""}</small></span>
                  <a href={`/${locale}/p/${m.id}`} target="_blank" rel="noopener" className="veh">{t.profile.seeProfile}</a>
                </label>
              ))}
            </div>
          ) : <p className="empty">{S.noMech}</p>}
          <label>{S.when}<input type="datetime-local" name="appointment" required min={new Date(Date.now() + 3600_000).toISOString().slice(0, 16)} /></label>
        </>
      )}
      <div className="fg">
        {delivery === "delivery" && svc !== "install_workshop" && <label className="full">{b.address}<input name="address" required minLength={5} maxLength={300} /></label>}
        <label>{b.phone}<input name="phone" required inputMode="tel" maxLength={30} defaultValue={phone} dir="ltr" /></label>
        <label>{b.note}<input name="note" maxLength={300} /></label>
      </div>
      <button className="btn y w" disabled={pending || (install && !offered.length)}>{b.order}</button>
    </form>
  );
}
