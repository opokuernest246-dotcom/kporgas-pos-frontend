import { useState, type FormEvent } from "react";
import { useToast } from "../../components/Toast";
import { Pager, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch, CapitalOperation, Paged } from "../../types";
import { formatGHS } from "../../utils/format";

type OperationForm = {
  branchId: string;
  periodStart: string;
  periodEnd: string;
  oldCapital: string;
  cashIn: string;
  newLoad: string;
  expenses: string;
};

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const emptyForm = (): OperationForm => ({
  branchId: "",
  periodStart: today(),
  periodEnd: today(),
  oldCapital: "",
  cashIn: "",
  newLoad: "",
  expenses: "",
});

const amountFields: { key: "oldCapital" | "cashIn" | "newLoad" | "expenses"; label: string }[] = [
  { key: "oldCapital", label: "Old goods capital" },
  { key: "cashIn", label: "Cash in" },
  { key: "newLoad", label: "New In (new load)" },
  { key: "expenses", label: "Expenses" },
];

export function ExpensesPage() {
  const toast = useToast();
  const [form, setForm] = useState<OperationForm>(emptyForm);
  const [formError, setFormError] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const params = {
    branchId: branchFilter || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize: 20,
  };
  const operations = useApi<{ operations: CapitalOperation[] } & Paged>("/capital-tracking", params);

  const updateForm = (key: keyof OperationForm, value: string) => {
    setForm(current => ({ ...current, [key]: value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (form.periodEnd < form.periodStart) {
      setFormError("The period end must be on or after the period start.");
      return;
    }

    setSaving(true);
    try {
      await api.post("/capital-tracking", { ...form, branchId: Number(form.branchId) });
      toast("Capital operation added");
      setForm(current => ({
        ...emptyForm(),
        branchId: current.branchId,
        periodStart: current.periodStart,
        periodEnd: current.periodEnd,
      }));
      setPage(1);
      operations.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  const setFilter = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf">Capital & inventory</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-3xl">Fishing Equipment</h1>
        <p className="mt-2 text-sm text-ink-soft">Record capital movement for a branch and date range. Calculated totals update automatically.</p>
      </header>

      <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm md:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-ink">New In</h2>
          <p className="mt-1 text-sm text-ink-soft">Enter the operation inputs. New capital and actual capital are calculated for you.</p>
        </div>
        <form onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm font-medium text-ink">
              Branch
              <select required className={inputCls} value={form.branchId} onChange={event => updateForm("branchId", event.target.value)}>
                <option value="">Choose a branch</option>
                {branches.data?.branches.filter(branch => branch.isActive).map(branch => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-ink">
              Period from
              <input required type="date" className={inputCls} value={form.periodStart} onChange={event => updateForm("periodStart", event.target.value)} />
            </label>
            <label className="block text-sm font-medium text-ink">
              Period to
              <input required type="date" min={form.periodStart} className={inputCls} value={form.periodEnd} onChange={event => updateForm("periodEnd", event.target.value)} />
            </label>
            {amountFields.map(field => (
              <label key={field.key} className="block text-sm font-medium text-ink">
                {field.label} (GH₵)
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  className={inputCls}
                  value={form[field.key]}
                  onChange={event => updateForm(field.key, event.target.value)}
                />
              </label>
            ))}
          </div>
          {branches.error && <p role="alert" className="mt-3 text-sm text-danger">{branches.error}</p>}
          {formError && <p role="alert" className="mt-3 text-sm text-danger">{formError}</p>}
          <div className="mt-5 flex flex-col gap-3 border-t border-rule pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ink-soft">New capital = old goods capital − cash in − expenses · Actual capital = new capital + New In</p>
            <button type="submit" className={btnPrimary} disabled={saving || !branches.data?.branches.length}>
              {saving ? "Saving…" : "Add operation"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-rule p-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink">Capital operations</h2>
            <p className="mt-1 text-sm text-ink-soft">Browse saved figures by branch and period.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <select aria-label="Filter by branch" className={`${inputCls} !mt-0`} value={branchFilter} onChange={event => setFilter(setBranchFilter, event.target.value)}>
              <option value="">All branches</option>
              {branches.data?.branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
            <label className="text-xs font-medium text-ink-soft">
              From
              <input aria-label="Filter from date" type="date" className={`${inputCls} !mt-1`} value={from} onChange={event => setFilter(setFrom, event.target.value)} />
            </label>
            <label className="text-xs font-medium text-ink-soft">
              To
              <input aria-label="Filter to date" type="date" className={`${inputCls} !mt-1`} value={to} onChange={event => setFilter(setTo, event.target.value)} />
            </label>
          </div>
        </div>

        {operations.error && <p role="alert" className="m-5 rounded-lg bg-danger/5 px-4 py-3 text-sm text-danger">{operations.error}</p>}
        {operations.loading && !operations.data && <p className="p-5 text-sm text-ink-soft" role="status">Loading capital operations…</p>}
        {operations.data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-paper text-xs uppercase tracking-wide text-ink-soft">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Period</th>
                    <th className="px-4 py-3 font-semibold">Branch</th>
                    <th className="px-4 py-3 text-right font-semibold">Old goods capital</th>
                    <th className="px-4 py-3 text-right font-semibold">Cash in</th>
                    <th className="px-4 py-3 text-right font-semibold">New In</th>
                    <th className="px-4 py-3 text-right font-semibold">Expenses</th>
                    <th className="px-4 py-3 text-right font-semibold">New capital</th>
                    <th className="px-4 py-3 text-right font-semibold">Actual capital</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {operations.data.operations.map(operation => (
                    <tr key={operation.id} className="transition-colors hover:bg-paper/70">
                      <td className="whitespace-nowrap px-4 py-3 text-ink">{operation.periodStart === operation.periodEnd ? operation.periodStart : `${operation.periodStart} – ${operation.periodEnd}`}</td>
                      <td className="px-4 py-3 font-medium text-ink">{operation.branchName}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.oldCapital)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.cashIn)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.newLoad)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.expenses)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatGHS(operation.newCapital)}</td>
                      <td className="px-4 py-3 text-right font-bold text-leaf tabular-nums">{formatGHS(operation.actualCapital)}</td>
                    </tr>
                  ))}
                  {operations.data.operations.length === 0 && (
                    <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-ink-soft">No capital operations match these filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-5 pb-4">
              <Pager meta={operations.data} onPage={setPage} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
