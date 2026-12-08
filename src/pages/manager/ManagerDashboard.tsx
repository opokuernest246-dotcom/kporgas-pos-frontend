import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "react-router-dom";
import { METHOD_LABEL } from "../../components/SalesList";
import { TRANSFER_STATUS } from "../../components/TransferDetail";
import { useApi } from "../../hooks/useApi";
import { formatGHS } from "../../utils/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type R = Record<string, any>;
const COLORS = ["#1F6F5C", "#E3A008", "#13302A", "#B3261E", "#6B8F86"];
const money = (v: string | null | undefined) => (v == null ? "n/a" : formatGHS(v));

export function ManagerDashboard() {
  const { data: d, error, loading } = useApi<R>("/reports/dashboard");
  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (loading || !d) return <p role="status" className="text-sm text-ink-soft">Loading…</p>;

  const card = (label: string, value: string | number, accent = "border-leaf", to?: string) => {
    const inner = <><dt className="text-sm text-ink-soft">{label}</dt><dd className="text-2xl font-bold">{value}</dd></>;
    const cls = `border-l-4 ${accent} bg-white px-4 py-3`;
    return to ? <Link key={label} to={to} className={cls}>{inner}</Link> : <div key={label} className={cls}>{inner}</div>;
  };
  const a = d.alerts;

  return (
    <div>
      <h1 className="text-2xl font-semibold">Company overview</h1>
      {(a.lowStock > 0 || a.outOfStock > 0 || a.pendingTransfers > 0 || a.discrepancies > 0) && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm" aria-label="Alerts">
          {a.outOfStock > 0 && <li><Link className="rounded bg-danger/10 px-3 py-1 text-danger" to="/manager/inventory?status=out">{a.outOfStock} out of stock</Link></li>}
          {a.lowStock > 0 && <li><Link className="rounded bg-marigold/20 px-3 py-1" to="/manager/inventory?status=low">{a.lowStock} low on stock</Link></li>}
          {a.pendingTransfers > 0 && <li><Link className="rounded bg-marigold/20 px-3 py-1" to="/manager/transfers">{a.pendingTransfers} transfer(s) waiting approval</Link></li>}
          {a.discrepancies > 0 && <li><Link className="rounded bg-danger/10 px-3 py-1 text-danger" to="/manager/transfers">{a.discrepancies} transfer discrepancy</Link></li>}
        </ul>)}

      <dl className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {card("Sales today (excl. tax)", money(d.today.revenue), "border-marigold", "/manager/sales")}
        {card("Transactions today", d.today.transactions)}
        {card("Sales this month", money(d.month.revenue))}
        {card("Estimated profit today", money(d.today.estimatedNetProfit), "border-marigold", "/manager/reports")}
        {card("Expenses today", money(d.today.expenses), "border-leaf", "/manager/expenses")}
        {card("Estimated profit this month", money(d.month.estimatedNetProfit))}
        {card("Units in company stock", d.inventory.companyUnits)}
        {card("Stock in transit (units)", d.transfers.stockInTransitUnits, "border-marigold", "/manager/transfers")}
        {card("Branches", d.totals.branches)}{card("Sellers", d.totals.sellers)}{card("Products", d.totals.products)}
        {card("Best branch (month)", d.bestBranch ? d.bestBranch.name : "—")}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section aria-label="Sales last 7 days" className="border border-rule bg-white p-3"><h2 className="text-sm font-semibold">Revenue, last 7 days</h2>
          <div className="h-52"><ResponsiveContainer><LineChart data={d.last7Days.map((x: R) => ({ ...x, revenue: Number(x.revenue) }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Line type="monotone" dataKey="revenue" stroke="#1F6F5C" strokeWidth={2} /></LineChart></ResponsiveContainer></div></section>
        <section aria-label="Branch performance" className="border border-rule bg-white p-3"><h2 className="text-sm font-semibold">Branch performance this month</h2>
          <div className="h-52"><ResponsiveContainer><BarChart data={d.branchesMonth.map((b: R) => ({ name: b.branchName, revenue: Number(b.revenue), expenses: Number(b.expenses ?? 0) }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Legend /><Bar dataKey="revenue" fill="#E3A008" /><Bar dataKey="expenses" fill="#B3261E" /></BarChart></ResponsiveContainer></div></section>
        <section aria-label="Payment methods" className="border border-rule bg-white p-3"><h2 className="text-sm font-semibold">Payment methods this month</h2>
          <div className="h-52"><ResponsiveContainer><PieChart><Pie data={d.paymentMethodsMonth.map((m: R) => ({ name: METHOD_LABEL[m.method], value: Number(m.amount) }))} dataKey="value" nameKey="name" outerRadius={70} label>
            {d.paymentMethodsMonth.map((_: R, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Legend /><Tooltip /></PieChart></ResponsiveContainer></div></section>
        <section aria-label="Best sellers" className="border border-rule bg-white p-3"><h2 className="text-sm font-semibold">Best-selling products this month</h2>
          <ol className="mt-2 space-y-1 text-sm">{d.topProductsMonth.slice(0, 6).map((p: R, i: number) => <li key={p.productId} className="flex justify-between"><span>{i + 1}. {p.name}</span><span className="text-ink-soft">{p.units} units · {money(p.revenue)}</span></li>)}
            {d.topProductsMonth.length === 0 && <li className="text-ink-soft">No sales yet this month.</li>}</ol>
          <h2 className="mt-4 text-sm font-semibold">Seller performance this month</h2>
          <ol className="mt-2 space-y-1 text-sm">{d.sellersMonth.slice(0, 5).map((s: R) => <li key={s.sellerId} className="flex justify-between"><span>{s.name}</span><span className="text-ink-soft">{s.transactions} sales · {money(s.revenue)}</span></li>)}</ol></section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="border border-rule bg-white p-3"><h2 className="text-sm font-semibold">Recent transactions</h2>
          <ul className="mt-2 space-y-1 text-sm">{d.recent.sales.map((s: R) => <li key={s.id} className="flex justify-between"><span>{s.saleNumber}<span className="block text-xs text-ink-soft">{s.branch} · {s.seller}</span></span><span className="font-medium">{money(s.total)}</span></li>)}
            {d.recent.sales.length === 0 && <li className="text-ink-soft">None yet.</li>}</ul></section>
        <section className="border border-rule bg-white p-3"><h2 className="text-sm font-semibold">Recent stock movements</h2>
          <ul className="mt-2 space-y-1 text-sm">{d.recent.movements.map((m: R) => <li key={m.id} className="flex justify-between"><span>{m.product}<span className="block text-xs text-ink-soft">{m.branch} · {m.type.toLowerCase().replace(/_/g, " ")}</span></span><span className={m.change < 0 ? "text-danger" : "text-leaf-dark"}>{m.change > 0 ? `+${m.change}` : m.change}</span></li>)}</ul></section>
        <section className="border border-rule bg-white p-3"><h2 className="text-sm font-semibold">Recent transfers</h2>
          <ul className="mt-2 space-y-1 text-sm">{d.recent.transfers.map((t: R) => <li key={t.id}>{t.reference}<span className="block text-xs text-ink-soft">{t.from} → {t.to} · {TRANSFER_STATUS[t.status]}</span></li>)}
            {d.recent.transfers.length === 0 && <li className="text-ink-soft">None yet.</li>}</ul></section>
      </div>
    </div>
  );
}
