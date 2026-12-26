import { useEffect, useState } from "react";
import { ConfirmDialog, Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { PageHeader, Pager, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { api, errorMessage } from "../../services/api";
import type { Category, Paged, Product, Purchase, StockItem } from "../../types";
import { formatGHS } from "../../utils/format";

const STATUS: Record<Purchase["status"], string> = { ORDERED: "Awaiting goods", PARTIALLY_RECEIVED: "Partly received", RECEIVED: "Received", CANCELLED: "Cancelled" };

function QuickProductModal({ categories, onClose, onSaved }: { categories: Category[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (name.trim().length < 2) return toast("Enter a product name.", "error");
    if (!categoryId) return toast("Choose a category.", "error");
    if (!/^\d+(\.\d{1,2})?$/.test(costPrice) || Number(costPrice) < 0) return toast("Enter a valid cost price.", "error");
    if (!/^\d+(\.\d{1,2})?$/.test(sellingPrice) || Number(sellingPrice) <= 0) return toast("Enter a valid selling price.", "error");
    setBusy(true);
    try {
      await api.post("/products", { name: name.trim(), categoryId: Number(categoryId), costPrice, sellingPrice,
        minStockLevel: 5, isActive: true });
      toast("New product registered.");
      onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  return (
    <Modal title="Register a new product" onClose={onClose}>
      <label className="block text-sm">Product name<input className={inputCls} value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="mt-3 block text-sm">Category<select className={inputCls} value={categoryId} onChange={e => setCategoryId(e.target.value)}><option value="">Choose category</option>{categories.filter(c => c.isActive).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="text-sm">Cost price (GH₵)<input inputMode="decimal" className={inputCls} value={costPrice} onChange={e => setCostPrice(e.target.value)} /></label>
        <label className="text-sm">Selling price (GH₵)<input inputMode="decimal" className={inputCls} value={sellingPrice} onChange={e => setSellingPrice(e.target.value)} /></label>
      </div>
      <div className="mt-5 flex justify-end gap-2"><button className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={busy} onClick={submit}>{busy ? "Saving…" : "Register product"}</button></div>
    </Modal>
  );
}

function NewPurchase({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const categories = useApi<{ categories: Category[] }>("/categories");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);
  const products = useApi<{ products: Product[] }>("/products", {
    status: "all",
    search: debouncedSearch.trim() || undefined,
    pageSize: 100,
  });
  const companyStock = useApi<{ items: StockItem[] } & Paged>("/inventory", { status: "all", pageSize: 100 });
  const [invoiceRef, setInvoiceRef] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [selectedProducts, setSelectedProducts] = useState<Record<number, Product>>({});
  const [quickProduct, setQuickProduct] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Purchase | null>(null);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") receipt ? onSaved() : onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, onSaved, receipt]);

  const visibleProducts = products.data?.products ?? [];
  const oldByProduct = new Map<number, number>();
  companyStock.data?.items.forEach(item => {
    oldByProduct.set(item.productId, (oldByProduct.get(item.productId) ?? 0) + item.quantity);
  });
  const selected = Object.values(selectedProducts);
  const selectedItems = selected.map(product => ({
    productId: product.id, quantity: Number(quantities[product.id] ?? 0), unitCost: product.sellingPrice,
  }));
  const totalAmount = selectedItems.reduce((sum, item) => sum + item.quantity * Number(item.unitCost), 0);

  const toggleProduct = (product: Product, checked: boolean) => {
    setSelectedProducts(current => {
      const next = { ...current };
      if (checked) next[product.id] = product;
      else delete next[product.id];
      return next;
    });
    setQuantities(current => {
      const next = { ...current };
      if (checked) next[product.id] = next[product.id] ?? "1";
      else delete next[product.id];
      return next;
    });
  };

  const submit = async () => {
    if (selectedItems.length === 0) return toast("Add at least one product quantity.", "error");
    if (selectedItems.some(i => !Number.isInteger(i.quantity) || i.quantity < 1 || Number(i.unitCost) < 0)) {
      return toast("Enter a valid quantity for each selected product.", "error");
    }
    setBusy(true);
    try {
      const response = await api.post<{ purchase: Purchase }>("/purchases", {
        invoiceRef: invoiceRef || undefined, purchaseDate, items: selectedItems,
      });
      try {
        const received = await api.post<{ purchase: Purchase }>(`/purchases/${response.data.purchase.id}/receive`, {
          items: response.data.purchase.items.map(i => ({ itemId: i.id, quantity: i.quantityOrdered })),
        });
        setReceipt(received.data.purchase);
      } catch (e) {
        toast(`Purchase #${response.data.purchase.id} was saved, but stock could not be added: ${errorMessage(e)}`, "error");
        onSaved();
        return;
      }
      toast("Purchase saved and stock added to the company.");
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const shareReceipt = async () => {
    if (!receipt) return;
    const lines = receipt.items.map(item =>
      `${item.productName} x ${item.quantityReceived} @ ${formatGHS(item.unitCost)} = ${formatGHS((item.quantityReceived * Number(item.unitCost)).toFixed(2))}`,
    );
    const text = [
      "KPORGAS POS - Stock Purchase Receipt",
      `Receipt: PUR-${String(receipt.id).padStart(6, "0")}`,
      `Date: ${receipt.purchaseDate}`,
      `Invoice: ${receipt.invoiceRef || "—"}`,
      "",
      ...lines,
      "",
      `Total: ${formatGHS(receipt.totalCost)}`,
      "Stock received into company inventory.",
    ].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "Stock purchase receipt", text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        toast("Receipt copied. You can paste it into a message.");
      } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      toast("Unable to share the receipt on this device.", "error");
    }
  };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/60 p-2 sm:p-5" onMouseDown={() => receipt ? onSaved() : onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Add stock / purchase" onMouseDown={event => event.stopPropagation()}
        className="flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-rule px-5 py-4 sm:px-7">
          <div>
            <h2 className="text-xl font-semibold">{receipt ? "Stock purchase receipt" : "Add stock / purchase"}</h2>
            <p className="mt-1 text-sm text-ink-soft">{receipt ? "Stock was added to company inventory. Share this receipt if needed." : "Select products, then enter the quantities to add."}</p>
          </div>
          <button type="button" className={btnGhost} onClick={() => receipt ? onSaved() : onClose()}>Close</button>
        </div>
        {receipt ? (
          <div className="overflow-y-auto px-5 py-4 sm:px-7">
            <div className="mx-auto max-w-3xl rounded-xl border border-rule bg-white">
              <div className="border-b border-rule bg-paper px-5 py-4">
                <h3 className="text-lg font-bold">KPORGAS POS · Purchase receipt</h3>
                <p className="mt-1 text-sm text-ink-soft">Receipt PUR-{String(receipt.id).padStart(6, "0")}</p>
              </div>
              <div className="grid gap-2 border-b border-rule px-5 py-4 text-sm sm:grid-cols-2">
                <p><span className="text-ink-soft">Date:</span> {receipt.purchaseDate}</p>
                <p><span className="text-ink-soft">Invoice reference:</span> {receipt.invoiceRef || "—"}</p>
                <p><span className="text-ink-soft">Receiving location:</span> Company Goods</p>
                <p><span className="text-ink-soft">Status:</span> Stock received</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-paper text-xs uppercase text-ink-soft">
                    <tr><th className="px-5 py-3">Product</th><th className="px-5 py-3 text-right">Quantity</th><th className="px-5 py-3 text-right">Unit price</th><th className="px-5 py-3 text-right">Line total</th></tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {receipt.items.map(item => (
                      <tr key={item.id}>
                        <td className="px-5 py-3 font-medium">{item.productName}</td>
                        <td className="px-5 py-3 text-right">{item.quantityReceived}</td>
                        <td className="px-5 py-3 text-right">{formatGHS(item.unitCost)}</td>
                        <td className="px-5 py-3 text-right">{formatGHS((item.quantityReceived * Number(item.unitCost)).toFixed(2))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-rule px-5 py-4 text-right text-lg font-bold">Total: {formatGHS(receipt.totalCost)}</div>
            </div>
          </div>
        ) : <div className="overflow-y-auto px-5 py-4 sm:px-7">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Purchase date<input type="date" className={inputCls} value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)} /></label>
            <label className="text-sm">Invoice reference<input className={inputCls} value={invoiceRef} onChange={e => setInvoiceRef(e.target.value)} /></label>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <input aria-label="Search registered products" placeholder="Search registered products" className={`${inputCls} !mt-0 min-w-[12rem] flex-1`} value={search} onChange={e => setSearch(e.target.value)} />
            <button type="button" className={btnPrimary} onClick={() => setQuickProduct(true)}>+ New product</button>
          </div>
          {products.error && <p role="alert" className="mt-3 text-sm text-danger">{products.error}</p>}
          <div className="mt-5">
            <h3 className="mb-2 text-sm font-semibold">Select products</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map(product => (
                <label key={product.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm ${selectedProducts[product.id] ? "border-leaf bg-leaf/5" : "border-rule bg-white"}`}>
                  <input type="checkbox" checked={Boolean(selectedProducts[product.id])}
                    onChange={event => toggleProduct(product, event.target.checked)} />
                  <span className="min-w-0">
                    <span className="block font-medium">{product.name}</span>
                    <span className="block text-xs text-ink-soft">{product.category.name} · {formatGHS(product.sellingPrice)}</span>
                  </span>
                </label>
              ))}
              {products.loading && <p role="status" className="text-sm text-ink-soft">Loading products…</p>}
              {!products.loading && visibleProducts.length === 0 && <p className="text-sm text-ink-soft">No registered products match.</p>}
            </div>
          </div>
          {selected.length > 0 && (
            <div className="mt-5 overflow-hidden rounded-xl border border-rule">
              <div className="border-b border-rule bg-paper px-4 py-3 font-semibold">Selected products — enter quantities</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-paper text-xs uppercase text-ink-soft">
                    <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Stock</th><th className="px-4 py-3 text-right">Quantity</th><th className="px-4 py-3 text-right">Unit price</th><th className="px-4 py-3 text-right">Total price</th><th /></tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {selected.map(product => {
                      const added = Number(quantities[product.id] ?? 0);
                      const old = oldByProduct.get(product.id) ?? 0;
                      const sellingPrice = Number(product.sellingPrice);
                      return (
                        <tr key={product.id}>
                          <td className="px-4 py-3 font-medium">{product.name}</td>
                          <td className="px-4 py-3 text-right">{old}</td>
                          <td className="px-4 py-3 text-right">
                            <input aria-label={`Quantity for ${product.name}`} type="number" min="1" step="1"
                              className={`${inputCls} !mt-0 ml-auto w-24 text-right`} value={quantities[product.id] ?? ""}
                              onChange={event => setQuantities(current => ({ ...current, [product.id]: event.target.value }))} />
                          </td>
                          <td className="px-4 py-3 text-right">{formatGHS(product.sellingPrice)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatGHS((added * sellingPrice).toFixed(2))}</td>
                          <td className="px-4 py-3 text-right">
                            <button type="button" aria-label={`Remove ${product.name}`} className={btnGhost}
                              onClick={() => toggleProduct(product, false)}>Remove</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-rule px-4 py-3 text-right text-lg font-bold">
                Total Amount: {formatGHS(totalAmount.toFixed(2))}
              </div>
            </div>
          )}
        </div>
        }
        <div className="flex justify-end gap-2 border-t border-rule px-5 py-4 sm:px-7">
          {receipt ? <>
            <button type="button" className={btnGhost} onClick={() => onSaved()}>Done</button>
            <button type="button" className={btnPrimary} onClick={shareReceipt}>Share receipt</button>
          </> : <>
            <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
            <button type="button" className={btnPrimary} disabled={busy} onClick={submit}>{busy ? "Saving…" : "Save & add stock"}</button>
          </>}
        </div>
      </div>
      {quickProduct && <QuickProductModal categories={categories.data?.categories ?? []} onClose={() => setQuickProduct(false)} onSaved={() => { setQuickProduct(false); products.reload(); }} />}
    </div>
  );
}

type PurchaseEditLine = { itemId?: number; productId: number; productName: string; quantity: string; unitCost: string };

function Detail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const { data, reload } = useApi<{ purchase: Purchase }>(`/purchases/${id}`);
  const [addProductSearch, setAddProductSearch] = useState("");
  const debouncedAddProductSearch = useDebounce(addProductSearch, 250);
  const products = useApi<{ products: Product[] }>("/products", {
    status: "all",
    search: debouncedAddProductSearch.trim() || undefined,
    pageSize: 100,
  });
  const [qty, setQty] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editDate, setEditDate] = useState("");
  const [editInvoiceRef, setEditInvoiceRef] = useState("");
  const [editLines, setEditLines] = useState<PurchaseEditLine[]>([]);
  const [addProductId, setAddProductId] = useState("");
  const p = data?.purchase;
  const open = p && (p.status === "ORDERED" || p.status === "PARTIALLY_RECEIVED");
  const displayedTotal = editing
    ? editLines.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.unitCost), 0)
    : Number(p?.totalCost ?? 0);

  const beginEdit = () => {
    if (!p) return;
    setEditDate(p.purchaseDate);
    setEditInvoiceRef(p.invoiceRef ?? "");
    setEditLines(p.items.map(item => ({
      itemId: item.id, productId: item.productId, productName: item.productName,
      quantity: String(item.quantityOrdered), unitCost: item.unitCost,
    })));
    setEditing(true);
  };
  const addEditLine = () => {
    const product = products.data?.products.find(item => item.id === Number(addProductId));
    if (!product) return;
    if (editLines.some(item => item.productId === product.id)) return toast("This product is already on the purchase.", "error");
    setEditLines(current => [...current, {
      productId: product.id, productName: product.name, quantity: "1", unitCost: product.sellingPrice,
    }]);
    setAddProductId("");
  };
  const saveEdit = async () => {
    if (!p) return;
    if (editLines.some(line => !Number.isInteger(Number(line.quantity)) || Number(line.quantity) < 1)) {
      return toast("Enter a whole quantity of at least one for each product.", "error");
    }
    setBusy(true);
    try {
      await api.put(`/purchases/${id}`, {
        invoiceRef: editInvoiceRef.trim() || null,
        purchaseDate: editDate,
        items: editLines.map(line => ({
          ...(line.itemId === undefined ? {} : { itemId: line.itemId }),
          productId: line.productId,
          quantity: Number(line.quantity),
        })),
      });
      toast("Purchase updated and receiving-branch stock adjusted.");
      setEditing(false);
      reload();
      onChanged();
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const receive = async () => {
    if (!p) return;
    const items = p.items.map(i => ({ itemId: i.id, quantity: Number(qty[i.id] ?? 0) }));
    if (items.some(i => !Number.isInteger(i.quantity) || i.quantity < 0)) return toast("Enter whole numbers only.", "error");
    setBusy(true);
    try { await api.post(`/purchases/${id}/receive`, { items }); toast("Goods received. Company stock updated."); setQty({}); reload(); onChanged(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const cancel = async () => {
    setBusy(true);
    try { await api.post(`/purchases/${id}/cancel`); toast("Purchase cancelled"); onChanged(); onClose(); }
    catch (e) { toast(errorMessage(e), "error"); setConfirmCancel(false); }
    setBusy(false);
  };

  return (
    <Modal title={p ? `${editing ? "Edit " : ""}Purchase ${p.invoiceRef ?? `#${p.id}`}` : "Purchase"} onClose={onClose}>
      {!p ? <p role="status" className="text-sm">Loading…</p> : (<>
        <p className="text-sm">{editing ? editDate : p.purchaseDate} · {STATUS[p.status]} · <strong>{formatGHS(displayedTotal)}</strong></p>
        {editing ? <>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-sm">Purchase date<input type="date" className={inputCls} value={editDate} onChange={e => setEditDate(e.target.value)} /></label>
            <label className="text-sm">Invoice reference<input className={inputCls} value={editInvoiceRef} onChange={e => setEditInvoiceRef(e.target.value)} /></label>
          </div>
          <div className="mt-4 flex gap-2">
            <input aria-label="Search products to add" placeholder="Search products"
              className={`${inputCls} !mt-0 flex-1`} value={addProductSearch}
              onChange={e => setAddProductSearch(e.target.value)} />
            <select aria-label="Product to add to purchase" className={`${inputCls} !mt-0 flex-1`} value={addProductId} onChange={e => setAddProductId(e.target.value)}>
              <option value="">{products.loading ? "Loading products…" : "Add a registered product"}</option>
              {products.data?.products.filter(product => !editLines.some(line => line.productId === product.id)).map(product =>
                <option key={product.id} value={product.id}>{product.name} · {formatGHS(product.sellingPrice)}</option>)}
            </select>
            <button type="button" className={btnGhost} disabled={!addProductId} onClick={addEditLine}>+ Add item</button>
          </div>
          {products.error && <p role="alert" className="mt-2 text-sm text-danger">{products.error}</p>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left"><th className="py-1">Product</th><th>Qty</th><th>Unit price</th><th>Line total</th><th /></tr></thead>
              <tbody>
                {editLines.map((line, index) => (
                  <tr key={line.itemId ?? line.productId} className="border-t border-rule">
                    <td className="py-1">{line.productName}</td>
                    <td><input aria-label={`Purchase quantity for ${line.productName}`} inputMode="numeric" className="w-20 rounded border border-rule px-2 py-1"
                      value={line.quantity} onChange={e => setEditLines(current => current.map((item, i) => i === index ? { ...item, quantity: e.target.value } : item))} /></td>
                    <td>{formatGHS(line.unitCost)}</td>
                    <td className="font-semibold">{formatGHS((Number(line.quantity || 0) * Number(line.unitCost)).toFixed(2))}</td>
                    <td><button type="button" className={btnGhost} onClick={() => setEditLines(current => current.filter((_, i) => i !== index))}>Remove</button></td>
                  </tr>
                ))}
                {editLines.length === 0 && <tr><td colSpan={5} className="py-3 text-danger">Keep at least one product on the purchase.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-ink-soft">Changes are made here in Purchases and update this purchase’s receiving-branch stock. Reductions or removals are blocked if the stock is reserved or already distributed.</p>
        </> : <>
          <table className="mt-3 w-full text-sm">
            <thead><tr className="text-left"><th className="py-1">Product</th><th>Qty</th><th>Unit price</th><th>Line total</th>{open && <th>Receive now</th>}</tr></thead>
            <tbody>
              {p.items.map(i => {
                const left = i.quantityOrdered - i.quantityReceived;
                return (
                  <tr key={i.id} className="border-t border-rule">
                    <td className="py-1">{i.productName}</td><td>{i.quantityOrdered}</td><td>{formatGHS(i.unitCost)}</td><td className="font-semibold">{formatGHS((i.quantityOrdered * Number(i.unitCost)).toFixed(2))}</td>
                    {open && <td>{left > 0 ? <input aria-label={`Receive ${i.productName}`} inputMode="numeric" className="w-20 rounded border border-rule px-2 py-1" placeholder={`max ${left}`}
                      value={qty[i.id] ?? ""} onChange={e => setQty(s => ({ ...s, [i.id]: e.target.value }))} /> : "Done"}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {open && <p className="mt-2 text-xs text-ink-soft">Enter only what physically arrived. Company stock is updated when you confirm.</p>}
        </>}
        <div className="mt-5 flex flex-wrap justify-between gap-2">
          {!editing && p.status === "ORDERED" ? <button className={btnGhost} onClick={() => setConfirmCancel(true)}>Cancel purchase</button> : <span />}
          <span className="flex gap-2">
            <button className={btnGhost} onClick={onClose}>Close</button>
            {!editing && p.status !== "CANCELLED" && <button className={btnGhost} onClick={beginEdit}>Edit purchase</button>}
            {editing && <button className={btnGhost} disabled={busy} onClick={() => setEditing(false)}>Stop editing</button>}
            {editing && <button className={btnPrimary} disabled={busy || editLines.length === 0} onClick={saveEdit}>{busy ? "Saving…" : "Save changes"}</button>}
            {!editing && open && <button className={btnPrimary} disabled={busy} onClick={receive}>{busy ? "Saving…" : "Confirm goods received"}</button>}
          </span>
        </div>
        {confirmCancel && <ConfirmDialog title="Cancel this purchase?" message="No stock has been received, so nothing changes in inventory." confirmLabel="Cancel purchase" danger busy={busy} onConfirm={cancel} onCancel={() => setConfirmCancel(false)} />}
      </>)}
    </Modal>
  );
}

export function PurchasesPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [modal, setModal] = useState<"new" | number | null>(null);
  const { data, error, loading, reload } = useApi<{ purchases: Purchase[] } & Paged>("/purchases", { status: status || undefined, page });

  return (
    <div>
      <PageHeader title="Purchases" action={<button className={btnPrimary} onClick={() => setModal("new")}>+ Add stock / purchase</button>} />
      <select aria-label="Status" className={`${inputCls} max-w-[13rem]`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">All statuses</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {data.purchases.map(p => (
            <button key={p.id} type="button" onClick={() => setModal(p.id)}
              className="rounded border border-rule bg-white p-4 text-left shadow-sm transition hover:border-leaf hover:shadow">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-lg font-semibold">{p.invoiceRef ?? `Purchase #${p.id}`}</div>
                  <div className="mt-1 text-sm text-ink-soft">{p.purchaseDate} · {p.items.length} item line{p.items.length === 1 ? "" : "s"}</div>
                </div>
                <span className="text-right"><span className="block text-lg font-bold">{formatGHS(p.totalCost)}</span><span className="text-xs text-ink-soft">{STATUS[p.status]}</span></span>
              </div>
              <div className="mt-3 border-t border-rule pt-3 text-sm">
                {p.items.slice(0, 3).map(i => <span key={i.id} className="mr-3 inline-block">{i.productName} ×{i.quantityOrdered}</span>)}
                {p.items.length > 3 && <span className="text-ink-soft">+{p.items.length - 3} more</span>}
              </div>
            </button>
          ))}
          {data.purchases.length === 0 && <div className="rounded border border-rule bg-white px-4 py-6 text-sm text-ink-soft">No purchases yet.</div>}
        </div>
        <Pager meta={data} onPage={setPage} />
      </>)}
      {modal === "new" && <NewPurchase onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {typeof modal === "number" && <Detail id={modal} onClose={() => setModal(null)} onChanged={reload} />}
    </div>
  );
}
