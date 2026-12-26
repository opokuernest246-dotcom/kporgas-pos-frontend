import { useEffect, useState } from "react";
import { inputCls } from "../../components/ui";
import { api, errorMessage } from "../../services/api";
import { useDebounce } from "../../hooks/useDebounce";
import type { Paged, Product } from "../../types";
import { formatGHS } from "../../utils/format";

const CATALOGUE_CACHE_KEY = "kporgas-seller-product-catalogue";
const PAGE_SIZE = 100;

function readCachedCatalogue(): Product[] | null {
  try {
    const cached = localStorage.getItem(CATALOGUE_CACHE_KEY);
    if (!cached) return null;
    const products: unknown = JSON.parse(cached);
    return Array.isArray(products) ? products as Product[] : null;
  } catch {
    return null;
  }
}

export function ProductSearchPage() {
  const [search, setSearch] = useState("");
  const [offline, setOffline] = useState(!navigator.onLine);
  const [catalogue, setCatalogue] = useState<Product[] | null>(readCachedCatalogue);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const q = useDebounce(search, 250);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  useEffect(() => {
    if (offline) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(catalogue === null);
    setError(null);

    const loadCatalogue = async () => {
      try {
        const firstPage = await api.get<{ products: Product[] } & Paged>("/products", {
          params: { page: 1, pageSize: PAGE_SIZE },
        });
        const allProducts = [...firstPage.data.products];
        for (let page = 2; page <= firstPage.data.totalPages; page += 1) {
          const result = await api.get<{ products: Product[] } & Paged>("/products", {
            params: { page, pageSize: PAGE_SIZE },
          });
          allProducts.push(...result.data.products);
        }

        if (!active) return;
        setCatalogue(allProducts);
        try {
          localStorage.setItem(CATALOGUE_CACHE_KEY, JSON.stringify(allProducts));
        } catch {
          setError("All products loaded, but this device could not save the full catalogue for offline use.");
        }
      } catch (e) {
        if (active && catalogue === null) setError(errorMessage(e));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadCatalogue();
    return () => { active = false; };
  }, [offline]);

  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visibleProducts = (catalogue ?? []).filter(product =>
    terms.every(term => product.name.toLowerCase().includes(term)),
  );
  return (
    <div className="mx-auto max-w-5xl">
      <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm md:p-7">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-leaf">KPORGAS catalogue</p>
            <h1 className="text-2xl font-bold tracking-tight text-ink md:text-3xl">Product prices</h1>
          </div>
          {catalogue !== null && (
            <p className="text-sm text-ink-soft">
              <span className="font-semibold text-ink">{visibleProducts.length}</span> {visibleProducts.length === 1 ? "product" : "products"}
            </p>
          )}
        </div>

        <div className="relative mt-5">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft">
            <path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.25-2.25L21 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            autoFocus
            aria-label="Search products by name"
            placeholder="Search for a product..."
            className={`${inputCls} mt-0 h-12 rounded-xl pl-11 pr-4 text-base transition focus:ring-2 focus:ring-leaf/10`}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </section>
      {offline && (
        <p role="status" className="mt-3 rounded-xl border border-marigold/30 bg-marigold/10 px-4 py-3 text-sm text-ink">
          {catalogue === null
            ? "No saved product catalogue is available. Connect online and open Product prices once to save all products for offline use."
            : `Offline mode — showing all ${catalogue.length} saved product prices.`}
        </p>
      )}

      {error && <p role="alert" className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}

      <section className="mt-5" aria-busy={loading}>
        {loading && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-28 animate-pulse rounded-2xl border border-rule bg-white" />
            ))}
          </div>
        )}

        {!loading && visibleProducts.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map(p => (
              <article key={p.id} className="group flex min-h-28 flex-col justify-between rounded-2xl border border-rule bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-leaf/40 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold leading-snug text-ink">{p.name}</h2>
                    <p className="mt-1 text-xs font-medium text-ink-soft">{p.category.name}</p>
                  </div>
                  <span className="h-2 w-2 shrink-0 rounded-full bg-leaf" aria-label="Available" />
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <span className="text-xs uppercase tracking-wide text-ink-soft">Selling price</span>
                  <strong className="text-xl font-bold text-leaf">{formatGHS(p.sellingPrice)}</strong>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && catalogue !== null && visibleProducts.length === 0 && (
          <div className="rounded-2xl border border-dashed border-rule bg-white px-6 py-14 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-paper text-ink-soft">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6"><path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.25-2.25L21 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </div>
            <p className="mt-3 font-semibold text-ink">No products found</p>
            <p className="mt-1 text-sm text-ink-soft">Try another product name.</p>
          </div>
        )}
      </section>
    </div>
  );
}
