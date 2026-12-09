import { tf, type Dict } from "@/lib/i18n";
import { levelOf } from "@/lib/levels";

export function LevelBadge({ qty, min, t }: { qty: number; min: number; t: Dict }) {
  const l = levelOf(qty, min);
  return <span className={`bd ${l}`}>{l === "out" ? t.stock.out : l === "low" ? tf(t.stock.low, { n: qty }) : qty}</span>;
}
