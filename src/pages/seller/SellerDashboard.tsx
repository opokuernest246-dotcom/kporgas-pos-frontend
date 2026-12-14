import { Link } from "react-router-dom";
import { METHOD_LABEL } from "../../components/SalesList";
import { btnPrimary } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import type { Branch, Paged, Sale, SalesSummary, StockItem } from "../../types";
import { formatGHS } from "../../utils/format";

export function SellerDashboard() {
  const { user } = useAuth();
  const branch = useApi<{ branch: Branch }>(`/branches/${user?.branchId}`, undefined, !!user?.branchId);
  const summary = useApi<SalesSummary>("/sales/summary");
  const recent = useApi<{ sales: Sale[] } & Paged>("/sales", { pageSize: 5 });
  const stock = useApi<{ items: StockItem[] } & Paged>("/inventory", { pageSize: 100 });
  const s = summary.data;
  const stockTotals = stock.data?.items.reduce((totals, item) => ({
    received: totals.received + (item.receivedQty ?? 0),
    sold: totals.sold + (item.soldQty ?? 0),
    left: totals.left + item.available,
  }), { received: 0, sold: 0, left: 0 });

  return (
    <div>
      <h1 className="text-2xl font-semibold">Hello, {user?.name}</h1>
      <p className="mt-1 text-ink-soft">{branch.data ? `You are selling at ${branch.data.branch.name}.` : "Loading your branch…"}</p>
      <Link to="/seller/pos" className={`${btnPrimary} mt-5 inline-block px-6 py-4 text-lg`}>Start a sale</Link>

      <h2 className="mt-8 text-lg font-semibold">Today</h2>
      {summary.error && <p role="alert" className="text-danger">{summary.error}</p>}
      <dl className="mt-2 grid grid-cols-2 gap-3">
        <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Sales total</dt><dd className="text-2xl font-bold">{s ? formatGHS(s.total) : "…"}</dd></div>
        <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Transactions</dt><dd className="text-2xl font-bold">{s?.count ?? "…"}</dd></div>
      </dl>
      {s && s.byMethod.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">{s.byMethod.map(m => <li key={m.method} className="rounded border border-rule bg-white px-3 py-1">{METHOD_LABEL[m.method]}: {formatGHS(m.total)} ({m.count})</li>)}</ul>
      )}

      <h2 className="mt-8 text-lg font-semibold">Stock items</h2>
      <dl className="mt-2 grid grid-cols-3 gap-3">
        <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Received</dt><dd className="text-2xl font-bold">{stockTotals?.received ?? "…"}</dd></div>
        <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Sold</dt><dd className="text-2xl font-bold">{stockTotals?.sold ?? "…"}</dd></div>
        <div className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">Left</dt><dd className="text-2xl font-bold">{stockTotals?.left ?? "…"}</dd></div>
      </dl>

      <div className="mt-8 flex items-center justify-between"><h2 className="text-lg font-semibold">Recent transactions</h2><Link to="/seller/sales" className="text-sm underline">See all</Link></div>
      <ul className="mt-2 divide-y divide-rule border border-rule bg-white">
        {recent.data?.sales.map(x => (
          <li key={x.id} className="flex justify-between px-4 py-3 text-sm"><span>{x.saleNumber}<span className="block text-ink-soft">{new Date(x.createdAt).toLocaleTimeString("en-GH", { hour: "2-digit", minute: "2-digit" })}</span></span><span className="font-semibold">{formatGHS(x.total)}</span></li>
        ))}
        {recent.data?.sales.length === 0 && <li className="px-4 py-3 text-sm text-ink-soft">No sales yet. Tap “Start a sale”.</li>}
      </ul>
    </div>
  );
}
