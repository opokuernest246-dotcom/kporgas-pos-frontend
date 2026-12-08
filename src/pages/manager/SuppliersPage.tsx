import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, Pager, StatusBadge, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { api, errorMessage } from "../../services/api";
import type { Paged, Supplier } from "../../types";
import { supplierSchema, type SupplierForm } from "../../validations/management";

function SupplierModal({ supplier, onClose, onSaved }: { supplier: Supplier | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SupplierForm>({
    resolver: zodResolver(supplierSchema),
    defaultValues: { name: supplier?.name ?? "", phone: supplier?.phone ?? "", email: supplier?.email ?? "", address: supplier?.address ?? "" },
  });
  const submit = async (v: SupplierForm) => {
    try { if (supplier) await api.patch(`/suppliers/${supplier.id}`, v); else await api.post("/suppliers", v); toast("Supplier saved"); onSaved(); }
    catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={supplier ? "Edit supplier" : "Add supplier"} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
        <Field label="Phone" error={errors.phone?.message}><input inputMode="tel" className={inputCls} {...register("phone")} /></Field>
        <Field label="Email" error={errors.email?.message}><input type="email" className={inputCls} {...register("email")} /></Field>
        <Field label="Address" error={errors.address?.message}><input className={inputCls} {...register("address")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>Save supplier</button>
        </div>
      </form>
    </Modal>
  );
}

export function SuppliersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const toast = useToast();
  const [editing, setEditing] = useState<Supplier | "new" | null>(null);
  const { data, error, loading, reload } = useApi<{ suppliers: Supplier[] } & Paged>("/suppliers", { search: q || undefined, page });

  const toggle = async (s: Supplier) => {
    try { await api.patch(`/suppliers/${s.id}`, { isActive: !s.isActive }); reload(); } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <div>
      <PageHeader title="Suppliers" action={<button className={btnPrimary} onClick={() => setEditing("new")}>Add supplier</button>} />
      <input aria-label="Search suppliers" placeholder="Search by name" className={`${inputCls} max-w-xs`} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>Name</Th><Th>Phone</Th><Th>Email</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>
            {data.suppliers.length === 0 && <tr><Td className="text-ink-soft">No suppliers yet. Add one before recording a purchase.</Td><Td /><Td /><Td /><Td /></tr>}
            {data.suppliers.map(s => (
              <tr key={s.id}>
                <Td>{s.name}</Td><Td>{s.phone ?? "—"}</Td><Td>{s.email ?? "—"}</Td><Td><StatusBadge active={s.isActive} /></Td>
                <Td className="whitespace-nowrap text-right">
                  <button className={btnGhost} onClick={() => setEditing(s)}>Edit</button>{" "}
                  <button className={btnGhost} onClick={() => toggle(s)}>{s.isActive ? "Deactivate" : "Activate"}</button>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
      {editing && <SupplierModal supplier={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
