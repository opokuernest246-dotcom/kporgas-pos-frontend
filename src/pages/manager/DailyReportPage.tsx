import { useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { PageHeader, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch } from "../../types";
import { formatGHS } from "../../utils/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type R = Record<string, any>;
const money = (v: string | null | undefined) => (v == null ? "n/a" : formatGHS(v));
type Period = "week" | "month" | "year";
type PeriodSales = {
  period: Period;
  startDate: string;
  endDate: string;
  columns: { key: string; label: string }[];
  branches: { branchId: number; branchName: string; amounts: (string | null)[]; total: string }[];
  company: { amounts: (string | null)[]; total: string };
};

function moveWeek(date: string, direction: -1 | 1) {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + direction * 7);
  return next.toISOString().slice(0, 10);
}

export function DailyReportPage() {
  const toast = useToast();
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const [branchId, setBranchId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [salesAmount, setSalesAmount] = useState("");
  const [savingSales, setSavingSales] = useState(false);
  const [confirm, setConfirm] = useState<"close" | "reopen" | null>(null);
  useEffect(() => { if (!branchId && branches.data?.branches[0]) setBranchId(String(branches.data.branches[0].id)); }, [branches.data, branchId]);
  const { data: r, error, loading, reload } = useApi<R>("/reports/daily", { branchId, date }, !!branchId);
  const weeklyReport = useApi<PeriodSales>("/reports/daily-sales/period", { period: "week", date: reportDate }, !!reportDate);
  const monthlyReport = useApi<PeriodSales>("/reports/daily-sales/period", { period: "month", date: reportDate }, !!reportDate);
  const yearlyReport = useApi<PeriodSales>("/reports/daily-sales/period", { period: "year", date: reportDate }, !!reportDate);
  useEffect(() => { setSalesAmount(r?.manualSalesAmount ?? ""); }, [r?.branch?.id, r?.date, r?.manualSalesAmount]);

  const act = async (what: "close" | "reopen") => {
    try { await api.post(`/reports/daily/${what}`, { branchId: Number(branchId), date }); toast(what === "close" ? "Day closed and saved" : "Day reopened"); reload(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setConfirm(null);
  };
  const saveSales = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingSales(true);
    try {
      await api.post("/reports/daily/sales", { branchId: Number(branchId), date, amount: salesAmount });
      toast("Daily sales amount saved");
      reload();
      weeklyReport.reload();
      monthlyReport.reload();
      yearlyReport.reload();
    } catch (e) { toast(errorMessage(e), "error"); }
    finally { setSavingSales(false); }
  };
  const shiftWeek = (direction: -1 | 1) => setReportDate(current => moveWeek(current, direction));
  const yearTotalByBranch = new Map<number, string>();
  yearlyReport.data?.branches.forEach(branch => yearTotalByBranch.set(branch.branchId, branch.total));

  return (
    <div>
      <PageHeader title="Daily closing" />
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm">Branch<select className={`${inputCls} max-w-[12rem]`} value={branchId} onChange={e => { setBranchId(e.target.value); setSalesAmount(""); }}>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="text-sm">Date<input type="date" max={new Date().toISOString().slice(0, 10)} className={`${inputCls} max-w-[11rem]`} value={date} onChange={e => { setDate(e.target.value); setSalesAmount(""); }} /></label>
        {r && (r.closing?.status === "CLOSED"
          ? <button className={btnGhost} onClick={() => setConfirm("reopen")}>Reopen day</button>
          : <button className={btnPrimary} onClick={() => setConfirm("close")}>Close this day</button>)}
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !r && <p className="mt-4 text-sm" role="status">Loading…</p>}
      {r && (<>
        <p className="mt-3 text-sm">{r.branch.name} · {r.date} · <strong>{r.closing?.status === "CLOSED" ? `Closed ${new Date(r.closing.closedAt).toLocaleString("en-GH")}` : "Open"}</strong></p>

        <section className="mt-6 rounded-lg border border-rule bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Daily sales amount</h2>
          <p className="mt-1 text-sm text-ink-soft">Enter the full sales amount for this branch and date. You can save or correct past dates; future dates are not allowed. This is a separate sales report and does not change stock.</p>
          <form onSubmit={saveSales} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-sm">Amount (GHS)
              <input type="number" min="0" step="0.01" required className={`${inputCls} max-w-[14rem]`} value={salesAmount} onChange={e => setSalesAmount(e.target.value)} placeholder="0.00" />
            </label>
            <button type="submit" className={btnPrimary} disabled={!branchId || savingSales || loading}>{savingSales ? "Saving…" : "Save daily amount"}</button>
            {r.manualSalesAmount !== null && <span className="text-sm text-ink-soft">Saved: <strong>{money(r.manualSalesAmount)}</strong></span>}
          </form>
        </section>
      </>)}
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Weekly sales report</h2>
        <p className="mt-1 text-sm text-ink-soft">Weekly, monthly, and yearly totals are calculated from saved daily amounts. No separate period entries are added.</p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">Week containing<input type="date" required className={`${inputCls} max-w-[11rem]`} value={reportDate} onChange={e => setReportDate(e.target.value)} /></label>
          <button type="button" className={btnGhost} onClick={() => shiftWeek(-1)}>Previous week</button>
          <button type="button" className={btnGhost} onClick={() => shiftWeek(1)}>Next week</button>
        </div>
        {(weeklyReport.error || monthlyReport.error || yearlyReport.error) && <p role="alert" className="mt-3 text-danger">{weeklyReport.error || monthlyReport.error || yearlyReport.error}</p>}
        {(weeklyReport.loading || monthlyReport.loading || yearlyReport.loading) && <p role="status" className="mt-3 text-sm">Updating sales totals…</p>}
        {weeklyReport.data && !weeklyReport.loading && <>
          <p className="mb-3 mt-3 text-sm font-medium">{weeklyReport.data.startDate} – {weeklyReport.data.endDate}</p>
          <TableWrap><thead><tr><Th>Branch</Th>{weeklyReport.data.columns.map(column => <Th key={column.key}>{column.label}</Th>)}<Th>Week total</Th></tr></thead>
            <tbody>
              {weeklyReport.data.branches.map(branch => <tr key={branch.branchId}>
                <Td className="font-medium">{branch.branchName}</Td>
                {branch.amounts.map((amount, index) => <Td key={weeklyReport.data!.columns[index]?.key}>{amount === null ? "—" : money(amount)}</Td>)}
                <Td className="font-semibold">{money(branch.total)}</Td>
              </tr>)}
              <tr className="bg-paper font-semibold">
                <Td>All branches</Td>
                {weeklyReport.data.company.amounts.map((amount, index) => <Td key={weeklyReport.data!.columns[index]?.key}>{amount === null ? "—" : money(amount)}</Td>)}
                <Td>{money(weeklyReport.data.company.total)}</Td>
              </tr>
            </tbody>
          </TableWrap>
        </>}
        {monthlyReport.data && yearlyReport.data && !monthlyReport.loading && !yearlyReport.loading && <>
          <h3 className="mb-3 mt-8 text-lg font-semibold">Monthly and yearly totals</h3>
          <p className="mb-3 text-sm text-ink-soft">For the month and year containing {reportDate}.</p>
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <section className="rounded-lg border border-rule bg-white p-4 shadow-sm">
              <p className="text-sm text-ink-soft">Month total · {monthlyReport.data.startDate.slice(0, 7)}</p>
              <p className="mt-1 text-2xl font-bold">{money(monthlyReport.data.company.total)}</p>
            </section>
            <section className="rounded-lg border border-rule bg-white p-4 shadow-sm">
              <p className="text-sm text-ink-soft">Year total · {yearlyReport.data.startDate.slice(0, 4)}</p>
              <p className="mt-1 text-2xl font-bold">{money(yearlyReport.data.company.total)}</p>
            </section>
          </div>
          <TableWrap><thead><tr><Th>Branch</Th><Th>Month total</Th><Th>Year total</Th></tr></thead>
            <tbody>
              {monthlyReport.data.branches.map(branch => <tr key={branch.branchId}>
                <Td className="font-medium">{branch.branchName}</Td>
                <Td>{money(branch.total)}</Td>
                <Td>{money(yearTotalByBranch.get(branch.branchId))}</Td>
              </tr>)}
              <tr className="bg-paper font-semibold">
                <Td>All branches</Td>
                <Td>{money(monthlyReport.data.company.total)}</Td>
                <Td>{money(yearlyReport.data.company.total)}</Td>
              </tr>
            </tbody>
          </TableWrap>
        </>}
      </section>
      {confirm && <ConfirmDialog title={confirm === "close" ? "Close this day?" : "Reopen this day?"} confirmLabel={confirm === "close" ? "Close day" : "Reopen"} message={confirm === "close" ? "A snapshot of these figures is saved. You can reopen the day later if something needs fixing." : "The saved snapshot is kept but the day is marked open again."} onConfirm={() => act(confirm)} onCancel={() => setConfirm(null)} />}
    </div>
  );
}
