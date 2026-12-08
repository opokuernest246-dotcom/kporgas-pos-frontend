import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, StatusBadge, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { DiscountRule, TaxConfig } from "../../types";
import { formatGHS } from "../../utils/format";
import { discountSchema, taxSchema, type DiscountForm, type TaxForm } from "../../validations/management";

function TaxCard() {
  const toast = useToast();
  const { data, reload } = useApi<{ tax: TaxConfig }>("/settings/tax");
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<TaxForm>({ resolver: zodResolver(taxSchema) });
  useEffect(() => { if (data) reset(data.tax); }, [data, reset]);
  const submit = async (v: TaxForm) => {
    try { await api.put("/settings/tax", v); toast("Tax settings saved. They apply to future sales."); reload(); }
    catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="mt-3 max-w-md border border-rule bg-white p-4">
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" {...register("enabled")} /> Charge tax on sales</label>
      <Field label="Tax name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
      <Field label="Rate (%)" error={errors.ratePercent?.message}><input inputMode="decimal" className={inputCls} {...register("ratePercent")} /></Field>
      <Field label="How the tax is applied">
        <select className={inputCls} {...register("mode")}>
          <option value="EXCLUSIVE">Added on top of the selling price</option>
          <option value="INCLUSIVE">Already included in the selling price</option>
        </select>
      </Field>
      <button className={`${btnPrimary} mt-4`} disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Save tax settings"}</button>
    </form>
  );
}

function OtherMethodsCard() {
  const toast = useToast();
  const { data, reload } = useApi<{ other: string[] }>("/settings/payment-methods");
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const value = text ?? (data?.other ?? []).join("\n");
  const save = async () => {
    const other = value.split(/[\n,]/).map(x => x.trim()).filter(Boolean);
    if (other.length > 10 || other.some(x => x.length > 60)) return toast("Use at most 10 methods, each under 60 characters.", "error");
    setBusy(true);
    try { await api.put("/settings/payment-methods", { other }); toast("Payment methods saved"); setText(null); reload(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  return (
    <div className="mt-3 max-w-md border border-rule bg-white p-4">
      <label className="block text-sm font-medium">Other payment methods (one per line)
        <textarea rows={3} className={inputCls} placeholder="Bank transfer" value={value} onChange={e => setText(e.target.value)} /></label>
      <p className="mt-1 text-xs text-ink-soft">Sellers confirm these by hand, for example a bank transfer. Cash, Mobile Money and Card are always available.</p>
      <button className={`${btnPrimary} mt-3`} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save methods"}</button>
    </div>
  );
}

function RuleModal({ rule, onClose, onSaved }: { rule: DiscountRule | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<DiscountForm>({
    resolver: zodResolver(discountSchema),
    defaultValues: { name: rule?.name ?? "", type: rule?.type ?? "PERCENT", value: rule?.value ?? "", startsAt: rule?.startsAt ?? "", endsAt: rule?.endsAt ?? "", isActive: rule?.isActive ?? true },
  });
  const submit = async (v: DiscountForm) => {
    const body = { ...v, startsAt: v.startsAt || null, endsAt: v.endsAt || null };
    try { if (rule) await api.patch(`/discount-rules/${rule.id}`, body); else await api.post("/discount-rules", body); toast("Discount saved"); onSaved(); }
    catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={rule ? "Edit discount" : "Add discount"} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
        <Field label="Type"><select className={inputCls} {...register("type")}><option value="PERCENT">Percentage off the order</option><option value="FIXED">Fixed amount off the order</option></select></Field>
        <Field label="Value (% or GH₵)" error={errors.value?.message}><input inputMode="decimal" className={inputCls} {...register("value")} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts (optional)"><input type="date" className={inputCls} {...register("startsAt")} /></Field>
          <Field label="Ends (optional)"><input type="date" className={inputCls} {...register("endsAt")} /></Field>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" {...register("isActive")} /> Sellers can apply this discount</label>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>Save discount</button>
        </div>
      </form>
    </Modal>
  );
}

export function DiscountsTaxPage() {
  const { data, error, loading, reload } = useApi<{ rules: DiscountRule[] }>("/discount-rules");
  const [editing, setEditing] = useState<DiscountRule | "new" | null>(null);
  return (
    <div>
      <PageHeader title="Payment settings" />
      <p className="mt-1 text-sm text-ink-soft">Tax is off and no discounts exist until you set them up here. Sellers can only choose the discounts listed below; they cannot type their own.</p>
      <h2 className="mt-6 text-lg font-semibold">Tax</h2>
      <TaxCard />
      <h2 className="mt-8 text-lg font-semibold">Payment methods</h2>
      <OtherMethodsCard />
      <div className="mt-8 flex items-center justify-between"><h2 className="text-lg font-semibold">Discounts</h2>
        <button className={btnPrimary} onClick={() => setEditing("new")}>Add discount</button></div>
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-3 text-sm" role="status">Loading…</p> : (
        <TableWrap>
          <thead><tr><Th>Name</Th><Th>Value</Th><Th>Valid</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>
            {data?.rules.length === 0 && <tr><Td className="text-ink-soft">No discounts yet. Sellers cannot give discounts.</Td><Td /><Td /><Td /><Td /></tr>}
            {data?.rules.map(r => (
              <tr key={r.id}><Td>{r.name}</Td><Td>{r.type === "PERCENT" ? `${Number(r.value)}%` : formatGHS(r.value)}</Td>
                <Td>{r.startsAt || r.endsAt ? `${r.startsAt ?? "…"} to ${r.endsAt ?? "…"}` : "Always"}</Td><Td><StatusBadge active={r.isActive} /></Td>
                <Td className="text-right"><button className={btnGhost} onClick={() => setEditing(r)}>Edit</button></Td></tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      {editing && <RuleModal rule={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
