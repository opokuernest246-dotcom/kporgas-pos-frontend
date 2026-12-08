import { useState } from "react";
import { inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import type { Paged, Product } from "../../types";
import { formatGHS } from "../../utils/format";

export function ProductSearchPage() {
  const [search, setSearch] = useState("");
  const q = useDebounce(search, 250);
  const { data, error, loading } = useApi<{ products: Product[] } & Paged>("/products", { search: q || undefined, pageSize: 20 });
  return (
    <div>
      <h1 className="text-2xl font-semibold">Find a product</h1>
      <input autoFocus aria-label="Search products by name" placeholder="Type a product name" className={inputCls} value={search} onChange={e => setSearch(e.target.value)} />
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      <ul className="mt-4 divide-y divide-rule border border-rule bg-white" aria-busy={loading}>
        {data?.products.map(p => (
          <li key={p.id} className="flex items-center justify-between px-4 py-3">
            <div><div className="font-medium">{p.name}</div><div className="text-sm text-ink-soft">{p.category.name}</div></div>
            <div className="font-semibold">{formatGHS(p.sellingPrice)}</div>
          </li>
        ))}
        {data && data.products.length === 0 && <li className="px-4 py-3 text-sm text-ink-soft">No products match “{q}”.</li>}
      </ul>
      <p className="mt-3 text-sm text-ink-soft">Stock available at your branch will show here once inventory is built.</p>
    </div>
  );
}
