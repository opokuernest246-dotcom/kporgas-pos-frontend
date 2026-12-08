import { useState } from "react";
import { Modal } from "./Modal";
import { btnDanger, btnGhost, inputCls } from "./ui";

/** Asks for a written reason before a significant action (reject, cancel, void). */
export function ReasonDialog({ title, label = "Reason", confirmLabel, onConfirm, onCancel }: { title: string; label?: string; confirmLabel: string; onConfirm: (reason: string) => void | Promise<void>; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onCancel}>
      <label className="block text-sm font-medium">{label}<input autoFocus className={inputCls} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <div className="mt-5 flex justify-end gap-2">
        <button className={btnGhost} onClick={onCancel}>Back</button>
        <button className={btnDanger} disabled={busy || reason.trim().length < 3} onClick={async () => { setBusy(true); await onConfirm(reason.trim()); setBusy(false); }}>{busy ? "Working…" : confirmLabel}</button>
      </div>
    </Modal>
  );
}
