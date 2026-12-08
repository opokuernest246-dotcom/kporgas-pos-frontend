import { useState } from "react";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { btnGhost, btnPrimary, inputCls } from "./ui";
import { api, errorMessage } from "../services/api";
import type { Sale } from "../types";
import { formatGHS } from "../utils/format";

export function ReturnRequestModal({ sale, onClose, onDone }: { sale: Sale; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [qty, setQty] = useState<Record<number, string>>({});
  const [cond, setCond] = useState<Record<number, string>>({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const lines = sale.items.map(i => ({ saleItemId: i.id, quantity: Number(qty[i.id] ?? 0), condition: cond[i.id] ?? "SELLABLE", max: i.quantity })).filter(l => l.quantity > 0);
  const valid = lines.length > 0 && lines.every(l => Number.isInteger(l.quantity) && l.quantity <= l.max) && reason.trim().length >= 3;
  const submit = async () => {
    setBusy(true);
    try { await api.post("/returns", { saleId: sale.id, reason: reason.trim(), items: lines.map(({ max: _m, ...l }) => l) }); toast("Return requested. The Manager will review it."); onDone(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  return (
    <Modal title={`Return items from ${sale.saleNumber}`} onClose={onClose}>
      <p className="text-sm text-ink-soft">The refund is worked out from the original sale (including its discount and tax) when the Manager approves.</p>
      <ul className="mt-3 divide-y divide-rule">{sale.items.map(i => (
        <li key={i.id} className="py-2 text-sm">
          <div className="flex justify-between"><span>{i.productName} <span className="text-ink-soft">(bought {i.quantity} at {formatGHS(i.unitPrice)})</span></span></div>
          <div className="mt-1 flex gap-2">
            <input aria-label={`Return quantity for ${i.productName}`} inputMode="numeric" placeholder="Qty" className="w-20 rounded border border-rule px-2 py-1" value={qty[i.id] ?? ""} onChange={e => setQty(s => ({ ...s, [i.id]: e.target.value }))} />
            <select aria-label={`Condition of ${i.productName}`} className="rounded border border-rule px-2 py-1" value={cond[i.id] ?? "SELLABLE"} onChange={e => setCond(s => ({ ...s, [i.id]: e.target.value }))}>
              <option value="SELLABLE">Good, can be resold</option><option value="DAMAGED">Damaged</option></select>
          </div>
        </li>))}</ul>
      <label className="mt-3 block text-sm font-medium">Reason<input className={inputCls} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <div className="mt-5 flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!valid || busy} onClick={submit}>{busy ? "Sending…" : "Request return"}</button></div>
    </Modal>
  );
}
