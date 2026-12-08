import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { Modal } from "../../components/Modal";
import { TRANSFER_STATUS, TransferDetail } from "../../components/TransferDetail";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, Pager, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch, Paged, Product, Transfer } from "../../types";
import { transferSchema, type TransferForm } from "../../validations/management";

function NewTransfer({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const products = useApi<{ products: Product[] }>("/products", { status: "active", pageSize: 100 });
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<TransferForm>({
    resolver: zodResolver(transferSchema), defaultValues: { fromBranchId: "", toBranchId: "", reason: "", items: [{ productId: "", quantity: "" }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const active = branches.data?.branches.filter(b => b.isActive) ?? [];
  const submit = async (v: TransferForm) => {
    try {
      await api.post("/transfers", { fromBranchId: Number(v.fromBranchId), toBranchId: Number(v.toBranchId), reason: v.reason, items: v.items.map(i => ({ productId: Number(i.productId), quantity: Number(i.quantity) })) });
      toast("Transfer requested. No stock moves until you approve and dispatch it."); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title="Request a transfer" onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="From (sending branch)" error={errors.fromBranchId?.message}><select className={inputCls} {...register("fromBranchId")}><option value="">Choose…</option>{active.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="To (receiving branch)" error={errors.toBranchId?.message}><select className={inputCls} {...register("toBranchId")}><option value="">Choose…</option>{active.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="Reason" error={errors.reason?.message}><input className={inputCls} {...register("reason")} /></Field>
        <fieldset className="mt-4"><legend className="text-sm font-medium">Products</legend>
          {fields.map((f, idx) => (
            <div key={f.id} className="mt-2 border border-rule p-2">
              <select aria-label="Product" className={inputCls} {...register(`items.${idx}.productId`)}><option value="">Choose a product</option>{products.data?.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              {errors.items?.[idx]?.productId && <p className="text-sm text-danger">{errors.items[idx]?.productId?.message}</p>}
              <input aria-label="Quantity" placeholder="Quantity" inputMode="numeric" className={inputCls} {...register(`items.${idx}.quantity`)} />
              {errors.items?.[idx]?.quantity && <p className="text-sm text-danger">{errors.items[idx]?.quantity?.message}</p>}
              {fields.length > 1 && <button type="button" className="mt-1 text-sm underline" onClick={() => remove(idx)}>Remove line</button>}
            </div>))}
          <button type="button" className={`${btnGhost} mt-2`} onClick={() => append({ productId: "", quantity: "" })}>Add another product</button>
        </fieldset>
        <div className="mt-5 flex justify-end gap-2"><button type="button" className={btnGhost} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Request transfer"}</button></div>
      </form>
    </Modal>
  );
}

export function TransfersPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<"new" | number | null>(null);
  const { data, error, loading, reload } = useApi<{ transfers: Transfer[] } & Paged>("/transfers", { status: status || undefined, page });
  const summary = useApi<{ pendingApproval: number; inTransit: number; outstanding: number; discrepancies: number; stockInTransitUnits: number }>("/transfers/summary");
  const s = summary.data;
  return (
    <div>
      <PageHeader title="Transfers" action={<button className={btnPrimary} onClick={() => setModal("new")}>Request transfer</button>} />
      <p className="mt-1 text-sm text-ink-soft">Stock moves only in steps: request (nothing moves) → approve (stock reserved) → dispatch (leaves the sender, now in transit) → receipt confirmed (added to the receiver). Transfers are never sales or expenses.</p>
      {s && <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Waiting approval", s.pendingApproval], ["In transit (transfers)", s.inTransit], ["Units in transit", s.stockInTransitUnits], ["Discrepancies", s.discrepancies]].map(([l, v]) => (
          <div key={String(l)} className="border-l-4 border-leaf bg-white px-4 py-3"><dt className="text-sm text-ink-soft">{l}</dt><dd className="text-2xl font-bold">{v}</dd></div>))}
      </dl>}
      <select aria-label="Status" className={`${inputCls} mt-4 max-w-[14rem]`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">All statuses</option>{Object.entries(TRANSFER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>Reference</Th><Th>From</Th><Th>To</Th><Th>Products</Th><Th>Status</Th><Th>Requested</Th><Th /></tr></thead>
          <tbody>
            {data.transfers.length === 0 && <tr><Td className="text-ink-soft">No transfers yet.</Td><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.transfers.map(t => (
              <tr key={t.id}><Td className="font-medium">{t.reference}</Td><Td>{t.fromBranch.name}</Td><Td>{t.toBranch.name}</Td>
                <Td>{t.items.map(i => `${i.productName} ×${i.requestedQty}`).join(", ")}</Td><Td>{TRANSFER_STATUS[t.status]}</Td>
                <Td className="whitespace-nowrap">{new Date(t.requestedAt).toLocaleDateString("en-GH")}</Td>
                <Td className="text-right"><button className={btnGhost} onClick={() => setModal(t.id)}>Open</button></Td></tr>))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
      {modal === "new" && <NewTransfer onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); summary.reload(); }} />}
      {typeof modal === "number" && <TransferDetail id={modal} manager onClose={() => setModal(null)} onChanged={() => { reload(); summary.reload(); }} />}
    </div>
  );
}
