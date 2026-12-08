import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader, Pager, TableWrap, Td, Th, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { Branch, Movement, Paged } from "../../types";

export const MOVEMENT_LABELS: Record<string, string> = {
  INITIAL_STOCK: "Initial stock", PURCHASE_RECEIVED: "Purchase received", SALE: "Sale", RETURN: "Return", ADJUSTMENT: "Adjustment",
  TRANSFER_DISPATCHED: "Transfer sent", TRANSFER_RECEIVED: "Transfer received", OTHER: "Other addition",
};

export function StockHistoryPage() {
  const [params] = useSearchParams();
  const productId = params.get("productId") ?? "";
  const [branchId, setBranchId] = useState(params.get("branchId") ?? "");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const { data, error, loading } = useApi<{ movements: Movement[] } & Paged>("/inventory/movements", {
    branchId: branchId || undefined, productId: productId || undefined, type: type || undefined, from: from || undefined, to: to || undefined, page, pageSize: 25,
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <div>
      <PageHeader title="Stock history" />
      {productId && data?.movements[0] && <p className="mt-1 text-sm text-ink-soft">Showing {data.movements[0].productName}. <a className="underline" href="/manager/stock-history">Show all products</a></p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <select aria-label="Branch" className={`${inputCls} !mt-0 max-w-[12rem]`} value={branchId} onChange={e => reset(setBranchId)(e.target.value)}>
          <option value="">All branches</option>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select aria-label="Type" className={`${inputCls} !mt-0 max-w-[12rem]`} value={type} onChange={e => reset(setType)(e.target.value)}>
          <option value="">All types</option>{Object.entries(MOVEMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="text-sm">From <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={from} onChange={e => reset(setFrom)(e.target.value)} /></label>
        <label className="text-sm">To <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={to} onChange={e => reset(setTo)(e.target.value)} /></label>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>When</Th><Th>Branch</Th><Th>Product</Th><Th>Type</Th><Th>Change</Th><Th>Balance</Th><Th>Reason</Th><Th>By</Th></tr></thead>
          <tbody>
            {data.movements.length === 0 && <tr><Td className="text-ink-soft">No stock movements match these filters.</Td><Td /><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.movements.map(m => (
              <tr key={m.id}>
                <Td className="whitespace-nowrap">{new Date(m.createdAt).toLocaleString("en-GH")}</Td><Td>{m.branchName}</Td><Td>{m.productName}</Td>
                <Td>{MOVEMENT_LABELS[m.type] ?? m.type}</Td>
                <Td className={`font-semibold ${m.quantityChange < 0 ? "text-danger" : "text-leaf-dark"}`}>{m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}</Td>
                <Td>{m.balanceAfter}</Td><Td>{m.reason ?? "—"}</Td><Td>{m.createdBy ?? "—"}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
    </div>
  );
}
