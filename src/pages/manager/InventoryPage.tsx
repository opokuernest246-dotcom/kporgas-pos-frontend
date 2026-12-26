import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, Pager, StockBadge, TableWrap, Td, Th, btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { api, errorMessage } from "../../services/api";
import type { Branch, CompanyStockItem, InventorySummary, Matrix, Paged, Product, StockDistribution } from "../../types";
import { formatGHS } from "../../utils/format";
import { addStockSchema, adjustSchema } from "../../validations/management";

function AddStock({ branches, onClose, onSaved }: { branches: Branch[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const products = useApi<{ products: Product[] }>("/products", { pageSize: 100, status: "active" });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ branchId: string; productId: string; quantity: string }>({
    resolver: zodResolver(addStockSchema),
  });
  const submit = async (v: { branchId: string; productId: string; quantity: string }) => {
    try {
      await api.post("/inventory/add-stock", { branchId: Number(v.branchId), productId: Number(v.productId), quantity: Number(v.quantity) });
      toast("Stock added"); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title="Add stock to a branch" onClose={onClose}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Branch" error={errors.branchId?.message}>
          <select className={inputCls} {...register("branchId")}><option value="">Choose a branch</option>
            {branches.filter(b => b.isActive).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        </Field>
        <Field label="Product" error={errors.productId?.message}>
          <select className={inputCls} {...register("productId")}><option value="">{products.loading ? "Loading…" : "Choose a product"}</option>
            {products.data?.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </Field>
        <Field label="Quantity to add" error={errors.quantity?.message}><input inputMode="numeric" className={inputCls} {...register("quantity")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>{isSubmitting ? "Adding…" : "Add stock"}</button>
        </div>
      </form>
    </Modal>
  );
}

function Adjust({ item, onClose, onSaved }: { item: CompanyStockItem; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const firstBranch = item.branches[0];
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<{ branchId: string; newQuantity: string }>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { branchId: firstBranch ? String(firstBranch.branchId) : "", newQuantity: String(firstBranch?.quantity ?? 0) },
  });
  const branchId = watch("branchId");
  const submit = async (v: { branchId: string; newQuantity: string }) => {
    try {
      await api.post("/inventory/adjust", { branchId: Number(v.branchId), productId: item.productId, newQuantity: Number(v.newQuantity) });
      toast("Stock adjusted"); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <Modal title={`Adjust ${item.productName}`} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-soft">Choose a branch and enter the quantity you counted.</p>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Branch" error={errors.branchId?.message}>
          <select className={inputCls} {...register("branchId", { onChange: event => {
            const selected = item.branches.find(branch => branch.branchId === Number(event.target.value));
            if (selected) setValue("newQuantity", String(selected.quantity));
          } })}>
            {item.branches.map(branch => <option key={branch.branchId} value={branch.branchId}>{branch.branchName} · {branch.quantity} units</option>)}
          </select>
        </Field>
        <p className="mb-2 text-sm text-ink-soft">
          Current branch quantity: {item.branches.find(branch => branch.branchId === Number(branchId))?.quantity ?? 0}
        </p>
        <Field label="Counted quantity" error={errors.newQuantity?.message}><input inputMode="numeric" className={inputCls} {...register("newQuantity")} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Save adjustment"}</button>
        </div>
      </form>
    </Modal>
  );
}

function RecordDamage({ item, onClose, onSaved }: { item: CompanyStockItem; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const branches = item.branches.filter(branch => branch.quantity > branch.reservedQty);
  const [branchId, setBranchId] = useState(String(branches[0]?.branchId ?? ""));
  const [quantity, setQuantity] = useState("");
  const [busy, setBusy] = useState(false);
  const selectedBranch = branches.find(branch => branch.branchId === Number(branchId));

  const submit = async () => {
    const amount = Number(quantity);
    if (!selectedBranch) return toast("Choose a branch with available stock.", "error");
    if (!Number.isInteger(amount) || amount < 1) return toast("Enter a whole damaged quantity above zero.", "error");
    if (amount > selectedBranch.quantity - selectedBranch.reservedQty) {
      return toast(`Only ${selectedBranch.quantity - selectedBranch.reservedQty} unreserved unit(s) are available in ${selectedBranch.branchName}.`, "error");
    }
    setBusy(true);
    try {
      await api.post("/inventory/damaged", { branchId: selectedBranch.branchId, productId: item.productId, quantity: amount });
      toast("Damaged stock recorded."); onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };

  return (
    <Modal title={`Record damaged ${item.productName}`} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-soft">Choose where the damaged items are and enter the quantity. These units will be removed from sellable stock.</p>
      <Field label="Branch">
        <select className={inputCls} value={branchId} onChange={event => setBranchId(event.target.value)}>
          {branches.map(branch => <option key={branch.branchId} value={branch.branchId}>
            {branch.branchName} · {branch.quantity - branch.reservedQty} available
          </option>)}
        </select>
      </Field>
      <Field label="Damaged quantity">
        <input type="number" min="1" step="1" className={inputCls} value={quantity} onChange={event => setQuantity(event.target.value)} />
      </Field>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={btnPrimary} disabled={busy || branches.length === 0} onClick={submit}>
          {busy ? "Saving…" : "Record damage"}
        </button>
      </div>
      {branches.length === 0 && <p className="mt-3 text-sm text-danger">No unreserved stock is available to mark as damaged.</p>}
    </Modal>
  );
}

function DistributeStock({ item, fromBranchId, branches, onClose, onSaved }: {
  item: CompanyStockItem; fromBranchId: number; branches: Branch[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [toBranchId, setToBranchId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [busy, setBusy] = useState(false);
  const source = item.branches.find(branch => branch.branchId === fromBranchId);
  const destinations = branches.filter(branch => branch.isActive && branch.id !== fromBranchId);

  const submit = async () => {
    const amount = Number(quantity);
    if (!source) return toast("This product has no stock in the selected branch.", "error");
    if (!toBranchId) return toast("Choose a destination branch.", "error");
    if (!Number.isInteger(amount) || amount < 1) return toast("Enter a whole quantity above zero.", "error");
    if (amount > source.quantity - source.reservedQty) {
      return toast(`Only ${source.quantity - source.reservedQty} unreserved unit(s) are available.`, "error");
    }
    setBusy(true);
    try {
      await api.post("/inventory/distribute", {
        fromBranchId, toBranchId: Number(toBranchId), productId: item.productId, quantity: amount,
      });
      toast(`${amount} ${item.productName} dispatched to the selected branch.`);
      onSaved();
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };

  return (
    <Modal title={`Distribute ${item.productName}`} onClose={onClose}>
      <p className="mb-3 text-sm text-ink-soft">
        Sending from {source?.branchName}: {source ? source.quantity - source.reservedQty : 0} unreserved unit(s) available.
        The stock will be added to the destination branch immediately.
      </p>
      <Field label="Destination branch">
        <select className={inputCls} value={toBranchId} onChange={event => setToBranchId(event.target.value)}>
          <option value="">Choose a branch</option>
          {destinations.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
      </Field>
      <Field label="Quantity to distribute">
        <input type="number" min="1" max={source ? source.quantity - source.reservedQty : 0} step="1"
          className={inputCls} value={quantity} onChange={event => setQuantity(event.target.value)} />
      </Field>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={btnPrimary} disabled={busy || destinations.length === 0 || !source} onClick={submit}>
          {busy ? "Sending…" : "Distribute"}
        </button>
      </div>
      {destinations.length === 0 && <p className="mt-3 text-sm text-danger">Create another active branch before distributing stock.</p>}
    </Modal>
  );
}

function MatrixView({ search }: { search: string }) {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi<Matrix & Paged>("/inventory/matrix", { search: search || undefined, page });
  if (error) return <p role="alert" className="mt-4 text-danger">{error}</p>;
  if (loading && !data) return <p className="mt-4 text-sm" role="status">Loading…</p>;
  if (!data) return null;
  return (
    <>
      <TableWrap>
        <thead><tr><Th>Product</Th>{data.branches.map(b => <Th key={b.id}>{b.name}</Th>)}<Th>Total</Th></tr></thead>
        <tbody>
          {data.rows.map(r => (
            <tr key={r.productId}>
              <Td>{r.name}<div className="text-xs text-ink-soft">{r.category}</div></Td>
              {data.branches.map(b => {
                const q = r.stock[b.id];
                return <Td key={b.id} className={q === undefined ? "text-ink-soft" : q === 0 ? "text-danger font-medium" : q <= r.minStockLevel ? "font-medium" : ""}>{q ?? "—"}</Td>;
              })}
              <Td className="font-semibold">{r.total}</Td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      <p className="mt-2 text-xs text-ink-soft">A dash means that branch has never been given stock of the product.</p>
      <Pager meta={data} onPage={setPage} />
    </>
  );
}

export function InventoryPage() {
  const [branchId, setBranchId] = useState("");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"company" | "compare">("company");
  const [page, setPage] = useState(1);
  const q = useDebounce(search);
  const [modal, setModal] = useState<"add" | { type: "adjust" | "damage" | "distribute"; item: CompanyStockItem } | null>(null);

  const branches = useApi<{ branches: Branch[] }>("/branches");
  const summary = useApi<InventorySummary>("/inventory/summary");
  const list = useApi<{ items: CompanyStockItem[] } & Paged>("/inventory/company", { branchId: branchId || undefined, status, search: q || undefined, page });
  const done = () => { setModal(null); list.reload(); summary.reload(); };

  const t = summary.data?.total;
  const cards: [string, string, string][] = t ? [
    ["Company goods", String(t.companyUnits), "border-leaf"],
    ["Company cost / capital", formatGHS(t.companyValue), "border-leaf"],
    ["Company selling value", formatGHS(t.companySellingValue), "border-leaf"],
    ["Company potential profit", formatGHS(t.companyProfit), "border-leaf"],
  ] : [];

  return (
    <div>
      <PageHeader title="Inventory" action={<button className={btnPrimary} onClick={() => setModal("add")}>Add stock</button>} />
      <div className="mt-4">
        <h2 className="text-sm font-semibold text-ink-soft">All Goods in Company</h2>
        <dl className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map(([l, v, border]) => <div key={l} className={`border-l-4 ${border} bg-white px-4 py-3`}><dt className="text-sm text-ink-soft">{l}</dt><dd className="text-xl font-bold">{v}</dd></div>)}
        </dl>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <input aria-label="Search products" placeholder="Search by product name" className={`${inputCls} !mt-0 max-w-xs`} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        {view === "company" && <>
          <select aria-label="Branch inventory filter" className={`${inputCls} !mt-0 max-w-[14rem]`} value={branchId} onChange={e => { setBranchId(e.target.value); setPage(1); }}>
            <option value="">All branches · Company total</option>
            {branches.data?.branches.filter(branch => branch.isActive).map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
          <select aria-label="Stock level" className={`${inputCls} !mt-0 max-w-[11rem]`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option>
          </select>
        </>}
        <div className="ml-auto flex gap-2" role="group" aria-label="View">
          <button className={view === "company" ? btnPrimary : btnGhost} onClick={() => setView("company")}>All Goods in Company</button>
          <button className={view === "compare" ? btnPrimary : btnGhost} onClick={() => setView("compare")}>Compare branches</button>
        </div>
      </div>

      {view === "compare" ? <MatrixView search={q} /> : (<>
        {branchId && <p className="mt-3 text-sm text-ink-soft">
          Showing stock held at {branches.data?.branches.find(branch => branch.id === Number(branchId))?.name}. Select a product’s Distribute action to dispatch it to another branch.
        </p>}
        {list.error && <p role="alert" className="mt-4 text-danger">{list.error}</p>}
        {list.loading && !list.data ? <p className="mt-4 text-sm" role="status">Loading…</p> : list.data && (<>
          <TableWrap>
            <thead><tr><Th>Product</Th><Th>Company total</Th><Th>Branch quantity</Th><Th>Price</Th><Th>Damaged</Th><Th>Value</Th><Th>Level</Th><Th /></tr></thead>
            <tbody>
              {list.data.items.length === 0 && <tr><Td className="text-ink-soft">No company stock records match. Use “Add stock” to add stock to a branch.</Td><Td /><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
              {list.data.items.map(i => (
                <tr key={i.productId}>
                  <Td>{i.productName}<div className="text-xs text-ink-soft">{i.categoryName}</div></Td>
                  <Td className="font-semibold">{i.quantity}</Td><Td>{branchId ? i.branchQuantity : "—"}</Td>
                  <Td>{formatGHS(i.sellingPrice)}</Td><Td>{branchId ? i.branchDamagedQty : i.damagedQty}</Td>
                  <Td>{formatGHS(i.stockValue)}</Td><Td><StockBadge state={i.state} /></Td>
                  <Td className="whitespace-nowrap text-right">
                    <button className={btnGhost} disabled={i.branches.length === 0} onClick={() => setModal({ type: "adjust", item: i })}>Edit</button>{" "}
                    <button className={btnGhost} onClick={() => setModal({ type: "damage", item: i })}>Damaged</button>{" "}
                    {branchId && <button className={btnGhost} disabled={!i.branchQuantity || i.branchQuantity <= i.branchReservedQty}
                      onClick={() => setModal({ type: "distribute", item: i })}>Distribute</button>}{" "}
                    <Link className={btnGhost + " inline-block"} to={`/manager/stock-history?productId=${i.productId}`}>History</Link>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pager meta={list.data} onPage={setPage} />
        </>)}
      </>)}

      {modal === "add" && <AddStock branches={branches.data?.branches ?? []} onClose={() => setModal(null)} onSaved={done} />}
      {modal && modal !== "add" && modal.type === "adjust" && <Adjust item={modal.item} onClose={() => setModal(null)} onSaved={done} />}
      {modal && modal !== "add" && modal.type === "damage" && <RecordDamage item={modal.item} onClose={() => setModal(null)} onSaved={done} />}
      {modal && modal !== "add" && modal.type === "distribute" && <DistributeStock item={modal.item} fromBranchId={Number(branchId)}
        branches={branches.data?.branches ?? []} onClose={() => setModal(null)} onSaved={done} />}
    </div>
  );
}
