import { useState, type FormEvent } from "react";
import { useToast } from "../../components/Toast";
import { btnPrimary, btnGhost, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { FishingEquipmentActivity, FishingEquipmentProduct, FishingEquipmentReport, Paged } from "../../types";
import { formatGHS } from "../../utils/format";

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

type Section = "catalogue" | "entries" | "cash" | "reports";

export function ExpensesPage() {
  const toast = useToast();
  const [section, setSection] = useState<Section>("catalogue");
  const [productName, setProductName] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [productSaving, setProductSaving] = useState(false);
  const products = useApi<{ products: FishingEquipmentProduct[] }>("/fishing-equipment/products");

  const [activityProductId, setActivityProductId] = useState("");
  const [activityDate, setActivityDate] = useState(today());
  const [quantitySold, setQuantitySold] = useState("");
  const [messagesReceived, setMessagesReceived] = useState("");
  const [actualSalesAmount, setActualSalesAmount] = useState("");
  const [activitySaving, setActivitySaving] = useState(false);
  const activities = useApi<{ activities: FishingEquipmentActivity[] } & Paged>("/fishing-equipment/activities", { page: 1, pageSize: 100 });

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [report, setReport] = useState<FishingEquipmentReport | null>(null);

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

  const tabs: { key: Section; label: string }[] = [
    { key: "catalogue", label: "Add Fishing Equipment Products" },
    { key: "entries", label: "Add Fishing Equipments" },
    { key: "cash", label: "Cash-in" },
    { key: "reports", label: "Date-Range Reports" },
  ];

  const activeProducts = products.data?.products.filter(product => product.isActive) ?? [];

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
            <div className="border-b border-rule p-5"><h2 className="text-lg font-semibold">Registered products</h2></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-sm">
                <thead className="bg-paper text-xs uppercase text-ink-soft"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3 text-right">Unit price</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-rule">
                  {products.data?.products.map(product => <tr key={product.id}><td className="px-4 py-3 font-medium">{product.name}</td><td className="px-4 py-3 text-right">{formatGHS(product.unitPrice)}</td><td className="px-4 py-3">{product.isActive ? "Active" : "Inactive"}</td><td className="px-4 py-3 text-right"><button type="button" className={btnGhost} onClick={() => toggleProduct(product)}>{product.isActive ? "Deactivate" : "Activate"}</button></td></tr>)}
                  {products.data?.products.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-ink-soft">No registered products.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {section === "entries" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Add Fishing Equipments</h2>
            <p className="mt-1 text-sm text-ink-soft">Select a registered product and add a valuation or activity record for any date up to today.</p>
            <form onSubmit={recordActivity} className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium sm:col-span-2">Registered product
                <select required className={inputCls} value={activityProductId} onChange={e => setActivityProductId(e.target.value)}>
                  <option value="">Choose a product</option>
                  {activeProducts.map(product => <option key={product.id} value={product.id}>{product.name} — {formatGHS(product.unitPrice)}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium">Date
                <input required type="date" max={today()} className={inputCls} value={activityDate} onChange={e => setActivityDate(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Quantity sold (optional)
                <input type="number" min="0" step="1" className={inputCls} value={quantitySold} onChange={e => setQuantitySold(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Daily messages received
                <input required type="number" min="0" step="1" className={inputCls} value={messagesReceived} onChange={e => setMessagesReceived(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Actual sales amount (optional, GH₵)
                <input type="number" min="0" step="0.01" className={inputCls} value={actualSalesAmount} onChange={e => setActualSalesAmount(e.target.value)} />
              </label>
              <div className="sm:col-span-2"><button className={btnPrimary} disabled={activitySaving || activeProducts.length === 0}>{activitySaving ? "Saving…" : "Save record"}</button></div>
            </form>
          </section>
          <DailyRecords activities={activities.data?.activities ?? []} />
        </div>
      )}

      {section === "cash" && (
        <div className="grid gap-6">
          <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Cash-in – Daily Figures</h2>
            <p className="mt-1 text-sm text-ink-soft">Record actual sales amounts and messages separately. Messages are not treated as money.</p>
            <form onSubmit={recordActivity} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block text-sm font-medium">Registered product
                <select required className={inputCls} value={activityProductId} onChange={e => setActivityProductId(e.target.value)}>
                  <option value="">Choose a product</option>
                  {activeProducts.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium">Date
                <input required type="date" max={today()} className={inputCls} value={activityDate} onChange={e => setActivityDate(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Quantity sold (optional)
                <input type="number" min="0" step="1" className={inputCls} value={quantitySold} onChange={e => setQuantitySold(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Messages received
                <input required type="number" min="0" step="1" className={inputCls} value={messagesReceived} onChange={e => setMessagesReceived(e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Actual sales amount (GH₵)
                <input type="number" min="0" step="0.01" className={inputCls} value={actualSalesAmount} onChange={e => setActualSalesAmount(e.target.value)} />
              </label>
              <div className="sm:col-span-2 lg:col-span-5"><button className={btnPrimary} disabled={activitySaving || activeProducts.length === 0}>{activitySaving ? "Saving…" : "Save daily figures"}</button></div>
            </form>
          </section>
          <DailyRecords activities={activities.data?.activities ?? []} />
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
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <TotalCard label="Quantity sold" value={String(report.totals.quantitySold)} />
                <TotalCard label="Actual sales amount" value={formatGHS(report.totals.actualSalesAmount)} />
                <TotalCard label="Messages received" value={String(report.totals.messagesReceived)} />
                <TotalCard label="Daily record count" value={String(report.totals.recordCount)} />
                <TotalCard label="Overall product valuation" value={formatGHS(report.totals.totalProductValue)} />
              </div>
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
