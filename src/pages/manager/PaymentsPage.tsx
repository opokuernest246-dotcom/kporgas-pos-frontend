import { useState } from "react";
import { useToast } from "../../components/Toast";
import { PageHeader, Pager, TableWrap, Td, Th, btnGhost, inputCls } from "../../components/ui";
import { METHOD_LABEL } from "../../components/SalesList";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Branch, Paged, PaymentLogRow } from "../../types";
import { formatGHS } from "../../utils/format";

const STATUS_STYLE: Record<string, string> = {
  SUCCESSFUL: "bg-leaf/10 text-leaf-dark", PENDING: "bg-marigold/20", FAILED: "bg-danger/10 text-danger", CANCELLED: "bg-ink/10 text-ink-soft", REFUNDED: "bg-ink/10",
};

export function PaymentsPage() {
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [branchId, setBranchId] = useState("");
  const [page, setPage] = useState(1);
  const toast = useToast();
  const branches = useApi<{ branches: Branch[] }>("/branches");
  const { data, error, loading, reload } = useApi<{ payments: PaymentLogRow[] } & Paged>("/payments", {
    status: status || undefined, method: method || undefined, branchId: branchId || undefined, page, pageSize: 25,
  });
  const reset = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };

  const check = async (id: number) => {
    try {
      const r = await api.post<{ result: string }>(`/payments/${id}/reconcile`);
      toast(r.data.result === "unverified" ? "Hubtel could not be reached to verify. Try again shortly." : `Checked with the provider: ${r.data.result}`);
      reload();
    } catch (e) { toast(errorMessage(e), "error"); }
  };

  return (
    <div>
      <PageHeader title="Payments" />
      <p className="mt-1 text-sm text-ink-soft">A payment is only “successful” after the provider confirms it. Pending Mobile Money or card payments are re-checked automatically every minute once they are 5 minutes old.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <select aria-label="Status" className={`${inputCls} !mt-0 max-w-[11rem]`} value={status} onChange={e => reset(setStatus)(e.target.value)}>
          <option value="">All statuses</option>{["PENDING", "SUCCESSFUL", "FAILED", "CANCELLED", "REFUNDED"].map(s => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}</select>
        <select aria-label="Method" className={`${inputCls} !mt-0 max-w-[11rem]`} value={method} onChange={e => reset(setMethod)(e.target.value)}>
          <option value="">All methods</option>{Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select aria-label="Branch" className={`${inputCls} !mt-0 max-w-[11rem]`} value={branchId} onChange={e => reset(setBranchId)(e.target.value)}>
          <option value="">All branches</option>{branches.data?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>When</Th><Th>Sale</Th><Th>Branch</Th><Th>Method</Th><Th>Amount</Th><Th>Status</Th><Th>Reference</Th><Th /></tr></thead>
          <tbody>
            {data.payments.length === 0 && <tr><Td className="text-ink-soft">No payments match these filters.</Td><Td /><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.payments.map(p => (
              <tr key={p.id}>
                <Td className="whitespace-nowrap">{new Date(p.createdAt).toLocaleString("en-GH")}</Td>
                <Td>{p.sale.saleNumber}<div className="text-xs text-ink-soft">{p.sellerName}</div></Td><Td>{p.branchName}</Td>
                <Td>{p.methodLabel ?? METHOD_LABEL[p.method]}</Td><Td className="font-semibold">{formatGHS(p.amount)}</Td>
                <Td><span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[p.status] ?? ""}`}>{p.status.charAt(0) + p.status.slice(1).toLowerCase()}</span>
                  {p.failureReason && <div className="mt-1 max-w-[16rem] text-xs text-danger">{p.failureReason}</div>}</Td>
                <Td className="text-xs">{p.reference ?? "—"}{p.provider && <div className="text-ink-soft">{p.provider}</div>}</Td>
                <Td className="text-right">{p.status === "PENDING" && <button className={btnGhost} onClick={() => check(p.id)}>Check now</button>}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
    </div>
  );
}
