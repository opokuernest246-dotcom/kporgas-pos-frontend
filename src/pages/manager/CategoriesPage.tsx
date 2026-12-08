import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, StatusBadge, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Category } from "../../types";
import { categorySchema } from "../../validations/management";

function CategoryModal({ category, onClose, onSaved }: { category: Category | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ name: string }>({
    resolver: zodResolver(categorySchema), defaultValues: { name: category?.name ?? "" },
  });
  const submit = async (v: { name: string }) => {
    try {
      if (category) await api.patch(`/categories/${category.id}`, v); else await api.post("/categories", v);
      toast("Category saved"); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={category ? "Rename category" : "Add category"} onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Category name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>Save category</button>
        </div>
      </form>
    </Modal>
  );
}

export function CategoriesPage() {
  const { data, error, loading, reload } = useApi<{ categories: Category[] }>("/categories");
  const toast = useToast();
  const [editing, setEditing] = useState<Category | "new" | null>(null);

  const toggle = async (c: Category) => {
    try { await api.patch(`/categories/${c.id}`, { isActive: !c.isActive }); reload(); }
    catch (e) { toast(errorMessage(e), "error"); }
  };

  return (
    <div>
      <PageHeader title="Categories" action={<button className={btnPrimary} onClick={() => setEditing("new")}>Add category</button>} />
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : (
        <TableWrap>
          <thead><tr><Th>Name</Th><Th>Products</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>
            {data?.categories.length === 0 && <tr><Td className="text-ink-soft">No categories yet. Add one before registering products.</Td><Td /><Td /><Td /></tr>}
            {data?.categories.map(c => (
              <tr key={c.id}>
                <Td>{c.name}</Td><Td>{c.productCount ?? 0}</Td><Td><StatusBadge active={c.isActive} /></Td>
                <Td className="whitespace-nowrap text-right">
                  <button className={btnGhost} onClick={() => setEditing(c)}>Rename</button>{" "}
                  <button className={btnGhost} onClick={() => toggle(c)}>{c.isActive ? "Deactivate" : "Activate"}</button>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      {editing && <CategoryModal category={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
