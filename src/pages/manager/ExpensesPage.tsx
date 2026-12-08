import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Modal } from "../../components/Modal";
import { ReasonDialog } from "../../components/ReasonDialog";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, Pager, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch, ExpenseRow, Paged } from "../../types";
import { downloadFile } from "../../utils/download";
import { formatGHS } from "../../utils/format";
import { expenseSchema, type ExpenseForm } from "../../validations/management";

const CATS = ["TRANSPORTATION", "ELECTRICITY", "RENT", "REPAIRS", "SALARIES", "MAINTENANCE", "MISCELLANEOUS"];
const label = (c: string) => c.charAt(0) + c.slice(1).toLowerCase();

function ExpenseModal({ expense, branches, onClose, onSaved }: { expense: ExpenseRow | null; branches: Branch[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ExpenseForm>({
    resolver: zodResolver(expenseSchema),
    defaultValues: { branchId: expense ? String(expense.branchId) : "", category: expense?.category ?? "", description: expense?.description ?? "", amount: expense?.amount ?? "",
      expenseDate: expense?.expenseDate ?? new Date().toISOString().slice(0, 10), reference: expense?.reference ?? "", notes: expense?.notes ?? "" },
  });
  const submit = async (v: ExpenseForm) => {
    try {
      if (expense) { const { branchId: _b, ...rest } = v; await api.patch(`/expenses/${expense.id}`, rest); }
      else await api.post("/expenses", { ...v, branchId: Number(v.branchId) });
      toast("Expense saved"); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={expense ? "Edit expense" : "Record expense"} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Branch" error={errors.branchId?.message}><select className={inputCls} disabled={!!expense} {...register("branchId")}><option value="">Choose…</option>{branches.filter(b => b.isActive).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="Category" error={errors.category?.message}><select className={inputCls} {...register("category")}><option value="">Choose…</option>{CATS.map(c => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
        <Field label="Description" error={errors.description?.message}><input className={inputCls} {...register("description")} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (GH₵)" error={errors.amount?.message}><input inputMode="decimal" className={inputCls} {...register("amount")} /></Field>
          <Field label="Date" error={errors.expenseDate?.message}><input type="date" className={inputCls} {...register("expenseDate")} /></Field>
        </div>
        <Field label="Reference / receipt no." error={errors.reference?.message}><input className={inputCls} {...register("reference")} /></Field>
        <Field label="Notes" error={errors.notes?.message}><input className={inputCls} {...register("notes")} /></Field>
        <div className="mt-5 flex justify-end gap-2"><button type="button" className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={isSubmitting}>Save expense</button></div>
      </form>
    </Modal>
  );
}

export function ExpensesPage() {
  const toast = useToast();
  const [branchId, setBranchId] = useState("");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ExpenseRow | "new" | null>(null);
  const [voiding, setVoiding] = useState<ExpenseRow | null>(null);
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const params = { branchId: branchId || undefined, category: category || undefined, from: from || undefined, to: to || undefined };
  const { data, error, loading, reload } = useApi<{ expenses: ExpenseRow[]; totalAmount: string; byCategory: { category: string; total: string }[] } & Paged>("/expenses", { ...params, page });
  const reset = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };
  const exp = (format: "xlsx" | "pdf") => downloadFile("/expenses/export", { ...params, format }, `expenses.${format}`).catch(e => toast(errorMessage(e), "error"));

  return (
    <div>
      <PageHeader title="Expenses" action={<button className={btnPrimary} onClick={() => setEditing("new")}>Record expense</button>} />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <select aria-label="Branch" className={`${inputCls} !mt-0 max-w-[11rem]`} value={branchId} onChange={e => reset(setBranchId)(e.target.value)}><option value="">All branches</option>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <select aria-label="Category" className={`${inputCls} !mt-0 max-w-[11rem]`} value={category} onChange={e => reset(setCategory)(e.target.value)}><option value="">All categories</option>{CATS.map(c => <option key={c} value={c}>{label(c)}</option>)}</select>
        <label className="text-sm">From <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={from} onChange={e => reset(setFrom)(e.target.value)} /></label>
        <label className="text-sm">To <input type="date" className={`${inputCls} !mt-0 inline-block w-auto`} value={to} onChange={e => reset(setTo)(e.target.value)} /></label>
        <span className="ml-auto flex gap-2"><button className={btnGhost} onClick={() => exp("xlsx")}>Excel</button><button className={btnGhost} onClick={() => exp("pdf")}>PDF</button></span>
      </div>
      {data && <p className="mt-3 text-lg">Total (voided excluded): <strong>{formatGHS(data.totalAmount)}</strong>
        <span className="ml-3 text-sm text-ink-soft">{data.byCategory.map(c => `${label(c.category)} ${formatGHS(c.total)}`).join(" · ")}</span></p>}
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>Date</Th><Th>Branch</Th><Th>Category</Th><Th>Description</Th><Th>Amount</Th><Th /></tr></thead>
          <tbody>
            {data.expenses.length === 0 && <tr><Td className="text-ink-soft">No expenses match.</Td><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.expenses.map(e => (
              <tr key={e.id} className={e.voided ? "opacity-50" : ""}>
                <Td className="whitespace-nowrap">{e.expenseDate}</Td><Td>{e.branchName}</Td><Td>{label(e.category)}</Td>
                <Td>{e.description}{e.reference && <span className="text-xs text-ink-soft"> · {e.reference}</span>}{e.voided && <div className="text-xs text-danger">Voided: {e.voidReason}</div>}</Td>
                <Td className={`font-semibold ${e.voided ? "line-through" : ""}`}>{formatGHS(e.amount)}</Td>
                <Td className="whitespace-nowrap text-right">{!e.voided && <><button className={btnGhost} onClick={() => setEditing(e)}>Edit</button>{" "}<button className={btnGhost} onClick={() => setVoiding(e)}>Void</button></>}</Td>
              </tr>))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
      {editing && <ExpenseModal expense={editing === "new" ? null : editing} branches={branches.data?.branches ?? []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {voiding && <ReasonDialog title="Void this expense?" confirmLabel="Void expense" onCancel={() => setVoiding(null)}
        onConfirm={async r => { try { await api.post(`/expenses/${voiding.id}/void`, { reason: r }); toast("Expense voided"); setVoiding(null); reload(); } catch (e) { toast(errorMessage(e), "error"); } }} />}
    </div>
  );
}
