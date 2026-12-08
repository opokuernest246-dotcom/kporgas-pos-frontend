import { useState } from "react";
import { Modal } from "./Modal";
import { ReceiptModal } from "./ReceiptModal";
import { ReturnRequestModal } from "./ReturnRequestModal";
import { Pager, TableWrap, Td, Th, btnGhost, inputCls } from "./ui";
import { useApi } from "../hooks/useApi";
import { useDebounce } from "../hooks/useDebounce";
import type { Branch, Paged, Sale, UserRow } from "../types";
import { formatGHS } from "../utils/format";

export const METHOD_LABEL: Record<string, string> = { CASH: "Cash", MOBILE_MONEY: "Mobile Money", CARD: "Card", OTHER: "Other" };

const STATUS_LABEL: Record<string, string> = { COMPLETED: "Paid", PENDING_PAYMENT: "Waiting for payment", CANCELLED: "Cancelled" };

export function SaleDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, error } = useApi<{ sale: Sale }>(`/sales/${id}`);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showReturn, setShowReturn] = useState(false);
  const s = data?.sale;
  if (showReceipt) return <ReceiptModal saleId={id} onClose={() => setShowReceipt(false)} />;
  if (showReturn && s) return <ReturnRequestModal sale={s} onClose={() => setShowReturn(false)} onDone={() => { setShowReturn(false); onClose(); }} />;
  return (
    <Modal title={s ? `Sale ${s.saleNumber}` : "Sale"} onClose={onClose}>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!s && !error && <p role="status" className="text-sm">Loading…</p>}
      {s && (<>
        <p className="text-sm text-ink-soft">{new Date(s.createdAt).toLocaleString("en-GH")} · {s.branch.name} · {s.seller.name}{s.customerPhone ? ` · ${s.customerPhone}` : ""}</p>
        <p className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-medium ${s.status === "COMPLETED" ? "bg-leaf/10 text-leaf-dark" : s.status === "CANCELLED" ? "bg-danger/10 text-danger" : "bg-marigold/20"}`}>{STATUS_LABEL[s.status] ?? s.status}</p>
        <table className="mt-3 w-full text-sm">
          <thead><tr className="text-left"><th className="py-1">Item</th><th>Qty</th><th className="text-right">Price</th><th className="text-right">Total</th></tr></thead>
          <tbody>{s.items.map(i => (
            <tr key={i.id} className="border-t border-rule"><td className="py-1">{i.productName}</td><td>{i.quantity}</td>
              <td className="text-right">{formatGHS(i.unitPrice)}</td><td className="text-right">{formatGHS(i.lineTotal)}</td></tr>
          ))}</tbody>
        </table>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatGHS(s.subtotal)}</dd></div>
          {Number(s.discountAmount) > 0 && <div className="flex justify-between"><dt>Discount{s.discountName ? ` (${s.discountName})` : ""}</dt><dd>-{formatGHS(s.discountAmount)}</dd></div>}
          {s.taxName && <div className="flex justify-between"><dt>{s.taxName} {s.taxRatePercent}%{s.taxMode === "INCLUSIVE" ? " (included)" : ""}</dt><dd>{formatGHS(s.taxAmount)}</dd></div>}
          <div className="flex justify-between border-t border-rule pt-1 text-base font-bold"><dt>Total</dt><dd>{formatGHS(s.total)}</dd></div>
          {s.payments.map(p => (
            <div key={p.id}><div className="flex justify-between text-ink-soft"><dt>{p.methodLabel ?? METHOD_LABEL[p.method]} ({p.status.toLowerCase()})</dt>
              <dd>{p.amountTendered ? `${formatGHS(p.amountTendered)} received, ${formatGHS(p.changeGiven ?? "0")} change` : formatGHS(p.amount)}</dd></div>
              {p.failureReason && <p className="text-xs text-danger">{p.failureReason}</p>}</div>
          ))}
        </dl>
        <div className="mt-5 flex justify-end gap-2">
          {s.status === "COMPLETED" && <button className={btnGhost} onClick={() => setShowReceipt(true)}>Receipt</button>}
          {s.status === "COMPLETED" && <button className={btnGhost} onClick={() => setShowReturn(true)}>Return items</button>}
          <button className={btnGhost} onClick={onClose}>Close</button>
        </div>
      </>)}
    </Modal>
  );
}

/** Seller: own sales only (server-enforced). Manager: all, with branch/seller/date filters. */
export function SalesList({ manager, pageSize = 20 }: { manager: boolean; pageSize?: number }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [branchId, setBranchId] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const q = useDebounce(search);
  const branches = useApi<{ branches: Branch[] }>("/branches", undefined, manager);
  const sellers = useApi<{ users: UserRow[] }>("/users", { role: "SELLER", pageSize: 100 }, manager);
  const { data, error, loading } = useApi<{ sales: Sale[] } & Paged>("/sales", {
    page, pageSize, search: q || undefined, branchId: branchId || undefined, sellerId: sellerId || undefined, from: from || undefined, to: to || undefined,
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <div>
      <div className="mt-4 flex flex-wrap gap-3">
        <input aria-label="Search by sale number" placeholder="Sale number" className={`${inputCls} !mt-0 max-w-[11rem]`} value={search} onChange={e => reset(setSearch)(e.target.value)} />
        {manager && <>
          <select aria-label="Branch" className={`${inputCls} !mt-0 max-w-[11rem]`} value={branchId} onChange={e => reset(setBranchId)(e.target.value)}>
            <option value="">All branches</option>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <select aria-label="Seller" className={`${inputCls} !mt-0 max-w-[11rem]`} value={sellerId} onChange={e => reset(setSellerId)(e.target.value)}>
            <option value="">All sellers</option>{sellers.data?.users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        </>}
        <label className="text-sm">From <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={from} onChange={e => reset(setFrom)(e.target.value)} /></label>
        <label className="text-sm">To <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={to} onChange={e => reset(setTo)(e.target.value)} /></label>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>Sale</Th><Th>When</Th>{manager && <Th>Branch</Th>}{manager && <Th>Seller</Th>}<Th>Items</Th><Th>Payment</Th><Th>Total</Th><Th /></tr></thead>
          <tbody>
            {data.sales.length === 0 && <tr><Td className="text-ink-soft">No sales found.</Td><Td /><Td />{manager && <><Td /><Td /></>}<Td /><Td /><Td /></tr>}
            {data.sales.map(s => (
              <tr key={s.id}>
                <Td className="whitespace-nowrap font-medium">{s.saleNumber}</Td>
                <Td className="whitespace-nowrap">{new Date(s.createdAt).toLocaleString("en-GH")}</Td>
                {manager && <Td>{s.branch.name}</Td>}{manager && <Td>{s.seller.name}</Td>}
                <Td>{s.items.reduce((n, i) => n + i.quantity, 0)}</Td><Td>{s.payments[0] ? METHOD_LABEL[s.payments[0].method] : "—"}</Td>
                <Td className="font-semibold">{formatGHS(s.total)}{s.status !== "COMPLETED" && <span className="ml-2 text-xs font-normal text-danger">{STATUS_LABEL[s.status]}</span>}</Td>
                <Td className="text-right"><button className={btnGhost} onClick={() => setOpenId(s.id)}>View</button></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
      {openId !== null && <SaleDetail id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
