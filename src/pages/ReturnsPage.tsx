import { useState } from "react";
import { Modal } from "../components/Modal";
import { ReasonDialog } from "../components/ReasonDialog";
import { useToast } from "../components/Toast";
import { PageHeader, Pager, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../components/ui";
import { useApi } from "../hooks/useApi";
import { api, errorMessage } from "../services/api";
import type { Paged, ReturnRow } from "../types";
import { formatGHS } from "../utils/format";

const STATUS = { REQUESTED: "Waiting for Manager", APPROVED: "Refunded", REJECTED: "Rejected" } as const;

function ApproveModal({ r, onClose, onDone }: { r: ReturnRow; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [method, setMethod] = useState("CASH");
  const [ref, setRef] = useState("");
  const [cond, setCond] = useState<Record<number, string>>(Object.fromEntries(r.items.map(i => [i.id, i.condition])));
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await api.post(`/returns/${r.id}/approve`, { refundMethod: method, reference: ref || undefined, items: r.items.map(i => ({ returnItemId: i.id, condition: cond[i.id] })) }); toast("Refund approved and recorded"); onDone(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  return (
    <Modal title={`Approve refund for ${r.saleNumber}`} onClose={onClose}>
      <p className="text-sm text-ink-soft">Reason: {r.reason}</p>
      <ul className="mt-2 divide-y divide-rule">{r.items.map(i => (
        <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span>{i.productName} ×{i.quantity}</span>
          <select aria-label={`Condition of ${i.productName}`} className="rounded border border-rule px-2 py-1" value={cond[i.id]} onChange={e => setCond(s => ({ ...s, [i.id]: e.target.value }))}>
            <option value="SELLABLE">Good: back to stock</option><option value="DAMAGED">Damaged: quarantine</option></select></li>))}</ul>
      <label className="mt-3 block text-sm font-medium">Refund paid by
        <select className={inputCls} value={method} onChange={e => setMethod(e.target.value)}><option value="CASH">Cash</option><option value="MOBILE_MONEY">Mobile Money</option><option value="CARD">Card</option><option value="OTHER">Other</option></select></label>
      <label className="mt-2 block text-sm font-medium">Reference (optional)<input className={inputCls} value={ref} onChange={e => setRef(e.target.value)} /></label>
      <p className="mt-2 text-xs text-ink-soft">The amount is calculated by the system from the original sale. You pay the customer yourself and record how; the system does not send money back through Hubtel.</p>
      <div className="mt-4 flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={go}>Approve refund</button></div>
    </Modal>
  );
}

export function ReturnsPage({ manager }: { manager: boolean }) {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [approve, setApprove] = useState<ReturnRow | null>(null);
  const [reject, setReject] = useState<ReturnRow | null>(null);
  const { data, error, loading, reload } = useApi<{ returns: ReturnRow[] } & Paged>("/returns", { status: status || undefined, page });
  return (
    <div>
      <PageHeader title={manager ? "Returns & refunds" : "My returns"} />
      {!manager && <p className="mt-1 text-sm text-ink-soft">To return items, open the sale under “My sales” and press “Return items”. The Manager approves refunds.</p>}
      <select aria-label="Status" className={`${inputCls} max-w-[13rem]`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">All</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>Sale</Th><Th>Items</Th><Th>Reason</Th><Th>Status</Th><Th>Refund</Th><Th /></tr></thead>
          <tbody>
            {data.returns.length === 0 && <tr><Td className="text-ink-soft">No returns.</Td><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.returns.map(r => (
              <tr key={r.id}><Td className="whitespace-nowrap font-medium">{r.saleNumber}<div className="text-xs font-normal text-ink-soft">{r.branch.name} · {r.requestedBy}</div></Td>
                <Td>{r.items.map(i => `${i.productName} ×${i.quantity}${i.condition === "DAMAGED" ? " (damaged)" : ""}`).join(", ")}</Td><Td>{r.reason}</Td>
                <Td>{STATUS[r.status]}{r.decisionNote && <div className="text-xs text-ink-soft">{r.decisionNote}</div>}</Td>
                <Td className="font-semibold">{r.refund ? formatGHS(r.refund.amount) : "—"}</Td>
                <Td className="whitespace-nowrap text-right">{manager && r.status === "REQUESTED" && <><button className={btnPrimary} onClick={() => setApprove(r)}>Approve</button>{" "}<button className={btnGhost} onClick={() => setReject(r)}>Reject</button></>}</Td></tr>))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
      {approve && <ApproveModal r={approve} onClose={() => setApprove(null)} onDone={() => { setApprove(null); reload(); }} />}
      {reject && <ReasonDialog title="Reject this return?" confirmLabel="Reject return" onCancel={() => setReject(null)}
        onConfirm={async reason => { try { await api.post(`/returns/${reject.id}/reject`, { reason }); toast("Return rejected"); setReject(null); reload(); } catch (e) { toast(errorMessage(e), "error"); } }} />}
    </div>
  );
}
