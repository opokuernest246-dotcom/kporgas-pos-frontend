import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { ConfirmDialog, Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, Pager, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch, Paged, Product, Purchase, Supplier } from "../../types";
import { formatGHS } from "../../utils/format";
import { purchaseSchema, type PurchaseForm } from "../../validations/management";

const STATUS: Record<Purchase["status"], string> = { ORDERED: "Awaiting goods", PARTIALLY_RECEIVED: "Partly received", RECEIVED: "Received", CANCELLED: "Cancelled" };

function NewPurchase({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const suppliers = useApi<{ suppliers: Supplier[] }>("/suppliers", { status: "active", pageSize: 100 });
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const products = useApi<{ products: Product[] }>("/products", { status: "active", pageSize: 100 });
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<PurchaseForm>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: { supplierId: "", branchId: "", invoiceRef: "", notes: "", purchaseDate: new Date().toISOString().slice(0, 10), items: [{ productId: "", quantity: "", unitCost: "" }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  const submit = async (v: PurchaseForm) => {
    try {
      await api.post("/purchases", {
        supplierId: Number(v.supplierId), branchId: Number(v.branchId), invoiceRef: v.invoiceRef, purchaseDate: v.purchaseDate, notes: v.notes,
        items: v.items.map(i => ({ productId: Number(i.productId), quantity: Number(i.quantity), unitCost: i.unitCost })),
      });
      toast("Purchase recorded. Stock updates when you confirm goods received."); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title="Record purchase" onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Supplier" error={errors.supplierId?.message}>
          <select className={inputCls} {...register("supplierId")}><option value="">Choose a supplier</option>{suppliers.data?.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </Field>
        <Field label="Receiving branch" error={errors.branchId?.message}>
          <select className={inputCls} {...register("branchId")}><option value="">Choose a branch</option>{branches.data?.branches.filter(b => b.isActive).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Invoice reference" error={errors.invoiceRef?.message}><input className={inputCls} {...register("invoiceRef")} /></Field>
          <Field label="Purchase date" error={errors.purchaseDate?.message}><input type="date" className={inputCls} {...register("purchaseDate")} /></Field>
        </div>
        <fieldset className="mt-4"><legend className="text-sm font-medium">Products</legend>
          {fields.map((f, idx) => (
            <div key={f.id} className="mt-2 border border-rule p-2">
              <select aria-label="Product" className={inputCls} {...register(`items.${idx}.productId`)}><option value="">Choose a product</option>{products.data?.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              {errors.items?.[idx]?.productId && <p className="text-sm text-danger">{errors.items[idx]?.productId?.message}</p>}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div><input aria-label="Quantity" placeholder="Quantity" inputMode="numeric" className={inputCls} {...register(`items.${idx}.quantity`)} />
                  {errors.items?.[idx]?.quantity && <p className="text-sm text-danger">{errors.items[idx]?.quantity?.message}</p>}</div>
                <div><input aria-label="Unit cost" placeholder="Unit cost (GH₵)" inputMode="decimal" className={inputCls} {...register(`items.${idx}.unitCost`)} />
                  {errors.items?.[idx]?.unitCost && <p className="text-sm text-danger">{errors.items[idx]?.unitCost?.message}</p>}</div>
              </div>
              {fields.length > 1 && <button type="button" className="mt-2 text-sm underline" onClick={() => remove(idx)}>Remove line</button>}
            </div>
          ))}
          {errors.items?.message && <p className="text-sm text-danger">{errors.items.message}</p>}
          <button type="button" className={`${btnGhost} mt-2`} onClick={() => append({ productId: "", quantity: "", unitCost: "" })}>Add another product</button>
        </fieldset>
        <Field label="Notes" error={errors.notes?.message}><input className={inputCls} {...register("notes")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Record purchase"}</button>
        </div>
      </form>
    </Modal>
  );
}

function Detail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const { data, reload } = useApi<{ purchase: Purchase }>(`/purchases/${id}`);
  const [qty, setQty] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const p = data?.purchase;
  const open = p && (p.status === "ORDERED" || p.status === "PARTIALLY_RECEIVED");

  const receive = async () => {
    if (!p) return;
    const items = p.items.map(i => ({ itemId: i.id, quantity: Number(qty[i.id] ?? 0) }));
    if (items.some(i => !Number.isInteger(i.quantity) || i.quantity < 0)) return toast("Enter whole numbers only.", "error");
    setBusy(true);
    try { await api.post(`/purchases/${id}/receive`, { items }); toast("Goods received. Branch stock updated."); setQty({}); reload(); onChanged(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const cancel = async () => {
    setBusy(true);
    try { await api.post(`/purchases/${id}/cancel`); toast("Purchase cancelled"); onChanged(); onClose(); }
    catch (e) { toast(errorMessage(e), "error"); setConfirmCancel(false); }
    setBusy(false);
  };

  return (
    <Modal title={p ? `Purchase ${p.invoiceRef ?? `#${p.id}`}` : "Purchase"} onClose={onClose}>
      {!p ? <p role="status" className="text-sm">Loading…</p> : (<>
        <p className="text-sm">{p.supplier.name} → {p.branch.name}<br /><span className="text-ink-soft">{p.purchaseDate} · {STATUS[p.status]} · {formatGHS(p.totalCost)}</span></p>
        <table className="mt-3 w-full text-sm">
          <thead><tr className="text-left"><th className="py-1">Product</th><th>Ordered</th><th>Received</th>{open && <th>Receive now</th>}</tr></thead>
          <tbody>
            {p.items.map(i => {
              const left = i.quantityOrdered - i.quantityReceived;
              return (
                <tr key={i.id} className="border-t border-rule">
                  <td className="py-1">{i.productName}</td><td>{i.quantityOrdered}</td><td>{i.quantityReceived}</td>
                  {open && <td>{left > 0 ? <input aria-label={`Receive ${i.productName}`} inputMode="numeric" className="w-20 rounded border border-rule px-2 py-1" placeholder={`max ${left}`}
                    value={qty[i.id] ?? ""} onChange={e => setQty(s => ({ ...s, [i.id]: e.target.value }))} /> : "Done"}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        {open && <p className="mt-2 text-xs text-ink-soft">Enter only what physically arrived. Stock is added to {p.branch.name} when you confirm.</p>}
        <div className="mt-5 flex flex-wrap justify-between gap-2">
          {p.status === "ORDERED" ? <button className={btnGhost} onClick={() => setConfirmCancel(true)}>Cancel purchase</button> : <span />}
          <span className="flex gap-2">
            <button className={btnGhost} onClick={onClose}>Close</button>
            {open && <button className={btnPrimary} disabled={busy} onClick={receive}>{busy ? "Saving…" : "Confirm goods received"}</button>}
          </span>
        </div>
        {confirmCancel && <ConfirmDialog title="Cancel this purchase?" message="No stock has been received, so nothing changes in inventory." confirmLabel="Cancel purchase" danger busy={busy} onConfirm={cancel} onCancel={() => setConfirmCancel(false)} />}
      </>)}
    </Modal>
  );
}

export function PurchasesPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [modal, setModal] = useState<"new" | number | null>(null);
  const { data, error, loading, reload } = useApi<{ purchases: Purchase[] } & Paged>("/purchases", { status: status || undefined, page });

  return (
    <div>
      <PageHeader title="Purchases" action={<button className={btnPrimary} onClick={() => setModal("new")}>Record purchase</button>} />
      <select aria-label="Status" className={`${inputCls} max-w-[13rem]`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">All statuses</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>Date</Th><Th>Supplier</Th><Th>Branch</Th><Th>Invoice</Th><Th>Total</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>
            {data.purchases.length === 0 && <tr><Td className="text-ink-soft">No purchases yet.</Td><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.purchases.map(p => (
              <tr key={p.id}>
                <Td>{p.purchaseDate}</Td><Td>{p.supplier.name}</Td><Td>{p.branch.name}</Td><Td>{p.invoiceRef ?? "—"}</Td>
                <Td>{formatGHS(p.totalCost)}</Td><Td>{STATUS[p.status]}</Td>
                <Td className="text-right"><button className={btnGhost} onClick={() => setModal(p.id)}>{p.status === "ORDERED" || p.status === "PARTIALLY_RECEIVED" ? "Receive" : "View"}</button></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
      {modal === "new" && <NewPurchase onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {typeof modal === "number" && <Detail id={modal} onClose={() => setModal(null)} onChanged={reload} />}
    </div>
  );
}
