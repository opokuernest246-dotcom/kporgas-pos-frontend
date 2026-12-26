import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageHeader, Pager, TableWrap, Td, Th, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { Branch, Paged, StockDistribution } from "../../types";

export function StockHistoryPage() {
  const [params] = useSearchParams();
  const productId = params.get("productId") ?? "";
  const [branchId, setBranchId] = useState(params.get("branchId") ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const { data, error, loading } = useApi<{ distributions: StockDistribution[] } & Paged>("/inventory/distributions", {
    branchId: branchId || undefined, productId: productId || undefined, from: from || undefined, to: to || undefined, page, pageSize: 25,
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <div>
      <PageHeader title="Stock distribution history" />
      {productId && data?.distributions[0] && <p className="mt-1 text-sm text-ink-soft">Showing {data.distributions[0].productName}. <a className="underline" href="/manager/stock-history">Show all products</a></p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <select aria-label="Receiving branch" className={`${inputCls} !mt-0 max-w-[12rem]`} value={branchId} onChange={e => reset(setBranchId)(e.target.value)}>
          <option value="">All destination branches</option>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <label className="text-sm">From <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={from} onChange={e => reset(setFrom)(e.target.value)} /></label>
        <label className="text-sm">To <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={to} onChange={e => reset(setTo)(e.target.value)} /></label>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>When</Th><Th>From</Th><Th>Destination</Th><Th>Product</Th><Th>Distributed</Th><Th>Received</Th><Th>Status</Th></tr></thead>
          <tbody>
            {data.distributions.length === 0 && <tr><Td className="text-ink-soft">No stock distributions match these filters.</Td><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.distributions.map(distribution => (
              <tr key={distribution.id}>
                <Td className="whitespace-nowrap">{distribution.dispatchedAt ? new Date(distribution.dispatchedAt).toLocaleString("en-GH") : "—"}</Td>
                <Td>{distribution.fromBranchName}</Td><Td>{distribution.toBranchName}</Td><Td>{distribution.productName}</Td>
                <Td className="font-semibold">{distribution.quantity}</Td><Td>{distribution.receivedQty}</Td>
                <Td>{distribution.status.replace(/_/g, " ")}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
    </div>
  );
}
