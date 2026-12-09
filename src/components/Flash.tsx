import { tf, type Dict } from "@/lib/i18n";

/** Message de confirmation ou d'erreur après une action (?ok=… / ?err=…). */
export function Flash({ t, sp, scope }: { t: Dict; sp: Record<string, string | undefined>; scope: "part" | "mv" | "sup" | "stores" }) {
  if (sp.ok) {
    const msg = sp.ok === "moved" ? t.mv.saved : sp.ok === "deleted" ? t.common.deleted : t.common.saved;
    return <p className="okmsg" role="status">{msg}</p>;
  }
  if (sp.err) {
    const table = t[scope] as Record<string, unknown>;
    const raw = sp.err === "confirm" ? t.part.confirmDel : typeof table[sp.err] === "string" ? (table[sp.err] as string) : t.common.invalid;
    return <p className="alert" role="alert">{tf(raw, { n: sp.n ?? "0" })}</p>;
  }
  return null;
}
