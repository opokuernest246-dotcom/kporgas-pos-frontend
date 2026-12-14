import { useState } from "react";
import { StockBadge, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import type { Paged, StockItem } from "../../types";
import { formatGHS } from "../../utils/format";

export function MyStockPage() {
  const [search, setSearch] = useState("");
  const q = useDebounce(search, 250);
  const { data, error, loading } = useApi<{ items: StockItem[] } & Paged>("/inventory", { search: q || undefined, pageSize: 50 });
  return (
    <div>
      <h1 className="text-2xl font-semibold">Stock at my branch</h1>
      <input autoFocus aria-label="Search stock by product name" placeholder="Type a product name" className={inputCls} value={search} onChange={e => setSearch(e.target.value)} />
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      <ul className="mt-4 divide-y divide-rule border border-rule bg-white" aria-busy={loading}>
        {data?.items.map(i => (
          <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div><div className="font-medium">{i.productName}</div><div className="text-sm text-ink-soft">{formatGHS(i.sellingPrice)}</div></div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div><div className="text-xs text-ink-soft">Received</div><div className="text-lg font-semibold">{i.receivedQty ?? 0}</div></div>
              <div><div className="text-xs text-ink-soft">Sold</div><div className="text-lg font-semibold">{i.soldQty ?? 0}</div></div>
              <div><div className="text-xs text-ink-soft">Left</div><div className="text-lg font-semibold">{i.available}</div></div>
            </div>
            <div className="text-right"><StockBadge state={i.state} /></div>
          </li>
        ))}
        {data && data.items.length === 0 && <li className="px-4 py-3 text-sm text-ink-soft">No stock found{q ? ` for “${q}”` : ""}. Ask the Manager if your branch has not been given stock yet.</li>}
      </ul>
    </div>
  );
}
