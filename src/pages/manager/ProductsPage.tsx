import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, Pager, StatusBadge, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { api, errorMessage } from "../../services/api";
import type { Category, Paged, Product } from "../../types";
import { formatGHS } from "../../utils/format";
import { productSchema, type ProductForm } from "../../validations/management";

function ProductModal({ product, categories, onClose, onSaved }: { product: Product | null; categories: Category[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ProductForm>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? "", categoryId: product ? String(product.categoryId) : "", description: product?.description ?? "",
      costPrice: product?.costPrice ? Number(product.costPrice).toFixed(2) : "", sellingPrice: product ? Number(product.sellingPrice).toFixed(2) : "",
      minStockLevel: String(product?.minStockLevel ?? 0), isActive: product?.isActive ?? true,
    },
  });
  const submit = async (v: ProductForm) => {
    const body = { ...v, categoryId: Number(v.categoryId), minStockLevel: Number(v.minStockLevel) };
    try {
      if (product) await api.patch(`/products/${product.id}`, body); else await api.post("/products", body);
      toast(product ? "Product saved. New price applies to future sales." : "Product registered for all branches"); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={product ? "Edit product" : "Register product"} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Product name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
        <Field label="Category" error={errors.categoryId?.message}>
          <select className={inputCls} {...register("categoryId")}>
            <option value="">Choose a category</option>
            {categories.filter(c => c.isActive || c.id === product?.categoryId).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Description" error={errors.description?.message}><textarea rows={2} className={inputCls} {...register("description")} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cost price (GH₵)" error={errors.costPrice?.message}><input inputMode="decimal" className={inputCls} {...register("costPrice")} /></Field>
          <Field label="Selling price (GH₵)" error={errors.sellingPrice?.message}><input inputMode="decimal" className={inputCls} {...register("sellingPrice")} /></Field>
        </div>
        <Field label="Low-stock alert at" error={errors.minStockLevel?.message}><input inputMode="numeric" className={inputCls} {...register("minStockLevel")} /></Field>
        <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" {...register("isActive")} /> Available for sale</label>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Save product"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ProductsPage() {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const [editing, setEditing] = useState<Product | "new" | null>(null);

  const cats = useApi<{ categories: Category[] }>("/categories");
  const { data, error, loading, reload } = useApi<{ products: Product[] } & Paged>("/products", {
    search: q || undefined, categoryId: categoryId || undefined, status, page,
  });

  return (
    <div>
      <PageHeader title="Products" action={<button className={btnPrimary} onClick={() => setEditing("new")}>Register product</button>} />
      <p className="mt-1 text-sm text-ink-soft">Products and prices are shared by every branch. Stock is added per branch separately.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <input aria-label="Search products" placeholder="Search by name" className={`${inputCls} !mt-0 max-w-xs`} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select aria-label="Category" className={`${inputCls} !mt-0 max-w-[12rem]`} value={categoryId} onChange={e => { setCategoryId(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {cats.data?.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="Status" className={`${inputCls} !mt-0 max-w-[10rem]`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
          <option value="active">Active</option><option value="inactive">Inactive</option><option value="all">All</option>
        </select>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (
        <>
          <TableWrap>
            <thead><tr><Th>Name</Th><Th>Category</Th><Th>Cost</Th><Th>Selling price</Th><Th>Low-stock at</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>
              {data.products.length === 0 && <tr><Td className="text-ink-soft">No products found.</Td><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
              {data.products.map(p => (
                <tr key={p.id}>
                  <Td>{p.name}</Td><Td>{p.category.name}</Td>
                  <Td>{p.costPrice ? formatGHS(p.costPrice) : "—"}</Td><Td className="font-medium">{formatGHS(p.sellingPrice)}</Td>
                  <Td>{p.minStockLevel}</Td><Td><StatusBadge active={p.isActive} /></Td>
                  <Td className="text-right"><button className={btnGhost} onClick={() => setEditing(p)}>Edit</button></Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pager meta={data} onPage={setPage} />
        </>
      )}
      {editing && <ProductModal product={editing === "new" ? null : editing} categories={cats.data?.categories ?? []}
        onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
