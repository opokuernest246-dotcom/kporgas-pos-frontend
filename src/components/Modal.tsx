import { useEffect, type ReactNode } from "react";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-ink/50 p-0 sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={e => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto bg-white p-5 shadow-xl">
        <h2 className="text-lg font-semibold mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog(p: { title: string; message: string; confirmLabel: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal title={p.title} onClose={p.onCancel}>
      <p className="text-sm">{p.message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button className="rounded border border-rule px-3 py-2 text-sm" onClick={p.onCancel}>Cancel</button>
        <button disabled={p.busy} onClick={p.onConfirm}
          className={`rounded px-4 py-2 text-sm font-semibold disabled:opacity-60 ${p.danger ? "bg-danger text-white" : "bg-marigold text-ink"}`}>
          {p.busy ? "Working…" : p.confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
