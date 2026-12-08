import { zodResolver } from "@hookform/resolvers/zod";
import { forwardRef, useState, type SelectHTMLAttributes } from "react";
import { useForm } from "react-hook-form";
import { ConfirmDialog, Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, Pager, StatusBadge, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { api, errorMessage } from "../../services/api";
import type { Branch, Paged, UserRow } from "../../types";
import { assignSchema, passwordSchema, sellerSchema, type SellerForm } from "../../validations/management";

type ModalState = { kind: "new" } | { kind: "assign" | "password" | "toggle"; user: UserRow } | null;

const BranchSelect = forwardRef<HTMLSelectElement, { branches: Branch[] } & SelectHTMLAttributes<HTMLSelectElement>>(
  function BranchSelect({ branches, ...rest }, ref) {
    return (
      <select ref={ref} className={inputCls} {...rest}>
        <option value="">Choose a branch</option>
        {branches.filter(b => b.isActive).map(b => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
      </select>
    );
  },
);

function NewSeller({ branches, onClose, onSaved }: { branches: Branch[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SellerForm>({ resolver: zodResolver(sellerSchema) });
  const submit = async (v: SellerForm) => {
    try { await api.post("/users", { role: "SELLER", ...v, branchId: Number(v.branchId) }); toast("Seller account created"); onSaved(); }
    catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title="Add seller" onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Full name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
        <Field label="Email" error={errors.email?.message}><input type="email" className={inputCls} {...register("email")} /></Field>
        <Field label="Temporary password" error={errors.password?.message}><input type="password" autoComplete="new-password" className={inputCls} {...register("password")} /></Field>
        <Field label="Branch" error={errors.branchId?.message}><BranchSelect branches={branches} {...register("branchId")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>{isSubmitting ? "Creating…" : "Create seller"}</button>
        </div>
      </form>
    </Modal>
  );
}

function Assign({ user, branches, onClose, onSaved }: { user: UserRow; branches: Branch[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ branchId: string }>({ resolver: zodResolver(assignSchema) });
  const submit = async (v: { branchId: string }) => {
    try { await api.post(`/users/${user.id}/assign-branch`, { branchId: Number(v.branchId) }); toast("Seller moved"); onSaved(); }
    catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={`Move ${user.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <p className="mb-3 text-sm text-ink-soft">Currently at {user.branch?.name}. The seller will only see the new branch from their next action.</p>
        <Field label="New branch" error={errors.branchId?.message}>
          <BranchSelect branches={branches.filter(b => b.id !== user.branchId)} {...register("branchId")} />
        </Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>Move seller</button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose, onSaved }: { user: UserRow; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ password: string }>({ resolver: zodResolver(passwordSchema) });
  const submit = async (v: { password: string }) => {
    try { await api.patch(`/users/${user.id}`, v); toast("Password reset. The seller was signed out."); onSaved(); }
    catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={`Reset password for ${user.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="New password" error={errors.password?.message}><input type="password" autoComplete="new-password" className={inputCls} {...register("password")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>Reset password</button>
        </div>
      </form>
    </Modal>
  );
}

export function SellersPage() {
  const [search, setSearch] = useState("");
  const [branchId, setBranchId] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const toast = useToast();
  const [modal, setModal] = useState<ModalState>(null);
  const [busy, setBusy] = useState(false);

  const branches = useApi<{ branches: Branch[] }>("/branches");
  const { data, error, loading, reload } = useApi<{ users: UserRow[] } & Paged>("/users", {
    role: "SELLER", search: q || undefined, branchId: branchId || undefined, page,
  });
  const done = () => { setModal(null); reload(); };

  const toggle = async (u: UserRow) => {
    setBusy(true);
    try { await api.patch(`/users/${u.id}`, { isActive: !u.isActive }); toast(u.isActive ? "Seller deactivated" : "Seller reactivated"); done(); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const bl = branches.data?.branches ?? [];

  return (
    <div>
      <PageHeader title="Sellers" action={<button className={btnPrimary} onClick={() => setModal({ kind: "new" })}>Add seller</button>} />
      <div className="mt-4 flex flex-wrap gap-3">
        <input aria-label="Search sellers" placeholder="Search name or email" className={`${inputCls} !mt-0 max-w-xs`} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select aria-label="Filter by branch" className={`${inputCls} !mt-0 max-w-[12rem]`} value={branchId} onChange={e => { setBranchId(e.target.value); setPage(1); }}>
          <option value="">All branches</option>
          {bl.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (
        <>
          <TableWrap>
            <thead><tr><Th>Name</Th><Th>Email</Th><Th>Branch</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>
              {data.users.length === 0 && <tr><Td className="text-ink-soft">No sellers match. Add one to get started.</Td><Td /><Td /><Td /><Td /></tr>}
              {data.users.map(u => (
                <tr key={u.id}>
                  <Td>{u.name}</Td><Td>{u.email}</Td><Td>{u.branch?.name ?? "—"}</Td><Td><StatusBadge active={u.isActive} /></Td>
                  <Td className="whitespace-nowrap text-right">
                    <button className={btnGhost} onClick={() => setModal({ kind: "assign", user: u })}>Move</button>{" "}
                    <button className={btnGhost} onClick={() => setModal({ kind: "password", user: u })}>Reset password</button>{" "}
                    <button className={btnGhost} onClick={() => setModal({ kind: "toggle", user: u })}>{u.isActive ? "Deactivate" : "Reactivate"}</button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pager meta={data} onPage={setPage} />
        </>
      )}
      {modal?.kind === "new" && <NewSeller branches={bl} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === "assign" && <Assign user={modal.user} branches={bl} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === "password" && <ResetPassword user={modal.user} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === "toggle" && <ConfirmDialog busy={busy} danger={modal.user.isActive}
        title={modal.user.isActive ? "Deactivate seller?" : "Reactivate seller?"}
        message={modal.user.isActive ? `${modal.user.name} will be signed out and unable to sign in. Their sales history stays.` : `${modal.user.name} will be able to sign in again.`}
        confirmLabel={modal.user.isActive ? "Deactivate" : "Reactivate"} onConfirm={() => toggle(modal.user)} onCancel={() => setModal(null)} />}
    </div>
  );
}
