import type { ReactNode } from "react";
import type { Paged } from "../types";

export const btnPrimary = "rounded bg-marigold px-4 py-2 text-sm font-semibold text-ink hover:bg-marigold-dark disabled:opacity-60";
export const btnGhost = "rounded border border-rule bg-white px-3 py-1.5 text-sm font-medium hover:bg-paper disabled:opacity-60";
export const btnDanger = "rounded bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60";
export const inputCls = "mt-1 w-full rounded border border-rule bg-white px-3 py-2 text-sm focus:border-leaf disabled:bg-paper";

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="mt-4 first:mt-0">
      <label className="block text-sm font-medium">{label}{children}</label>
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}

export function Pager({ meta, onPage }: { meta: Paged; onPage: (p: number) => void }) {
  if (meta.totalPages <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-between text-sm">
      <span className="text-ink-soft">Page {meta.page} of {meta.totalPages} · {meta.total} records</span>
      <span className="flex gap-2">
        <button className={btnGhost} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
        <button className={btnGhost} disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>Next</button>
      </span>
    </div>
  );
}

export const StatusBadge = ({ active }: { active: boolean }) => (
  <span className={`rounded px-2 py-0.5 text-xs font-medium ${active ? "bg-leaf/10 text-leaf-dark" : "bg-ink/10 text-ink-soft"}`}>
    {active ? "Active" : "Inactive"}
  </span>
);

export const PageHeader = ({ title, action }: { title: string; action?: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-semibold">{title}</h1>{action}
  </div>
);

export const TableWrap = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 overflow-x-auto border border-rule bg-white"><table className="w-full text-sm">{children}</table></div>
);
export const Th = ({ children }: { children?: ReactNode }) => <th className="px-4 py-2 text-left font-semibold bg-paper whitespace-nowrap">{children}</th>;
export const Td = ({ children, className = "" }: { children?: ReactNode; className?: string }) => <td className={`px-4 py-2 border-t border-rule ${className}`}>{children}</td>;

export const StockBadge = ({ state }: { state: "OK" | "LOW" | "OUT" }) => (
  <span className={`rounded px-2 py-0.5 text-xs font-medium ${state === "OUT" ? "bg-danger/10 text-danger" : state === "LOW" ? "bg-marigold/20 text-ink" : "bg-leaf/10 text-leaf-dark"}`}>
    {state === "OUT" ? "Out of stock" : state === "LOW" ? "Low stock" : "In stock"}
  </span>
);
