import { useState, type FormEvent } from "react";
import { useToast } from "../../components/Toast";
import { btnPrimary, btnGhost, inputCls, Pager } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { CapitalOperation, FishingEquipmentActivity, FishingEquipmentCashIn, FishingEquipmentProduct, FishingEquipmentRecord, FishingEquipmentReport, Paged } from "../../types";
import { formatGHS } from "../../utils/format";

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

type Section = "catalogue" | "entries" | "cash" | "capital" | "reports";

type CapitalForm = {
  periodStart: string;
  periodEnd: string;
  oldCapital: string;
  cashIn: string;
  newLoad: string;
  expenses: string;
};

const emptyCapitalForm = (): CapitalForm => ({
  periodStart: today(),
  periodEnd: today(),
  oldCapital: "",
  cashIn: "",
  newLoad: "",
  expenses: "",
});

export function ExpensesPage() {
  const toast = useToast();
  const [section, setSection] = useState<Section>("catalogue");
  const [productName, setProductName] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [equipmentSearch, setEquipmentSearch] = useState("");
  const [productSaving, setProductSaving] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [editingProductName, setEditingProductName] = useState("");
  const [editingUnitPrice, setEditingUnitPrice] = useState("");
  const [editingProductSaving, setEditingProductSaving] = useState(false);
  const products = useApi<{ products: FishingEquipmentProduct[] }>("/fishing-equipment/products");

  const [activityProductId, setActivityProductId] = useState("");
  const [activityDate, setActivityDate] = useState(today());
  const [quantitySold, setQuantitySold] = useState("");
  const [messagesReceived, setMessagesReceived] = useState("");
  const [actualSalesAmount, setActualSalesAmount] = useState("");
  const [activitySaving, setActivitySaving] = useState(false);
  const activities = useApi<{ activities: FishingEquipmentActivity[] } & Paged>("/fishing-equipment/activities", { page: 1, pageSize: 100 });

  const [recordDate, setRecordDate] = useState(today());
  const [recordReference, setRecordReference] = useState("");
  const [selectedQuantities, setSelectedQuantities] = useState<Record<number, number>>({});
  const [recordSaving, setRecordSaving] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<number | null>(null);
  const records = useApi<{ records: FishingEquipmentRecord[] } & Paged>("/fishing-equipment/records", { page: 1, pageSize: 100 });

  const [cashDate, setCashDate] = useState(today());
  const [cashAmount, setCashAmount] = useState("");
  const [cashSaving, setCashSaving] = useState(false);
  const cashIns = useApi<{ cashIns: FishingEquipmentCashIn[] } & Paged>("/fishing-equipment/cash-ins", { page: 1, pageSize: 100 });

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [report, setReport] = useState<FishingEquipmentReport | null>(null);

  const [capitalForm, setCapitalForm] = useState<CapitalForm>(emptyCapitalForm);
  const [capitalStep, setCapitalStep] = useState<1 | 2>(1);
  const [capitalError, setCapitalError] = useState("");
  const [capitalSaving, setCapitalSaving] = useState(false);
  const [capitalFrom, setCapitalFrom] = useState("");
  const [capitalTo, setCapitalTo] = useState("");
  const [capitalPage, setCapitalPage] = useState(1);
  const capitalOperations = useApi<{ operations: CapitalOperation[] } & Paged>("/capital-tracking", {
    from: capitalFrom || undefined,
    to: capitalTo || undefined,
    page: capitalPage,
    pageSize: 20,
  });

  const registerProduct = async (event: FormEvent) => {
    event.preventDefault();
    setProductSaving(true);
    try {
      await api.post("/fishing-equipment/products", { name: productName, unitPrice, isActive: true });
      toast("Fishing Equipment product registered");
      setProductName("");
      setUnitPrice("");
      products.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setProductSaving(false);
    }
  };

  const toggleProduct = async (product: FishingEquipmentProduct) => {
    try {
      await api.patch(`/fishing-equipment/products/${product.id}`, { isActive: !product.isActive });
      toast(product.isActive ? "Product deactivated" : "Product activated");
      products.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  };

  const startEditingProduct = (product: FishingEquipmentProduct) => {
    setEditingProductId(product.id);
    setEditingProductName(product.name);
    setEditingUnitPrice(product.unitPrice);
  };

  const cancelEditingProduct = () => {
    setEditingProductId(null);
    setEditingProductName("");
    setEditingUnitPrice("");
  };

  const saveEditingProduct = async (product: FishingEquipmentProduct) => {
    setEditingProductSaving(true);
    try {
      await api.patch(`/fishing-equipment/products/${product.id}`, {
        name: editingProductName,
        unitPrice: editingUnitPrice,
      });
      toast("Product name and price updated");
      cancelEditingProduct();
      products.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setEditingProductSaving(false);
    }
  };

  const recordActivity = async (event: FormEvent) => {
    event.preventDefault();
    setActivitySaving(true);
    try {
      await api.post("/fishing-equipment/activities", {
        productId: Number(activityProductId),
        activityDate,
        quantitySold: quantitySold === "" ? null : Number(quantitySold),
        messagesReceived: messagesReceived === "" ? 0 : Number(messagesReceived),
        actualSalesAmount: actualSalesAmount === "" ? null : actualSalesAmount,
      });
      toast("Daily Fishing Equipment record saved");
      setQuantitySold("");
      setMessagesReceived("");
      setActualSalesAmount("");
      activities.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setActivitySaving(false);
    }
  };

  const toggleRecordProduct = (productId: number, checked: boolean) => {
    setSelectedQuantities(current => {
      const next = { ...current };
      if (checked) next[productId] = next[productId] ?? 1;
      else delete next[productId];
      return next;
    });
  };

  const updateRecordQuantity = (productId: number, quantity: number) => {
    setSelectedQuantities(current => ({
      ...current,
      [productId]: Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 0,
    }));
  };

  const resetRecordForm = () => {
    setEditingRecordId(null);
    setRecordDate(today());
    setRecordReference("");
    setSelectedQuantities({});
  };

  const startEditingRecord = (record: FishingEquipmentRecord) => {
    setEditingRecordId(record.id);
    setRecordDate(record.recordDate);
    setRecordReference(record.reference ?? "");
    setSelectedQuantities(Object.fromEntries(record.items.map(item => [item.productId, item.quantity])));
  };

  const saveRecord = async (event: FormEvent) => {
    event.preventDefault();
    const items = Object.entries(selectedQuantities).map(([productId, quantity]) => ({
      productId: Number(productId),
      quantity,
    }));
    if (items.length === 0) {
      toast("Select at least one registered product", "error");
      return;
    }
    setRecordSaving(true);
    try {
      const body = { recordDate, reference: recordReference.trim() || null, items };
      if (editingRecordId) await api.patch(`/fishing-equipment/records/${editingRecordId}`, body);
      else await api.post("/fishing-equipment/records", body);
      toast(editingRecordId ? "Fishing Equipment record updated" : "Fishing Equipment record saved");
      resetRecordForm();
      records.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setRecordSaving(false);
    }
  };

  const saveCashIn = async (event: FormEvent) => {
    event.preventDefault();
    setCashSaving(true);
    try {
      await api.post("/fishing-equipment/cash-ins", {
        cashDate,
        amount: cashAmount,
      });
      toast("Cash-in recorded");
      setCashAmount("");
      setCashDate(today());
      cashIns.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setCashSaving(false);
    }
  };

  const generateReport = async (event: FormEvent) => {
    event.preventDefault();
    setReportLoading(true);
    setReportError("");
    try {
      const response = await api.get<FishingEquipmentReport>("/fishing-equipment/report", { params: { from, to } });
      setReport(response.data);
    } catch (error) {
      setReport(null);
      setReportError(errorMessage(error));
    } finally {
      setReportLoading(false);
    }
  };

  const updateCapitalForm = (key: keyof CapitalForm, value: string) => {
    setCapitalForm(current => ({ ...current, [key]: value }));
    setCapitalError("");
  };

  const continueToNewLoad = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCapitalError("");
    if (capitalForm.periodStart > today() || capitalForm.periodEnd > today()) {
      setCapitalError("Future dates are not allowed.");
      return;
    }
    if (capitalForm.periodEnd < capitalForm.periodStart) {
      setCapitalError("The period end must be on or after the period start.");
      return;
    }
    setCapitalStep(2);
  };

  const saveCapitalOperation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCapitalSaving(true);
    setCapitalError("");
    try {
      await api.post("/capital-tracking", capitalForm);
      toast("Capital record saved");
      setCapitalForm(emptyCapitalForm());
      setCapitalStep(1);
      setCapitalPage(1);
      capitalOperations.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
      setCapitalError(errorMessage(error));
    } finally {
      setCapitalSaving(false);
    }
  };

  const tabs: { key: Section; label: string }[] = [
    { key: "catalogue", label: "Add Fishing Equipment Products" },
    { key: "entries", label: "Add Fishing Equipments" },
    { key: "cash", label: "Cash-in" },
    { key: "capital", label: "Calculate Actual Capital" },
    { key: "reports", label: "Date-Range Reports" },
  ];

  const activeProducts = products.data?.products.filter(product => product.isActive) ?? [];
  const visibleCatalogueProducts = products.data?.products.filter(product =>
    product.name.toLowerCase().includes(catalogueSearch.trim().toLowerCase()),
  ) ?? [];
  const visibleEquipmentProducts = activeProducts.filter(product =>
    product.name.toLowerCase().includes(equipmentSearch.trim().toLowerCase()),
  );
  const newCapitalCents = Math.round(Number(capitalForm.oldCapital || 0) * 100)
    - Math.round(Number(capitalForm.cashIn || 0) * 100)
    - Math.round(Number(capitalForm.expenses || 0) * 100);
  const actualCapitalCents = newCapitalCents + Math.round(Number(capitalForm.newLoad || 0) * 100);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf">Fishing Equipment</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-3xl">Fishing Equipment</h1>
      </header>

      <nav className="flex gap-2 overflow-x-auto rounded-xl border border-rule bg-white p-2" aria-label="Fishing Equipment sections">
        {tabs.map(tab => (
          <button key={tab.key} type="button" onClick={() => setSection(tab.key)}
            className={`whitespace-nowrap rounded px-3 py-2 text-sm font-medium ${section === tab.key ? "bg-marigold text-ink" : "text-ink-soft hover:bg-paper"}`}>
            {tab.label}
          </button>
        ))}
      </nav>

      {section === "catalogue" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Add Fishing Equipment Products</h2>
            <p className="mt-1 text-sm text-ink-soft">Register the product catalogue once, then use these products in daily records.</p>
            <form onSubmit={registerProduct} className="mt-4 space-y-4">
              <label className="block text-sm font-medium">Product name
                <input required minLength={2} maxLength={190} className={inputCls} value={productName} onChange={e => setProductName(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Unit price (GH₵)
                <input required type="number" min="0" step="0.01" className={inputCls} value={unitPrice} onChange={e => setUnitPrice(e.target.value)} />
              </label>
              <button className={btnPrimary} disabled={productSaving}>{productSaving ? "Saving…" : "Register product"}</button>
            </form>
          </section>
          <section className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
            <div className="border-b border-rule p-5">
              <h2 className="text-lg font-semibold">Registered products</h2>
              <input aria-label="Search fishing equipment products" placeholder="Search products"
                className={`${inputCls} mt-3`} value={catalogueSearch} onChange={event => setCatalogueSearch(event.target.value)} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-paper text-xs uppercase text-ink-soft"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Unit price</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-rule">
                  {visibleCatalogueProducts.map(product => (
                    <tr key={product.id}>
                      {editingProductId === product.id ? (
                        <>
                          <td className="px-4 py-3">
                            <input
                              aria-label={`Edit name for ${product.name}`}
                              required
                              minLength={2}
                              maxLength={190}
                              className={`${inputCls} !mt-0 min-w-[180px]`}
                              value={editingProductName}
                              onChange={event => setEditingProductName(event.target.value)}
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <input
                              aria-label={`Edit unit price for ${product.name}`}
                              required
                              type="number"
                              min="0"
                              step="0.01"
                              className={`${inputCls} !mt-0 ml-auto w-28 text-right`}
                              value={editingUnitPrice}
                              onChange={event => setEditingUnitPrice(event.target.value)}
                            />
                          </td>
                          <td className="px-4 py-3">{product.isActive ? "Active" : "Inactive"}</td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className={btnPrimary}
                                disabled={editingProductSaving || editingProductName.trim().length < 2 || editingUnitPrice === ""}
                                onClick={() => saveEditingProduct(product)}
                              >
                                {editingProductSaving ? "Saving..." : "Save"}
                              </button>
                              <button type="button" className={btnGhost} disabled={editingProductSaving} onClick={cancelEditingProduct}>Cancel</button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3 font-medium">{product.name}</td>
                          <td className="px-4 py-3 text-right">{formatGHS(product.unitPrice)}</td>
                          <td className="px-4 py-3">{product.isActive ? "Active" : "Inactive"}</td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <button type="button" className={btnGhost} onClick={() => startEditingProduct(product)}>Edit</button>
                              <button type="button" className={btnGhost} onClick={() => toggleProduct(product)}>
                                {product.isActive ? "Deactivate" : "Activate"}
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {visibleCatalogueProducts.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-ink-soft">
                    {catalogueSearch.trim() ? "No products match your search." : "No registered products."}
                  </td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {section === "entries" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">{editingRecordId ? "Edit Fishing Equipment Record" : "Add Fishing Equipments"}</h2>
            <p className="mt-1 text-sm text-ink-soft">Select multiple registered products and enter the quantity held or recorded for each item.</p>
            <form onSubmit={saveRecord} className="mt-4 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">Record date
                  <input required type="date" max={today()} className={inputCls} value={recordDate}
                    onChange={event => setRecordDate(event.target.value)} />
                </label>
                <label className="block text-sm font-medium">Reference
                  <input type="text" maxLength={190} className={inputCls} value={recordReference}
                    placeholder="Optional place, note, or reference"
                    onChange={event => setRecordReference(event.target.value)} />
                </label>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Registered Products</h3>
                <input aria-label="Search fishing equipment to add" placeholder="Search products to add"
                  className={inputCls} value={equipmentSearch} onChange={event => setEquipmentSearch(event.target.value)} />
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleEquipmentProducts.map(product => {
                    const selected = Object.prototype.hasOwnProperty.call(selectedQuantities, product.id);
                    return (
                      <label key={product.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 text-sm ${selected ? "border-leaf bg-leaf/5" : "border-rule bg-white"}`}>
                        <input type="checkbox" checked={selected}
                          onChange={event => toggleRecordProduct(product.id, event.target.checked)} />
                        <span>
                          <span className="block font-medium text-ink">{product.name}</span>
                          <span className="text-xs text-ink-soft">{formatGHS(product.unitPrice)} per item</span>
                        </span>
                      </label>
                    );
                  })}
                  {visibleEquipmentProducts.length === 0 && <p className="text-sm text-ink-soft">
                    {activeProducts.length === 0 ? "Register and activate products first." : "No products match your search."}
                  </p>}
                </div>
              </div>

              {Object.keys(selectedQuantities).length > 0 && (
                <div className="overflow-hidden rounded-xl border border-rule">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-paper text-xs uppercase text-ink-soft">
                      <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Unit price</th><th className="px-4 py-3 text-right">Quantity</th><th className="px-4 py-3 text-right">Total price</th></tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {Object.entries(selectedQuantities).map(([productId, quantity]) => {
                        const product = activeProducts.find(item => item.id === Number(productId));
                        if (!product) return null;
                        const amount = Math.round(Number(product.unitPrice) * quantity * 100) / 100;
                        return (
                          <tr key={product.id}>
                            <td className="px-4 py-3 font-medium">{product.name}</td>
                            <td className="px-4 py-3 text-right">{formatGHS(product.unitPrice)}</td>
                            <td className="px-4 py-3 text-right">
                              <input type="number" min="0" step="1" className={`${inputCls} !mt-0 ml-auto w-24 text-right`}
                                value={quantity} onChange={event => updateRecordQuantity(product.id, Number(event.target.value))} />
                            </td>
                            <td className="px-4 py-3 text-right font-semibold">{formatGHS(amount)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
                <div>
                  <p className="text-xs text-ink-soft">Total Amount</p>
                  <p className="text-2xl font-bold text-leaf">
                    {formatGHS(Object.entries(selectedQuantities).reduce((sum, [productId, quantity]) => {
                      const product = activeProducts.find(item => item.id === Number(productId));
                      return sum + (product ? Math.round(Number(product.unitPrice) * quantity * 100) : 0);
                    }, 0) / 100)}
                  </p>
                </div>
                <div className="flex gap-2">
                  {editingRecordId && <button type="button" className={btnGhost} disabled={recordSaving} onClick={resetRecordForm}>Cancel edit</button>}
                  <button className={btnPrimary} disabled={recordSaving || activeProducts.length === 0}>
                    {recordSaving ? "Saving..." : editingRecordId ? "Update record" : "Save record"}
                  </button>
                </div>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
            <div className="border-b border-rule p-5">
              <h2 className="text-lg font-semibold">Saved Fishing Equipment Records</h2>
              <p className="mt-1 text-sm text-ink-soft">Quantity and product valuation records, with save time and date shown for reference.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-paper text-xs uppercase text-ink-soft">
                  <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Saved at</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Items</th><th className="px-4 py-3 text-right">Total Amount</th><th className="px-4 py-3 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {records.data?.records.map(record => (
                    <tr key={record.id}>
                      <td className="px-4 py-3">{record.recordDate}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {new Date(record.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">{record.reference || "—"}</td>
                      <td className="px-4 py-3">
                        {record.items.map(item => `${item.productName}: ${item.quantity} × ${formatGHS(item.unitPrice)} = ${formatGHS(item.productAmount)}`).join("; ")}
                      </td>
                      <td className="px-4 py-3 text-right font-bold">{formatGHS(record.totalAmount)}</td>
                      <td className="px-4 py-3 text-right"><button type="button" className={btnGhost} onClick={() => startEditingRecord(record)}>Edit</button></td>
                    </tr>
                  ))}
                  {records.data?.records.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-soft">No Fishing Equipment records saved.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {section === "cash" && (
        <div className="grid gap-6">
          <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Cash-in</h2>
            <p className="mt-1 text-sm text-ink-soft">Enter the amount received and the date it was received.</p>
            <form onSubmit={saveCashIn} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-sm font-medium">Date
                <input required type="date" max={today()} className={inputCls} value={cashDate} onChange={e => setCashDate(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Amount received (GH₵)
                <input required type="number" min="0" step="0.01" inputMode="decimal" className={inputCls} value={cashAmount} onChange={e => setCashAmount(e.target.value)} />
              </label>
              <div className="flex items-end">
                <button type="submit" className={btnPrimary} disabled={cashSaving || cashAmount === ""}>
                  {cashSaving ? "Saving…" : "Save cash-in"}
                </button>
              </div>
            </form>
          </section>
          <section className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
            <div className="border-b border-rule p-5">
              <h2 className="text-lg font-semibold">Cash-in History</h2>
            </div>
            {cashIns.error && <p role="alert" className="m-5 text-sm text-danger">{cashIns.error}</p>}
            {cashIns.loading && !cashIns.data && <p className="p-5 text-sm text-ink-soft" role="status">Loading cash-in records…</p>}
            {cashIns.data && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="bg-paper text-xs uppercase text-ink-soft">
                    <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Amount received</th><th className="px-4 py-3">Entered at</th></tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {cashIns.data.cashIns.map(record => (
                      <tr key={record.id}>
                        <td className="px-4 py-3">{record.cashDate}</td>
                        <td className="px-4 py-3 text-right font-semibold">{formatGHS(record.amount)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{new Date(record.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                    {cashIns.data.cashIns.length === 0 && (
                      <tr><td colSpan={3} className="px-4 py-10 text-center text-ink-soft">No cash-in records yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {section === "capital" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm md:p-6">
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-leaf">Step {capitalStep} of 2</p>
              <h2 className="mt-1 text-lg font-semibold text-ink">
                {capitalStep === 1 ? "Calculate new capital" : "Calculate actual capital"}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {capitalStep === 1
                  ? "Enter old capital, cash in, and expenses. New capital is calculated when you continue."
                  : "Enter New load. It will be added to the calculated New capital."}
              </p>
            </div>

            {capitalStep === 1 ? (
              <form onSubmit={continueToNewLoad}>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block text-sm font-medium text-ink">
                    Period from
                    <input required type="date" max={today()} className={inputCls} value={capitalForm.periodStart}
                      onChange={event => updateCapitalForm("periodStart", event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    Period to
                    <input required type="date" min={capitalForm.periodStart} max={today()} className={inputCls} value={capitalForm.periodEnd}
                      onChange={event => updateCapitalForm("periodEnd", event.target.value)} />
                  </label>
                  {([
                    ["oldCapital", "Old goods capital"],
                    ["cashIn", "Cash in"],
                    ["expenses", "Expenses"],
                  ] as [keyof CapitalForm, string][]).map(([key, label]) => (
                    <label key={key} className="block text-sm font-medium text-ink">
                      {label} (GH₵)
                      <input required type="number" min="0" step="0.01" inputMode="decimal" className={inputCls}
                        value={capitalForm[key]} onChange={event => updateCapitalForm(key, event.target.value)} />
                    </label>
                  ))}
                </div>
                {capitalError && <p role="alert" className="mt-3 text-sm text-danger">{capitalError}</p>}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
                  <p className="text-xs text-ink-soft">New capital = Old capital - Cash in - Expenses</p>
                  <button type="submit" className={btnPrimary}>Calculate new capital</button>
                </div>
              </form>
            ) : (
              <form onSubmit={saveCapitalOperation}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border-l-4 border-leaf bg-paper px-4 py-3">
                    <p className="text-sm text-ink-soft">New capital (calculated)</p>
                    <p className="mt-1 text-xl font-bold text-ink">{formatGHS(newCapitalCents / 100)}</p>
                  </div>
                  <label className="block text-sm font-medium text-ink">
                    New load (GH₵)
                    <input required type="number" min="0" step="0.01" inputMode="decimal" className={inputCls}
                      value={capitalForm.newLoad} onChange={event => updateCapitalForm("newLoad", event.target.value)} />
                  </label>
                  <div className="rounded-lg border-l-4 border-marigold bg-paper px-4 py-3 sm:col-span-2">
                    <p className="text-sm text-ink-soft">Actual capital (calculated)</p>
                    <p className="mt-1 text-2xl font-bold text-leaf">{formatGHS(actualCapitalCents / 100)}</p>
                  </div>
                </div>
                {capitalError && <p role="alert" className="mt-3 text-sm text-danger">{capitalError}</p>}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
                  <button type="button" className="rounded border border-rule bg-white px-4 py-2 text-sm font-medium hover:bg-paper"
                    disabled={capitalSaving} onClick={() => setCapitalStep(1)}>Back to Step 1</button>
                  <button type="submit" className={btnPrimary} disabled={capitalSaving}>
                    {capitalSaving ? "Saving record…" : "Save capital record"}
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-rule p-5 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-ink">Capital operations</h2>
                <p className="mt-1 text-sm text-ink-soft">Saved Fishing Equipment capital records, newest first.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-ink-soft">From
                  <input aria-label="Filter capital from date" type="date" max={today()} className={`${inputCls} !mt-1`}
                    value={capitalFrom} onChange={event => { setCapitalFrom(event.target.value); setCapitalPage(1); }} />
                </label>
                <label className="text-xs font-medium text-ink-soft">To
                  <input aria-label="Filter capital to date" type="date" min={capitalFrom} max={today()} className={`${inputCls} !mt-1`}
                    value={capitalTo} onChange={event => { setCapitalTo(event.target.value); setCapitalPage(1); }} />
                </label>
              </div>
            </div>
            {capitalOperations.error && <p role="alert" className="m-5 rounded-lg bg-danger/5 px-4 py-3 text-sm text-danger">{capitalOperations.error}</p>}
            {capitalOperations.loading && !capitalOperations.data && <p className="p-5 text-sm text-ink-soft" role="status">Loading capital operations…</p>}
            {capitalOperations.data && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-paper text-xs uppercase tracking-wide text-ink-soft">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Period</th>
                        <th className="px-4 py-3 text-right font-semibold">Old goods capital</th>
                        <th className="px-4 py-3 text-right font-semibold">Cash in</th>
                        <th className="px-4 py-3 text-right font-semibold">Expenses</th>
                        <th className="px-4 py-3 text-right font-semibold">New capital</th>
                        <th className="px-4 py-3 text-right font-semibold">New load</th>
                        <th className="px-4 py-3 text-right font-semibold">Actual capital</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {capitalOperations.data.operations.map(operation => (
                        <tr key={operation.id} className="hover:bg-paper/70">
                          <td className="whitespace-nowrap px-4 py-3 text-ink">{operation.periodStart === operation.periodEnd ? operation.periodStart : `${operation.periodStart} - ${operation.periodEnd}`}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.oldCapital)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.cashIn)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.expenses)}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatGHS(operation.newCapital)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.newLoad)}</td>
                          <td className="px-4 py-3 text-right font-bold text-leaf tabular-nums">{formatGHS(operation.actualCapital)}</td>
                        </tr>
                      ))}
                      {capitalOperations.data.operations.length === 0 && (
                        <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-ink-soft">No capital records yet. Complete both steps to save the first record.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="px-5 pb-4">
                  <Pager meta={capitalOperations.data} onPage={setCapitalPage} />
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {section === "reports" && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-rule bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Date-Range Report</h2>
            <form onSubmit={generateReport} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="text-sm font-medium">Start date<input required type="date" max={today()} className={inputCls} value={from} onChange={e => setFrom(e.target.value)} /></label>
              <label className="text-sm font-medium">End date<input required type="date" min={from} max={today()} className={inputCls} value={to} onChange={e => setTo(e.target.value)} /></label>
              <button className={btnPrimary} disabled={reportLoading}>{reportLoading ? "Calculating…" : "Calculate totals"}</button>
            </form>
            {reportError && <p role="alert" className="mt-3 text-sm text-danger">{reportError}</p>}
          </div>
          {report && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <TotalCard label="Quantity sold" value={String(report.totals.quantitySold)} />
                <TotalCard label="Actual sales amount" value={formatGHS(report.totals.actualSalesAmount)} />
                <TotalCard label="Messages received" value={String(report.totals.messagesReceived)} />
                <TotalCard label="Daily record count" value={String(report.totals.recordCount)} />
                <TotalCard label="Saved item record count" value={String(report.totals.savedRecordCount ?? 0)} />
                <TotalCard label="Overall product valuation" value={formatGHS(report.totals.totalProductValue)} />
              </div>
              {(report.savedRecords?.length ?? 0) > 0 && (
                <div className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
                  <div className="border-b border-rule p-5">
                    <h3 className="text-base font-semibold">Saved Equipment Item Records</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="bg-paper text-xs uppercase text-ink-soft">
                        <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Items</th><th className="px-4 py-3 text-right">Total Amount</th></tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {report.savedRecords?.map(record => (
                          <tr key={record.id}>
                            <td className="px-4 py-3">{record.recordDate}</td>
                            <td className="px-4 py-3">{record.reference || "—"}</td>
                            <td className="px-4 py-3">
                              {record.items.map(item => `${item.productName}: ${item.quantity} × ${formatGHS(item.unitPrice)} = ${formatGHS(item.productAmount)}`).join("; ")}
                            </td>
                            <td className="px-4 py-3 text-right font-bold">{formatGHS(record.totalAmount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <div className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-paper text-xs uppercase text-ink-soft"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Quantity</th><th className="px-4 py-3 text-right">Unit price</th><th className="px-4 py-3 text-right">Product amount</th><th className="px-4 py-3 text-right">Messages</th><th className="px-4 py-3 text-right">Actual sales</th></tr></thead>
                    <tbody className="divide-y divide-rule">
                      {report.breakdown.map(row => <tr key={row.id}><td className="px-4 py-3">{row.date}</td><td className="px-4 py-3">{row.productName}</td><td className="px-4 py-3 text-right">{row.quantitySold ?? "—"}</td><td className="px-4 py-3 text-right">{formatGHS(row.unitPrice)}</td><td className="px-4 py-3 text-right">{row.productAmount ? formatGHS(row.productAmount) : "—"}</td><td className="px-4 py-3 text-right">{row.messagesReceived}</td><td className="px-4 py-3 text-right">{row.actualSalesAmount ? formatGHS(row.actualSalesAmount) : "—"}</td></tr>)}
                      {report.breakdown.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-soft">No saved records in this period.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function TotalCard({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-rule bg-white px-4 py-4"><p className="text-xs text-ink-soft">{label}</p><p className="mt-1 text-xl font-bold text-ink">{value}</p></div>;
}

function DailyRecords({ activities }: { activities: FishingEquipmentActivity[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
      <div className="border-b border-rule p-5"><h2 className="text-lg font-semibold">Saved daily records</h2></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-paper text-xs uppercase text-ink-soft"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Quantity</th><th className="px-4 py-3 text-right">Messages</th><th className="px-4 py-3 text-right">Actual sales</th><th className="px-4 py-3 text-right">Product amount</th></tr></thead>
          <tbody className="divide-y divide-rule">
            {activities.map(row => <tr key={row.id}><td className="px-4 py-3">{row.activityDate}</td><td className="px-4 py-3">{row.productName}</td><td className="px-4 py-3 text-right">{row.quantitySold ?? "—"}</td><td className="px-4 py-3 text-right">{row.messagesReceived}</td><td className="px-4 py-3 text-right">{row.actualSalesAmount ? formatGHS(row.actualSalesAmount) : "—"}</td><td className="px-4 py-3 text-right">{row.productAmount ? formatGHS(row.productAmount) : "—"}</td></tr>)}
            {activities.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-soft">No saved records.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
