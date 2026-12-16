import { useEffect, useRef, useState } from "react";
import { useToast } from "../../components/Toast";
import { PageHeader, Pager, TableWrap, Td, Th, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { api, errorMessage } from "../../services/api";
import type { Branch, Category, Paged } from "../../types";
import { formatGHS } from "../../utils/format";

type AuditRow = {
  branchId: number; branchName: string; productId: number; productName: string; categoryName: string;
  isActive: boolean;
  opening: number; purchaseReceived: number; fromOtherBranches: number; otherAdditions: number; sellableReturns: number;
  sold: number; transferredOut: number; otherDeductions: number; closing: number; leftNow: number;
  reservedQty: number; damagedQty: number; matchesLive: boolean | null; unitsInTransit: number;
  costPrice: string; sellingPrice: string; valueAtCost: string;
};
type StockAudit = Paged & {
  filters: { branchId: number | null; categoryId: number | null; search: string };
  rows: AuditRow[];
};

export function StockAuditPage() {
  const toast = useToast();
  const [filters, setFilters] = useState({ branchId: "", categoryId: "", search: "" });
  const [page, setPage] = useState(1);
  const [soldQuantities, setSoldQuantities] = useState<Record<number, string>>({});
  const [recordingSale, setRecordingSale] = useState(false);
  const pendingRequest = useRef<{ fingerprint: string; requestId: string } | null>(null);
  const search = useDebounce(filters.search);
  const params = {
    branchId: filters.branchId || undefined,
    categoryId: filters.categoryId || undefined, search: search || undefined, page, pageSize: 20,
  };
  const report = useApi<StockAudit>("/reports/stock-audit", params);
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const categories = useApi<{ categories: Category[] }>("/categories");
  useEffect(() => {
    if (filters.branchId || !branches.data) return;
    const firstActive = branches.data.branches.find(branch => branch.isActive);
    if (firstActive) setFilters(current => current.branchId ? current : { ...current, branchId: String(firstActive.id) });
  }, [branches.data, filters.branchId]);

  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters(current => ({ ...current, [key]: value }));
    setSoldQuantities({});
    setPage(1);
  };
  const data = report.data;
  const dataMatchesFilters = !!data
    && data.filters.branchId === (filters.branchId ? Number(filters.branchId) : null)
    && data.filters.categoryId === (filters.categoryId ? Number(filters.categoryId) : null)
    && data.filters.search === filters.search.trim()
    && data.page === page;
  const productRows = dataMatchesFilters ? data.rows.filter(row => row.isActive) : [];
  const selectedBranch = branches.data?.branches.find(branch => branch.id === Number(filters.branchId));
  const soldItems = productRows.flatMap(row => {
    const quantity = Number(soldQuantities[row.productId] ?? 0);
    return Number.isInteger(quantity) && quantity > 0
      ? [{ productId: row.productId, quantity }]
      : [];
  });
  const totalAmount = productRows.reduce((sum, row) => {
    const quantity = Number(soldQuantities[row.productId] ?? 0);
    return sum + (Number.isInteger(quantity) && quantity > 0 ? quantity * Number(row.sellingPrice) : 0);
  }, 0);
  const hasInvalidQuantity = productRows.some(row => {
    const raw = soldQuantities[row.productId] ?? "";
    if (!raw) return false;
    const quantity = Number(raw);
    return !Number.isInteger(quantity) || quantity < 0 || quantity > 1_000_000
      || quantity > Math.max(0, row.leftNow - row.reservedQty);
  });
  const recordManualSale = async () => {
    if (!selectedBranch || !data) return;
    if (hasInvalidQuantity) return toast("Enter whole quantities within available, unreserved stock.", "error");
    if (!soldItems.length) return toast("Enter a quantity sold for at least one product.", "error");
    const fingerprint = JSON.stringify({ branchId: selectedBranch.id, items: soldItems });
    if (!pendingRequest.current || pendingRequest.current.fingerprint !== fingerprint) {
      pendingRequest.current = { fingerprint, requestId: crypto.randomUUID() };
    }
    setRecordingSale(true);
    try {
      const response = await api.post<{ totalAmount: string; items: { quantity: number }[] }>("/inventory/manual-sales", {
        branchId: selectedBranch.id, requestId: pendingRequest.current.requestId, items: soldItems,
      });
      const units = response.data.items.reduce((sum, item) => sum + item.quantity, 0);
      toast(`Recorded ${units} items sold for ${selectedBranch.name}. Total at fixed price: ${formatGHS(response.data.totalAmount)}.`);
      pendingRequest.current = null;
      setSoldQuantities({});
      report.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setRecordingSale(false);
    }
  };

  return (
    <div>
      <PageHeader title="Stock audit" />
      <p className="mt-2 text-sm text-ink-soft">Enter items sold for one branch at a time. Prices are fixed, totals and quantity left are calculated, and stock is deducted when you record the entry.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-sm">Branch
          <select aria-label="Branch" className={inputCls} value={filters.branchId}
            onChange={event => setFilter("branchId", event.target.value)}>
            {!filters.branchId && <option value="">{branches.loading ? "Loading branches…" : "Choose a branch"}</option>}
            {branches.data?.branches.filter(branch => branch.isActive).map(branch => (
              <option key={branch.id} value={branch.id}>{branch.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">Category
          <select aria-label="Category" className={inputCls} value={filters.categoryId}
            onChange={event => setFilter("categoryId", event.target.value)}>
            <option value="">All categories</option>
            {categories.data?.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="text-sm">Product search
          <input aria-label="Product search" className={inputCls} value={filters.search}
            onChange={event => setFilter("search", event.target.value)} placeholder="Product name" />
        </label>
      </div>

      {branches.error && <p role="alert" className="mt-4 text-danger">{branches.error}</p>}
      {categories.error && <p role="alert" className="mt-4 text-danger">{categories.error}</p>}
      {report.error && <p role="alert" className="mt-4 text-danger">{report.error}</p>}
      {!branches.loading && branches.data?.branches.every(branch => !branch.isActive) && (
        <p className="mt-4 rounded-lg border border-rule bg-white p-4 text-sm text-ink-soft">There are no active branches to audit.</p>
      )}
      {!selectedBranch && branches.data?.branches.some(branch => branch.isActive) && (
        <p className="mt-4 rounded-lg border border-rule bg-white p-4 text-sm text-ink-soft">Choose a branch to load its stock.</p>
      )}

      {selectedBranch && (
        <section className="mt-5 overflow-hidden rounded-lg border border-rule bg-white">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule bg-paper px-4 py-3">
            <div>
              <h2 className="font-semibold">Items sold · {selectedBranch.name}</h2>
              <p className="mt-1 text-xs text-ink-soft">Only this branch’s stock will be changed. This records inventory movement, not a formal sale or payment.</p>
            </div>
            <div className="text-right">
              <div className="text-xs text-ink-soft">Total amount</div>
              <div className="text-lg font-bold">{formatGHS(totalAmount)}</div>
            </div>
          </div>

          {report.loading || !dataMatchesFilters ? (
            <p className="px-4 py-4 text-sm" role="status">Loading branch stock…</p>
          ) : data ? (
            <>
              <TableWrap>
                <thead>
                  <tr><Th>Product</Th><Th>Quantity sold</Th><Th>Price</Th><Th>Total amount</Th><Th>Quantity left</Th></tr>
                </thead>
                <tbody>
                  {productRows.map(row => {
                    const rawQuantity = soldQuantities[row.productId] ?? "";
                    const quantity = Number(rawQuantity || 0);
                    const available = Math.max(0, row.leftNow - row.reservedQty);
                    const quantityLeft = Number.isInteger(quantity) ? row.leftNow - quantity : null;
                    const exceedsAvailable = quantity > available;
                    return (
                      <tr key={row.productId}>
                        <Td>{row.productName}<div className="text-xs text-ink-soft">{row.categoryName}</div></Td>
                        <Td>
                          <input aria-label={`Quantity sold for ${row.productName}`} type="number" min="0" max={available} step="1"
                            className={`${inputCls} !mt-0 max-w-36 ${exceedsAvailable ? "border-danger" : ""}`}
                            value={rawQuantity}
                            onChange={event => setSoldQuantities(current => ({ ...current, [row.productId]: event.target.value }))} />
                          {exceedsAvailable && <div role="alert" className="mt-1 text-xs text-danger">Only {available} unreserved item(s) are available.</div>}
                        </Td>
                        <Td>{formatGHS(row.sellingPrice)}</Td>
                        <Td className="font-semibold">{Number.isInteger(quantity) && quantity > 0 ? formatGHS(quantity * Number(row.sellingPrice)) : "—"}</Td>
                        <Td className={`font-semibold ${quantityLeft !== null && quantityLeft < row.reservedQty ? "text-danger" : ""}`}>
                          {quantityLeft ?? "—"}
                        </Td>
                      </tr>
                    );
                  })}
                  {productRows.length === 0 && (
                    <tr><Td className="text-ink-soft">No active products match these filters.</Td><Td /><Td /><Td /><Td /></tr>
                  )}
                </tbody>
              </TableWrap>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule px-4 py-3">
                <p className="text-xs text-ink-soft">The quantity is deducted only after you record the entry.</p>
                <button className="rounded bg-marigold px-4 py-2 text-sm font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={recordingSale || !soldItems.length || hasInvalidQuantity}
                  onClick={recordManualSale}>{recordingSale ? "Recording…" : "Record items sold"}</button>
              </div>
              <div className="px-4 pb-4">
                <Pager meta={data} onPage={nextPage => { setSoldQuantities({}); setPage(nextPage); }} />
              </div>
            </>
          ) : null}
        </section>
      )}
    </div>
  );
}
