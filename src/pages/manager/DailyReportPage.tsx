import { useEffect, useState } from "react";
import { ConfirmDialog } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { PageHeader, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { TRANSFER_STATUS } from "../../components/TransferDetail";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch } from "../../types";
import { downloadFile } from "../../utils/download";
import { formatGHS } from "../../utils/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type R = Record<string, any>;
const money = (v: string | null | undefined) => (v == null ? "n/a" : formatGHS(v));

export function DailyReportPage() {
  const toast = useToast();
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const [branchId, setBranchId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [confirm, setConfirm] = useState<"close" | "reopen" | null>(null);
  useEffect(() => { if (!branchId && branches.data?.branches[0]) setBranchId(String(branches.data.branches[0].id)); }, [branches.data, branchId]);
  const { data: r, error, loading, reload } = useApi<R>("/reports/daily", { branchId, date }, !!branchId);

  const act = async (what: "close" | "reopen") => {
    try { await api.post(`/reports/daily/${what}`, { branchId: Number(branchId), date }); toast(what === "close" ? "Day closed and saved" : "Day reopened"); reload(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setConfirm(null);
  };
  const exp = (format: "xlsx" | "pdf") => downloadFile("/reports/daily/export", { branchId, date, format }, `daily-${date}.${format}`).catch(e => toast(errorMessage(e), "error"));
  const th = r?.stock.totals;

  return (
    <div>
      <PageHeader title="Daily closing" action={<span className="flex gap-2"><button className={btnGhost} onClick={() => exp("xlsx")}>Excel</button><button className={btnGhost} onClick={() => exp("pdf")}>PDF</button></span>} />
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm">Branch<select className={`${inputCls} max-w-[12rem]`} value={branchId} onChange={e => setBranchId(e.target.value)}>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="text-sm">Date<input type="date" className={`${inputCls} max-w-[11rem]`} value={date} onChange={e => setDate(e.target.value)} /></label>
        {r && (r.closing?.status === "CLOSED"
          ? <button className={btnGhost} onClick={() => setConfirm("reopen")}>Reopen day</button>
          : <button className={btnPrimary} onClick={() => setConfirm("close")}>Close this day</button>)}
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !r && <p className="mt-4 text-sm" role="status">Loading…</p>}
      {r && (<>
        <p className="mt-3 text-sm">{r.branch.name} · {r.date} · <strong>{r.closing?.status === "CLOSED" ? `Closed ${new Date(r.closing.closedAt).toLocaleString("en-GH")}` : "Open"}</strong>
          {r.stock.matchesCurrentStock === false && <span className="ml-2 text-danger">Closing stock does not match the live stock. Investigate.</span>}</p>

        <h2 className="mt-6 text-lg font-semibold">Stock</h2>
        <p className="text-xs text-ink-soft">Closing = Opening + Received + Other additions + Sellable returns − Sold − Transferred out − Other deductions</p>
        <TableWrap><thead><tr><Th>Product</Th><Th>Opening</Th><Th>Purchase received</Th><Th>From branches</Th><Th>Other +</Th><Th>Returns</Th><Th>Sold</Th><Th>Sent out</Th><Th>Other −</Th><Th>Closing</Th></tr></thead>
          <tbody>
            {r.stock.rows.length === 0 && <tr><Td className="text-ink-soft">No stock activity.</Td>{Array.from({ length: 9 }).map((_, i) => <Td key={i} />)}</tr>}
            {r.stock.rows.map((x: R) => <tr key={x.productId}><Td>{x.name}</Td><Td>{x.opening}</Td><Td>{x.purchaseReceived}</Td><Td>{x.fromOtherBranches}</Td><Td>{x.otherAdditions}</Td><Td>{x.sellableReturns}</Td><Td>{x.sold}</Td><Td>{x.transferredOut}</Td><Td>{x.otherDeductions}</Td><Td className="font-bold">{x.closing}</Td></tr>)}
            {r.stock.rows.length > 0 && <tr className="bg-paper font-semibold"><Td>Total</Td><Td>{th.opening}</Td><Td>{th.purchaseReceived}</Td><Td>{th.fromOtherBranches}</Td><Td>{th.otherAdditions}</Td><Td>{th.sellableReturns}</Td><Td>{th.sold}</Td><Td>{th.transferredOut}</Td><Td>{th.otherDeductions}</Td><Td>{th.closing}</Td></tr>}
          </tbody></TableWrap>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <section><h2 className="text-lg font-semibold">Sales</h2>
            <dl className="mt-2 space-y-1 border border-rule bg-white p-3 text-sm">
              {[["Transactions", r.sales.transactions], ["Total sales", money(r.sales.totalSales)], ["Cash", money(r.sales.cash)], ["Mobile Money", money(r.sales.mobileMoney)], ["Card", money(r.sales.card)], ["Other methods", money(r.sales.other)],
                ["Discounts", money(r.sales.discounts)], ["Taxes", money(r.sales.taxes)], [`Refunds (${r.sales.refundCount})`, money(r.sales.refunds)]].map(([l, v]) => <div key={String(l)} className="flex justify-between"><dt>{l}</dt><dd>{v}</dd></div>)}</dl></section>
          <section><h2 className="text-lg font-semibold">Financial (estimated)</h2>
            <dl className="mt-2 space-y-1 border border-rule bg-white p-3 text-sm">
              {[["Revenue (excl. tax, net of refunds)", money(r.financial.revenue)], ["Cost of goods sold", money(r.financial.cogs)], ["Gross profit", money(r.financial.grossProfit)], ["Expenses", money(r.financial.expenses)], ["Estimated net profit", money(r.financial.estimatedNetProfit)]]
                .map(([l, v]) => <div key={String(l)} className="flex justify-between"><dt>{l}</dt><dd className="font-medium">{v}</dd></div>)}</dl></section>
        </div>

        <h2 className="mt-6 text-lg font-semibold">Transfers (kept separate from sales)</h2>
        <p className="text-sm text-ink-soft">Requested today {r.transfers.requested} · approved {r.transfers.approved} · dispatched {r.transfers.dispatched} · received {r.transfers.received} · outstanding {r.transfers.outstanding} · units in transit {r.transfers.stockInTransitUnits} · discrepancies {r.transfers.discrepancies}</p>
        <TableWrap><thead><tr><Th>Reference</Th><Th>From</Th><Th>To</Th><Th>Products</Th><Th>Status</Th></tr></thead>
          <tbody>{r.transfers.rows.length === 0 && <tr><Td className="text-ink-soft">No transfers.</Td><Td /><Td /><Td /><Td /></tr>}
            {r.transfers.rows.map((t: R) => <tr key={t.reference}><Td>{t.reference}</Td><Td>{t.from}</Td><Td>{t.to}</Td><Td>{t.items.map((i: R) => `${i.product} ×${i.requested} (waiting ${i.outstanding})`).join(", ")}</Td><Td>{TRANSFER_STATUS[t.status]}</Td></tr>)}</tbody></TableWrap>
      </>)}
      {confirm && <ConfirmDialog title={confirm === "close" ? "Close this day?" : "Reopen this day?"} confirmLabel={confirm === "close" ? "Close day" : "Reopen"} message={confirm === "close" ? "A snapshot of these figures is saved. You can reopen the day later if something needs fixing." : "The saved snapshot is kept but the day is marked open again."} onConfirm={() => act(confirm)} onCancel={() => setConfirm(null)} />}
    </div>
  );
}
