/** randomUUID needs a secure context; fall back so POS terminals on plain-http LANs still work. */
export function uuid(): string {
  if (typeof crypto !== "undefined") {
    const c = crypto as Crypto & { randomUUID?: () => string };
    if (typeof c.randomUUID === "function") {
      return c.randomUUID();
    }
    if (typeof c.getRandomValues === "function") {
      const b = c.getRandomValues(new Uint8Array(16));
      b[6] = (b[6]! & 0x0f) | 0x40;
      b[8] = (b[8]! & 0x3f) | 0x80;
      const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    }
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
export const toCents = (v: string) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) : 0; };

