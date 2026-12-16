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

function movePeriod(date: string, period: Period, direction: -1 | 1) {
  const next = new Date(`${date}T00:00:00.000Z`);
  if (period === "week") next.setUTCDate(next.getUTCDate() + direction * 7);
  else if (period === "month") {
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + direction);
  } else {
    next.setUTCMonth(0, 1);
    next.setUTCFullYear(next.getUTCFullYear() + direction);
  }
  return next.toISOString().slice(0, 10);
}

export function DailyReportPage() {
  const toast = useToast();
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const [branchId, setBranchId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reportPeriod, setReportPeriod] = useState<Period>("week");
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [salesAmount, setSalesAmount] = useState("");
  const [savingSales, setSavingSales] = useState(false);
  const [confirm, setConfirm] = useState<"close" | "reopen" | null>(null);
  useEffect(() => { if (!branchId && branches.data?.branches[0]) setBranchId(String(branches.data.branches[0].id)); }, [branches.data, branchId]);
  const { data: r, error, loading, reload } = useApi<R>("/reports/daily", { branchId, date }, !!branchId);
  const periodReport = useApi<PeriodSales>("/reports/daily-sales/period", { period: reportPeriod, date: reportDate }, !!reportDate);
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
      periodReport.reload();
    } catch (e) { toast(errorMessage(e), "error"); }
    finally { setSavingSales(false); }
  };
  const shiftPeriod = (direction: -1 | 1) => setReportDate(current => movePeriod(current, reportPeriod, direction));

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
        <h2 className="text-lg font-semibold">Sales totals</h2>
        <p className="mt-1 text-sm text-ink-soft">Totals are calculated from the saved daily amounts for each branch. No separate period entries are added.</p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">Period<select className={`${inputCls} max-w-[10rem]`} value={reportPeriod} onChange={e => {
            const value = e.target.value;
            if (value === "week" || value === "month" || value === "year") setReportPeriod(value);
          }}>
            <option value="week">Week</option><option value="month">Month</option><option value="year">Year</option>
          </select></label>
          <label className="text-sm">Report date<input type="date" required className={`${inputCls} max-w-[11rem]`} value={reportDate} onChange={e => setReportDate(e.target.value)} /></label>
          <button type="button" className={btnGhost} onClick={() => shiftPeriod(-1)}>Previous {reportPeriod}</button>
          <button type="button" className={btnGhost} onClick={() => shiftPeriod(1)}>Next {reportPeriod}</button>
        </div>
        {periodReport.error && <p role="alert" className="mt-3 text-danger">{periodReport.error}</p>}
        {periodReport.loading && !periodReport.data && <p role="status" className="mt-3 text-sm">Loading {reportPeriod} totals…</p>}
        {periodReport.data && <>
          <p className="mb-3 mt-3 text-sm font-medium">{periodReport.data.startDate} – {periodReport.data.endDate}</p>
          <TableWrap><thead><tr><Th>Branch</Th>{periodReport.data.columns.map(column => <Th key={column.key}>{column.label}</Th>)}<Th>Period total</Th></tr></thead>
            <tbody>
              {periodReport.data.branches.map(branch => <tr key={branch.branchId}>
                <Td className="font-medium">{branch.branchName}</Td>
                {branch.amounts.map((amount, index) => <Td key={periodReport.data!.columns[index]?.key}>{amount === null ? "—" : money(amount)}</Td>)}
                <Td className="font-semibold">{money(branch.total)}</Td>
              </tr>)}
              <tr className="bg-paper font-semibold">
                <Td>All branches</Td>
                {periodReport.data.company.amounts.map((amount, index) => <Td key={periodReport.data!.columns[index]?.key}>{amount === null ? "—" : money(amount)}</Td>)}
                <Td>{money(periodReport.data.company.total)}</Td>
              </tr>
            </tbody>
          </TableWrap>
        </>}
      </section>
      {confirm && <ConfirmDialog title={confirm === "close" ? "Close this day?" : "Reopen this day?"} confirmLabel={confirm === "close" ? "Close day" : "Reopen"} message={confirm === "close" ? "A snapshot of these figures is saved. You can reopen the day later if something needs fixing." : "The saved snapshot is kept but the day is marked open again."} onConfirm={() => act(confirm)} onCancel={() => setConfirm(null)} />}
    </div>
  );
}
