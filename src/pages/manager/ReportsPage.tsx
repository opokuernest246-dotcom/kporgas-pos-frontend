import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useToast } from "../../components/Toast";
import { PageHeader, TableWrap, Td, Th, btnGhost, inputCls } from "../../components/ui";
import { METHOD_LABEL } from "../../components/SalesList";
import { useApi } from "../../hooks/useApi";
import { errorMessage } from "../../services/api";
import type { Branch, Category, Product, UserRow } from "../../types";
import { downloadFile } from "../../utils/download";
import { formatGHS } from "../../utils/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type R = Record<string, any>;
const COLORS = ["#1F6F5C", "#E3A008", "#13302A", "#B3261E", "#6B8F86"];
const monthStart = () => `${new Date().toISOString().slice(0, 8)}01`;
const today = () => new Date().toISOString().slice(0, 10);
const money = (v: string | null | undefined) => (v == null ? "n/a" : formatGHS(v));

export function ReportsPage() {
  const toast = useToast();
  const [f, setF] = useState({ from: monthStart(), to: today(), branchId: "", sellerId: "", categoryId: "", productId: "", paymentMethod: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(s => ({ ...s, [k]: e.target.value }));
  const params = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v || undefined]));
  const { data, error, loading } = useApi<R>("/reports/company", params);
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const sellers = useApi<{ users: UserRow[] }>("/users", { role: "SELLER", pageSize: 100 });
  const cats = useApi<{ categories: Category[] }>("/categories");
  const prods = useApi<{ products: Product[] }>("/products", { pageSize: 100 });
  const exp = (format: "xlsx" | "pdf") => downloadFile("/reports/company/export", { ...params, format }, `company-report.${format}`).catch(e => toast(errorMessage(e), "error"));

  const t = data?.totals ?? {};
  const cards: [string, string][] = data ? (data.itemLevel
    ? [["Units sold", String(t.units)], ["Revenue (lines)", money(t.revenue)], ["Cost of goods", money(t.cogs)], ["Gross profit", money(t.grossProfit)]]
    : [["Transactions", String(t.transactions)], ["Revenue (excl. tax)", money(t.revenue)], ["Cost of goods sold", money(t.cogs)], ["Gross profit", money(t.grossProfit)],
       ["Expenses", money(t.expenses)], ["Estimated net profit", money(t.estimatedNetProfit)], ["Refunds", money(t.refunds)], ["Discounts given", money(t.discounts)], ["Tax collected", money(t.taxesCollected)]]) : [];

  return (
    <div>
      <PageHeader title="Reports" action={<span className="flex gap-2"><button className={btnGhost} onClick={() => exp("xlsx")}>Excel</button><button className={btnGhost} onClick={() => exp("pdf")}>PDF</button></span>} />
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <label className="text-sm">From<input type="date" className={inputCls} value={f.from} onChange={set("from")} /></label>
        <label className="text-sm">To<input type="date" className={inputCls} value={f.to} onChange={set("to")} /></label>
        <label className="text-sm">Branch<select className={inputCls} value={f.branchId} onChange={set("branchId")}><option value="">All</option>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="text-sm">Seller<select className={inputCls} value={f.sellerId} onChange={set("sellerId")}><option value="">All</option>{sellers.data?.users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label className="text-sm">Category<select className={inputCls} value={f.categoryId} onChange={set("categoryId")}><option value="">All</option>{cats.data?.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="text-sm">Product<select className={inputCls} value={f.productId} onChange={set("productId")}><option value="">All</option>{prods.data?.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="text-sm">Tender type<select className={inputCls} value={f.paymentMethod} onChange={set("paymentMethod")}><option value="">All</option>{Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data && <p className="mt-4 text-sm" role="status">Loading…</p>}
      {data && (<>
        {data.notes.map((n: string) => <p key={n} className="mt-3 rounded bg-marigold/20 px-3 py-2 text-sm">{n}</p>)}
        <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">{cards.map(([l, v]) => <div key={l} className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">{l}</dt><dd className="text-xl font-bold">{v}</dd></div>)}</dl>
        <p className="mt-1 text-xs text-ink-soft">Revenue excludes tax and is net of refunds. Net profit is an estimate: it only knows the expenses you recorded. Transfers are never counted as sales or expenses.</p>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section aria-label="Revenue by day" className="bg-white border border-rule p-3"><h2 className="text-sm font-semibold">Revenue by day</h2>
            <div className="h-56"><ResponsiveContainer><LineChart data={data.byDay.map((d: R) => ({ ...d, revenue: Number(d.revenue) }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Line type="monotone" dataKey="revenue" stroke="#1F6F5C" strokeWidth={2} /></LineChart></ResponsiveContainer></div></section>
          <section aria-label="Revenue by branch" className="bg-white border border-rule p-3"><h2 className="text-sm font-semibold">Revenue by branch</h2>
            <div className="h-56"><ResponsiveContainer><BarChart data={data.byBranch.map((b: R) => ({ name: b.branchName, revenue: Number(b.revenue) }))}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Bar dataKey="revenue" fill="#E3A008" /></BarChart></ResponsiveContainer></div></section>
          <section aria-label="Tender methods" className="bg-white border border-rule p-3"><h2 className="text-sm font-semibold">Tender methods</h2>
            <div className="h-56"><ResponsiveContainer><PieChart><Pie data={data.byPaymentMethod.map((m: R) => ({ name: METHOD_LABEL[m.method], value: Number(m.amount) }))} dataKey="value" nameKey="name" outerRadius={80} label>
              {data.byPaymentMethod.map((_: R, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Legend /><Tooltip /></PieChart></ResponsiveContainer></div></section>
          <section aria-label="Best selling products" className="bg-white border border-rule p-3"><h2 className="text-sm font-semibold">Best-selling products (units)</h2>
            <div className="h-56"><ResponsiveContainer><BarChart layout="vertical" data={data.topProducts}><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" tick={{ fontSize: 10 }} /><YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 10 }} /><Tooltip /><Bar dataKey="units" fill="#1F6F5C" /></BarChart></ResponsiveContainer></div></section>
        </div>

        <h2 className="mt-8 text-lg font-semibold">By branch{data.bestBranch && <span className="ml-2 text-sm font-normal text-ink-soft">Best: {data.bestBranch.name}</span>}</h2>
        <TableWrap><thead><tr><Th>Branch</Th>{!data.itemLevel && <Th>Sales</Th>}<Th>Revenue</Th><Th>COGS</Th><Th>Gross profit</Th>{!data.itemLevel && <Th>Expenses</Th>}{!data.itemLevel && <Th>Est. net</Th>}</tr></thead>
          <tbody>{data.byBranch.map((b: R) => <tr key={b.branchId}><Td>{b.branchName}</Td>{!data.itemLevel && <Td>{b.transactions}</Td>}<Td>{money(b.revenue)}</Td><Td>{money(b.cogs)}</Td><Td>{money(b.grossProfit)}</Td>{!data.itemLevel && <Td>{money(b.expenses)}</Td>}{!data.itemLevel && <Td className="font-semibold">{money(b.estimatedNetProfit)}</Td>}</tr>)}</tbody></TableWrap>

        <h2 className="mt-8 text-lg font-semibold">Sellers</h2>
        <TableWrap><thead><tr><Th>Seller</Th><Th>Transactions</Th><Th>Revenue</Th></tr></thead><tbody>{data.sellers.map((s: R) => <tr key={s.sellerId}><Td>{s.name}</Td><Td>{s.transactions}</Td><Td>{money(s.revenue)}</Td></tr>)}{data.sellers.length === 0 && <tr><Td className="text-ink-soft">No sales in this period.</Td><Td /><Td /></tr>}</tbody></TableWrap>

        <h2 className="mt-8 text-lg font-semibold">Stock position now</h2>
        <p className="text-sm text-ink-soft">Company stock = branch stock + damaged + goods in transit ({data.inventory.inTransitUnits} units, counted once). Total: <strong>{data.inventory.companyUnits}</strong> units. Low stock: {data.inventory.lowStock}, out of stock: {data.inventory.outOfStock}.</p>
        <TableWrap><thead><tr><Th>Branch</Th><Th>Units</Th><Th>Damaged</Th><Th>Value at cost</Th><Th>Low</Th><Th>Out</Th></tr></thead>
          <tbody>{data.inventory.branches.map((b: R) => <tr key={b.branchId}><Td>{b.branchName}</Td><Td>{b.units}</Td><Td>{b.damaged}</Td><Td>{money(b.value)}</Td><Td>{b.lowStock}</Td><Td>{b.outOfStock}</Td></tr>)}</tbody></TableWrap>

        <h2 className="mt-8 text-lg font-semibold">Transfers in this period</h2>
        <p className="text-sm text-ink-soft">Requested {data.transfers.requested} · waiting approval {data.transfers.pendingApproval} · in transit {data.transfers.inTransit} · received {data.transfers.received} · discrepancies {data.transfers.discrepancies} ({data.transfers.writtenOffUnits} units written off) · outstanding {data.transfers.outstanding}</p>
      </>)}
    </div>
  );
}
