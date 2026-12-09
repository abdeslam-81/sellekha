export type Level = "ok" | "low" | "out";
export const levelOf = (qty: number, min: number): Level => (qty <= 0 ? "out" : qty <= min ? "low" : "ok");
