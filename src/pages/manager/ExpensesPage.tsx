import { useState, type FormEvent } from "react";
import { useToast } from "../../components/Toast";
import { Pager, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { CapitalOperation, Paged } from "../../types";
import { formatGHS } from "../../utils/format";

type OperationForm = {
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
  const [step, setStep] = useState<1 | 2>(1);
  const [formError, setFormError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const params = {
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize: 20,
  };
  const operations = useApi<{ operations: CapitalOperation[] } & Paged>("/capital-tracking", params);

  const updateForm = (key: keyof OperationForm, value: string) => {
    setForm(current => ({ ...current, [key]: value }));
    setFormError("");
  };

  const continueToNewLoad = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (form.periodEnd < form.periodStart) {
      setFormError("The period end must be on or after the period start.");
      return;
    }
    setStep(2);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await api.post("/capital-tracking", form);
      toast("Capital operation added");
      setForm(current => ({ ...emptyForm(), periodStart: current.periodStart, periodEnd: current.periodEnd }));
      setStep(1);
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

  const newCapitalCents = Math.round(Number(form.oldCapital || 0) * 100)
    - Math.round(Number(form.cashIn || 0) * 100)
    - Math.round(Number(form.expenses || 0) * 100);
  const actualCapitalCents = newCapitalCents + Math.round(Number(form.newLoad || 0) * 100);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf">Capital & inventory</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-3xl">Fishing Equipment</h1>
        <p className="mt-2 text-sm text-ink-soft">Record your capital figures in two steps. The system calculates New capital and Actual capital automatically.</p>
      </header>

      <section className="rounded-2xl border border-rule bg-white p-5 shadow-sm md:p-6">
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-leaf">Step {step} of 2</p>
          <h2 className="mt-1 text-lg font-semibold text-ink">{step === 1 ? "Calculate new capital" : "Calculate actual capital"}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {step === 1
              ? "Enter old capital, cash in, and expenses. New capital is calculated when you continue."
              : "Enter New load. It will be added to the calculated New capital."}
          </p>
        </div>
        {step === 1 ? (
          <form onSubmit={continueToNewLoad}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-sm font-medium text-ink">
                Period from
                <input required type="date" className={inputCls} value={form.periodStart} onChange={event => updateForm("periodStart", event.target.value)} />
              </label>
              <label className="block text-sm font-medium text-ink">
                Period to
                <input required type="date" min={form.periodStart} className={inputCls} value={form.periodEnd} onChange={event => updateForm("periodEnd", event.target.value)} />
              </label>
              {amountFields.filter(field => field.key !== "newLoad").map(field => (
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
            {formError && <p role="alert" className="mt-3 text-sm text-danger">{formError}</p>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
              <p className="text-xs text-ink-soft">New capital = Old capital − Cash in − Expenses</p>
              <button type="submit" className={btnPrimary}>Calculate new capital</button>
            </div>
          </form>
        ) : (
          <form onSubmit={submit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border-l-4 border-leaf bg-paper px-4 py-3">
                <p className="text-sm text-ink-soft">New capital (calculated)</p>
                <p className="mt-1 text-xl font-bold text-ink">{formatGHS(newCapitalCents / 100)}</p>
              </div>
              <label className="block text-sm font-medium text-ink">
                New load (GH₵)
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  className={inputCls}
                  value={form.newLoad}
                  onChange={event => updateForm("newLoad", event.target.value)}
                />
              </label>
              <div className="rounded-lg border-l-4 border-marigold bg-paper px-4 py-3 sm:col-span-2">
                <p className="text-sm text-ink-soft">Actual capital (calculated)</p>
                <p className="mt-1 text-2xl font-bold text-leaf">{formatGHS(actualCapitalCents / 100)}</p>
              </div>
            </div>
            {formError && <p role="alert" className="mt-3 text-sm text-danger">{formError}</p>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
              <button type="button" className="rounded border border-rule bg-white px-4 py-2 text-sm font-medium hover:bg-paper"
                disabled={saving} onClick={() => setStep(1)}>Back to Step 1</button>
              <button type="submit" className={btnPrimary} disabled={saving}>
                {saving ? "Saving record…" : "Save capital record"}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-rule bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-rule p-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink">Capital operations</h2>
            <p className="mt-1 text-sm text-ink-soft">Saved personal capital records, newest first.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
                  {operations.data.operations.map(operation => (
                    <tr key={operation.id} className="transition-colors hover:bg-paper/70">
                      <td className="whitespace-nowrap px-4 py-3 text-ink">{operation.periodStart === operation.periodEnd ? operation.periodStart : `${operation.periodStart} – ${operation.periodEnd}`}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.oldCapital)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.cashIn)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.expenses)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatGHS(operation.newCapital)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatGHS(operation.newLoad)}</td>
                      <td className="px-4 py-3 text-right font-bold text-leaf tabular-nums">{formatGHS(operation.actualCapital)}</td>
                    </tr>
                  ))}
                  {operations.data.operations.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-ink-soft">No capital records yet. Complete both steps to save the first record.</td></tr>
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
