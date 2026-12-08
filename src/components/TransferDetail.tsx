import { useState } from "react";
import { Modal } from "./Modal";
import { ReasonDialog } from "./ReasonDialog";
import { useToast } from "./Toast";
import { btnGhost, btnPrimary, inputCls } from "./ui";
import { useApi } from "../hooks/useApi";
import { api, errorMessage } from "../services/api";
import type { Transfer } from "../types";

export const TRANSFER_STATUS: Record<string, string> = {
  PENDING_APPROVAL: "Waiting for approval", APPROVED: "Approved (stock reserved)", REJECTED: "Rejected", IN_TRANSIT: "In transit", PARTIALLY_RECEIVED: "Partly received",
  RECEIVED: "Received", CANCELLED: "Cancelled", DISCREPANCY_REPORTED: "Closed with discrepancy",
};
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GH") : "—");

export function TransferDetail({ id, manager, onClose, onChanged }: { id: number; manager: boolean; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const { data, error, reload } = useApi<{ transfer: Transfer }>(`/transfers/${id}`);
  const t = data?.transfer;
  const [recv, setRecv] = useState<Record<number, string>>({});
  const [lost, setLost] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<"reject" | "cancel" | null>(null);
  const waiting = t && (t.status === "IN_TRANSIT" || t.status === "PARTIALLY_RECEIVED");

  const run = async (what: string, body: object = {}, ok = "Done") => {
    setBusy(true);
    try { await api.post(`/transfers/${id}/${what}`, body); toast(ok); setRecv({}); setLost({}); setNotes(""); reload(); onChanged(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const lines = (m: Record<number, string>) => (t?.items ?? []).map(i => ({ itemId: i.id, quantity: Number(m[i.id] ?? 0) })).filter(l => l.quantity > 0);
  const valid = (m: Record<number, string>) => (t?.items ?? []).every(i => { const n = Number(m[i.id] ?? 0); return Number.isInteger(n) && n >= 0 && n <= i.outstandingQty; });

  return (
    <Modal title={t ? `Transfer ${t.reference}` : "Transfer"} onClose={onClose}>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!t && !error && <p role="status" className="text-sm">Loading…</p>}
      {t && (<>
        <p className="text-sm"><strong>{t.fromBranch.name}</strong> → <strong>{t.toBranch.name}</strong></p>
        <p className="mt-1 inline-block rounded bg-marigold/20 px-2 py-0.5 text-xs font-medium">{TRANSFER_STATUS[t.status] ?? t.status}</p>
        <p className="mt-2 text-sm text-ink-soft">Reason: {t.reason}</p>
        <ul className="mt-1 text-xs text-ink-soft">
          <li>Requested {fmt(t.requestedAt)}{t.requestedBy ? ` by ${t.requestedBy}` : ""}</li>
          {t.approvedAt && <li>Approved {fmt(t.approvedAt)}{t.approvedBy ? ` by ${t.approvedBy}` : ""}</li>}
          {t.dispatchedAt && <li>Dispatched {fmt(t.dispatchedAt)}{t.dispatchedBy ? ` by ${t.dispatchedBy}` : ""}</li>}
          {t.receivedAt && <li>Last receipt {fmt(t.receivedAt)}{t.receivedBy ? ` by ${t.receivedBy}` : ""}</li>}
          {t.rejectionReason && <li className="text-danger">Reason given: {t.rejectionReason}</li>}
        </ul>

        <table className="mt-3 w-full text-sm">
          <thead><tr className="text-left"><th className="py-1">Product</th><th>Asked</th><th>Sent</th><th>Received</th><th>Lost</th><th>Waiting</th>{waiting && <th>Receive now</th>}</tr></thead>
          <tbody>{t.items.map(i => (
            <tr key={i.id} className="border-t border-rule">
              <td className="py-1">{i.productName}</td><td>{i.requestedQty}</td><td>{i.dispatchedQty}</td><td>{i.receivedQty}</td><td>{i.writtenOffQty}</td><td>{i.outstandingQty}</td>
              {waiting && <td>{i.outstandingQty > 0 ? <input aria-label={`Receive ${i.productName}`} inputMode="numeric" className="w-20 rounded border border-rule px-2 py-1" placeholder={`max ${i.outstandingQty}`}
                value={recv[i.id] ?? ""} onChange={e => setRecv(s => ({ ...s, [i.id]: e.target.value }))} /> : "—"}</td>}
            </tr>))}</tbody>
        </table>
        {t.discrepancyNotes && <pre className="mt-3 whitespace-pre-wrap rounded bg-paper p-2 text-xs">{t.discrepancyNotes}</pre>}

        {waiting && (<div className="mt-4 border-t border-rule pt-3">
          <label className="block text-sm font-medium">Notes (optional, e.g. what was missing)<input className={inputCls} value={notes} onChange={e => setNotes(e.target.value)} /></label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={btnGhost} onClick={() => setRecv(Object.fromEntries(t.items.map(i => [i.id, String(i.outstandingQty)])))}>Fill with everything waiting</button>
            <button className={btnPrimary} disabled={busy || !valid(recv) || lines(recv).length === 0} onClick={() => run("receive", { items: lines(recv), notes: notes || undefined }, "Receipt confirmed. Stock added to the receiving branch.")}>Confirm what arrived</button>
          </div>
          {manager && (<div className="mt-4 border-t border-rule pt-3">
            <p className="text-sm font-medium">Units that will never arrive</p>
            <p className="text-xs text-ink-soft">Write them off as a recorded discrepancy. No stock is added anywhere.</p>
            <div className="mt-1 flex flex-wrap gap-2">{t.items.filter(i => i.outstandingQty > 0).map(i => (
              <label key={i.id} className="text-xs">{i.productName}<input aria-label={`Lost ${i.productName}`} inputMode="numeric" className="ml-1 w-16 rounded border border-rule px-2 py-1" placeholder={`max ${i.outstandingQty}`}
                value={lost[i.id] ?? ""} onChange={e => setLost(s => ({ ...s, [i.id]: e.target.value }))} /></label>))}</div>
            <button className={`${btnGhost} mt-2`} disabled={busy || !valid(lost) || lines(lost).length === 0 || notes.trim().length < 3}
              onClick={() => run("discrepancy", { items: lines(lost), notes }, "Discrepancy recorded")}>Record discrepancy (notes required)</button>
          </div>)}
        </div>)}

        {manager && (<div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-rule pt-3">
          {t.status === "PENDING_APPROVAL" && <>
            <button className={btnGhost} onClick={() => setDialog("reject")}>Reject</button>
            <button className={btnPrimary} disabled={busy} onClick={() => run("approve", {}, "Approved. Stock reserved at the sending branch.")}>Approve</button></>}
          {t.status === "APPROVED" && <>
            <button className={btnGhost} onClick={() => setDialog("cancel")}>Cancel transfer</button>
            <button className={btnPrimary} disabled={busy} onClick={() => run("dispatch", {}, "Dispatched. Stock left the sending branch and is now in transit.")}>Confirm dispatch</button></>}
        </div>)}
        <div className="mt-3 text-right"><button className={btnGhost} onClick={onClose}>Close</button></div>
        {dialog && <ReasonDialog title={dialog === "reject" ? "Reject transfer" : "Cancel transfer"} confirmLabel={dialog === "reject" ? "Reject" : "Cancel transfer"}
          onCancel={() => setDialog(null)} onConfirm={async r => { await run(dialog, { reason: r }, dialog === "reject" ? "Transfer rejected" : "Transfer cancelled. Reserved stock released."); setDialog(null); }} />}
      </>)}
    </Modal>
  );
}
