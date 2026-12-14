import { useState } from "react";
import { useToast } from "../../components/Toast";
import { PageHeader, Pager, TableWrap, Td, Th, btnGhost, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { errorMessage } from "../../services/api";
import type { Branch, Category, Paged } from "../../types";
import { downloadFile } from "../../utils/download";
import { formatGHS } from "../../utils/format";

type AuditRow = {
  branchId: number; branchName: string; productId: number; productName: string; categoryName: string;
  opening: number; supplierReceived: number; fromOtherBranches: number; otherAdditions: number; sellableReturns: number;
  sold: number; transferredOut: number; otherDeductions: number; closing: number; leftNow: number;
  reservedQty: number; damagedQty: number; matchesLive: boolean | null; unitsInTransit: number;
  costPrice: string; valueAtCost: string;
};
type ProductTotal = { productId: number; productName: string; categoryName: string; received: number; sold: number; transferredOut: number; leftNow: number; unitsInTransit: number; valueAtCost: string };
type StockAudit = Paged & {
  rows: AuditRow[];
  branches: { id: number; name: string }[];
  productTotals: ProductTotal[];
  grandTotals: { received: number; sold: number; transferredOut: number; leftNow: number; valueAtCost: string; mismatchCount: number };
};
type View = "product" | "branch";

const monthStart = () => `${new Date().toISOString().slice(0, 8)}01`;
const today = () => new Date().toISOString().slice(0, 10);

export function StockAuditPage() {
  const toast = useToast();
  const [filters, setFilters] = useState({ from: monthStart(), to: today(), branchId: "", categoryId: "", search: "" });
  const [page, setPage] = useState(1);
  const [view, setView] = useState<View>("product");
  const search = useDebounce(filters.search);
  const params = {
    from: filters.from, to: filters.to, branchId: filters.branchId || undefined,
    categoryId: filters.categoryId || undefined, search: search || undefined, page, pageSize: 20,
  };
  const report = useApi<StockAudit>("/reports/stock-audit", params);
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const categories = useApi<{ categories: Category[] }>("/categories");
  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters(current => ({ ...current, [key]: value }));
    setPage(1);
  };
  const exportReport = (format: "xlsx" | "pdf") =>
    downloadFile("/reports/stock-audit/export", { ...params, format }, `stock-audit.${format}`)
      .catch(error => toast(errorMessage(error), "error"));
  const data = report.data;

  return (
    <div>
      <PageHeader title="Stock audit" action={<span className="flex gap-2">
        <button className={btnGhost} onClick={() => exportReport("xlsx")}>Excel</button>
        <button className={btnGhost} onClick={() => exportReport("pdf")}>PDF</button>
      </span>} />

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        <label className="text-sm">From<input type="date" className={inputCls} value={filters.from} onChange={e => setFilter("from", e.target.value)} /></label>
        <label className="text-sm">To<input type="date" className={inputCls} value={filters.to} onChange={e => setFilter("to", e.target.value)} /></label>
        <label className="text-sm">Branch<select className={inputCls} value={filters.branchId} onChange={e => setFilter("branchId", e.target.value)}>
          <option value="">All branches</option>{branches.data?.branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select></label>
        <label className="text-sm">Category<select className={inputCls} value={filters.categoryId} onChange={e => setFilter("categoryId", e.target.value)}>
          <option value="">All categories</option>{categories.data?.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select></label>
        <label className="text-sm">Product search<input className={inputCls} value={filters.search} onChange={e => setFilter("search", e.target.value)} placeholder="Product name" /></label>
      </div>

      <div className="mt-4 flex justify-end gap-2" role="group" aria-label="Stock audit view">
        <button className={view === "product" ? "rounded bg-marigold px-3 py-1.5 text-sm font-medium text-ink" : btnGhost} onClick={() => setView("product")}>By product</button>
        <button className={view === "branch" ? "rounded bg-marigold px-3 py-1.5 text-sm font-medium text-ink" : btnGhost} onClick={() => setView("branch")}>By branch</button>
      </div>

      {report.error && <p role="alert" className="mt-4 text-danger">{report.error}</p>}
      {report.loading && !data && <p className="mt-4 text-sm" role="status">Loading…</p>}
      {data && <>
        <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Products on this page</dt><dd className="text-xl font-bold">{data.productTotals.length}</dd></div>
          <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Units sold on this page</dt><dd className="text-xl font-bold">{data.grandTotals.sold}</dd></div>
          <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Units sent out on this page</dt><dd className="text-xl font-bold">{data.grandTotals.transferredOut}</dd></div>
          <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Units left now on this page</dt><dd className="text-xl font-bold">{data.grandTotals.leftNow}</dd></div>
          <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Mismatches on this page</dt><dd className={`text-xl font-bold ${data.grandTotals.mismatchCount ? "text-danger" : ""}`}>{data.grandTotals.mismatchCount}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-ink-soft">Left now is current sellable stock. In-transit units are attributed to the receiving branch. Totals shown are for this page.</p>

        {view === "product" ? (
          <TableWrap>
            <thead>
              <tr>
                <Th>Product</Th>
                {data.branches.map(branch => <th key={branch.id} colSpan={4} className="border-l border-rule bg-paper px-4 py-2 text-center font-semibold">{branch.name}</th>)}
                <th colSpan={4} className="border-l border-rule bg-ink px-4 py-2 text-center font-semibold text-white">Company</th>
              </tr>
              <tr className="text-xs">
                <Th>Category / status</Th>
                {data.branches.map(branch => [
                  <Th key={`${branch.id}-received`}>Received</Th>,
                  <Th key={`${branch.id}-sold`}>Sold</Th>,
                  <Th key={`${branch.id}-sent`}>Sent</Th>,
                  <Th key={`${branch.id}-left`}>Left</Th>,
                ])}
                <Th>Received</Th><Th>Sold</Th><Th>Sent</Th><Th>Left</Th>
              </tr>
            </thead>
            <tbody>
              {data.productTotals.map(product => {
                const productRows = data.rows.filter(row => row.productId === product.productId);
                const mismatch = productRows.some(row => row.matchesLive === false);
                return <tr key={product.productId} className={mismatch ? "bg-danger/10 text-danger" : ""}>
                  <Td>{product.productName}<div className="text-xs text-ink-soft">{product.categoryName}</div>
                    {mismatch && <div className="mt-1 text-xs font-medium">Does not match live stock, investigate</div>}</Td>
                  {data.branches.map(branch => {
                    const row = productRows.find(item => item.branchId === branch.id);
                    const received = row ? row.supplierReceived + row.fromOtherBranches + row.sellableReturns : 0;
                    return [
                      <Td key={`${branch.id}-received`}>{received}</Td>,
                      <Td key={`${branch.id}-sold`}>{row?.sold ?? 0}</Td>,
                      <Td key={`${branch.id}-sent`}>{row?.transferredOut ?? 0}</Td>,
                      <Td key={`${branch.id}-left`} className="font-semibold">{row?.leftNow ?? 0}</Td>,
                    ];
                  })}
                  <Td>{product.received}</Td><Td>{product.sold}</Td><Td>{product.transferredOut}</Td><Td className="font-semibold">{product.leftNow}</Td>
                </tr>;
              })}
              {data.productTotals.length === 0 && <tr><Td className="text-ink-soft">No products match these filters.</Td>
                {data.branches.map(branch => [
                  <Td key={`${branch.id}-received`} />,
                  <Td key={`${branch.id}-sold`} />,
                  <Td key={`${branch.id}-sent`} />,
                  <Td key={`${branch.id}-left`} />,
                ])}<Td /><Td /><Td /><Td /></tr>}
            </tbody>
          </TableWrap>
        ) : data.branches.map(branch => {
          const rows = data.rows.filter(row => row.branchId === branch.id);
          return <section key={branch.id} className="mt-6">
            <h2 className="text-lg font-semibold">{branch.name}</h2>
            <TableWrap>
              <thead><tr><Th>Product</Th><Th>Opening</Th><Th>Received</Th><Th>Sold</Th><Th>Sent out</Th><Th>Other</Th><Th>Left now</Th><Th>In transit</Th><Th>Value at cost</Th></tr></thead>
              <tbody>
                {rows.map(row => <tr key={row.productId} className={row.matchesLive === false ? "bg-danger/10 text-danger" : ""}>
                  <Td>{row.productName}<div className="text-xs text-ink-soft">{row.categoryName}</div>
                    {row.matchesLive === false && <div className="mt-1 text-xs font-medium">Does not match live stock, investigate</div>}</Td>
                  <Td>{row.opening}</Td><Td>{row.supplierReceived + row.fromOtherBranches + row.sellableReturns}</Td><Td>{row.sold}</Td>
                  <Td>{row.transferredOut}</Td><Td>{`+${row.otherAdditions} / -${row.otherDeductions}`}</Td><Td className="font-semibold">{row.leftNow}</Td>
                  <Td>{row.unitsInTransit}</Td><Td>{formatGHS(row.valueAtCost)}</Td>
                </tr>)}
                {rows.length === 0 && <tr><Td className="text-ink-soft">No products match these filters.</Td><Td /><Td /><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
              </tbody>
            </TableWrap>
          </section>;
        })}
        <Pager meta={data} onPage={setPage} />
      </>}
    </div>
  );
}
