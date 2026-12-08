import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { ConfirmDialog, Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, StatusBadge, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch } from "../../types";
import { branchSchema, type BranchForm } from "../../validations/management";

function BranchFormModal({ branch, onClose, onSaved }: { branch: Branch | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<BranchForm>({
    resolver: zodResolver(branchSchema),
    defaultValues: { code: branch?.code ?? "", name: branch?.name ?? "", address: branch?.address ?? "", phone: branch?.phone ?? "" },
  });
  const submit = async (v: BranchForm) => {
    try {
      if (branch) await api.patch(`/branches/${branch.id}`, { name: v.name, address: v.address, phone: v.phone });
      else await api.post("/branches", v);
      toast(branch ? "Branch saved" : "Branch added");
      onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={branch ? `Edit ${branch.name}` : "Add branch"} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Branch code" error={errors.code?.message}><input className={inputCls} disabled={!!branch} {...register("code")} /></Field>
        <Field label="Name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
        <Field label="Address" error={errors.address?.message}><input className={inputCls} {...register("address")} /></Field>
        <Field label="Phone" error={errors.phone?.message}><input className={inputCls} inputMode="tel" {...register("phone")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Save branch"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function BranchesPage() {
  const { data, error, loading, reload } = useApi<{ branches: Branch[] }>("/branches");
  const toast = useToast();
  const [editing, setEditing] = useState<Branch | "new" | null>(null);
  const [toggle, setToggle] = useState<Branch | null>(null);
  const [busy, setBusy] = useState(false);

  const doToggle = async () => {
    if (!toggle) return;
    setBusy(true);
    try {
      await api.patch(`/branches/${toggle.id}`, { isActive: !toggle.isActive });
      toast(toggle.isActive ? "Branch deactivated" : "Branch activated");
      reload();
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false); setToggle(null);
  };

  return (
    <div>
      <PageHeader title="Branches" action={<button className={btnPrimary} onClick={() => setEditing("new")}>Add branch</button>} />
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : (
        <TableWrap>
          <thead><tr><Th>Code</Th><Th>Name</Th><Th>Address</Th><Th>Phone</Th><Th>Sellers</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>
            {data?.branches.map(b => (
              <tr key={b.id}>
                <Td>{b.code}</Td><Td>{b.name}</Td><Td>{b.address ?? "—"}</Td><Td>{b.phone ?? "—"}</Td>
                <Td>{b.sellerCount ?? 0}</Td><Td><StatusBadge active={b.isActive} /></Td>
                <Td className="whitespace-nowrap text-right">
                  <button className={btnGhost} onClick={() => setEditing(b)}>Edit</button>{" "}
                  <button className={btnGhost} onClick={() => setToggle(b)}>{b.isActive ? "Deactivate" : "Activate"}</button>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      {editing && <BranchFormModal branch={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {toggle && <ConfirmDialog title={toggle.isActive ? "Deactivate branch?" : "Activate branch?"} busy={busy} danger={toggle.isActive}
        message={toggle.isActive ? `${toggle.name} will stop accepting sellers and sales. Branches with active sellers cannot be deactivated.` : `${toggle.name} will become available again.`}
        confirmLabel={toggle.isActive ? "Deactivate" : "Activate"} onConfirm={doToggle} onCancel={() => setToggle(null)} />}
    </div>
  );
}
