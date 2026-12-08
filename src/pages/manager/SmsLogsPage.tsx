import { useState } from "react";
import { useToast } from "../../components/Toast";
import { PageHeader, Pager, TableWrap, Td, Th, btnGhost, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, errorMessage } from "../../services/api";
import type { Paged, SmsLogRow } from "../../types";

const NOTE: Record<string, string> = {
  SUBMITTED: "Accepted by the gateway. Not confirmed delivered.", DELIVERED: "Delivered (confirmed by the provider).", FAILED: "Failed", QUEUED: "Not yet sent",
};
const PURPOSE: Record<string, string> = { RECEIPT: "Receipt", OTP: "Code", OTHER: "Other", LOW_STOCK: "Low-stock alert" };

export function SmsLogsPage() {
  const [status, setStatus] = useState("");
  const [purpose, setPurpose] = useState("");
  const [page, setPage] = useState(1);
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ logs: SmsLogRow[] } & Paged>("/sms-logs", { status: status || undefined, purpose: purpose || undefined, page, pageSize: 25 });

  const refresh = async (id: number) => {
    try { await api.post(`/sms-logs/${id}/refresh`); reload(); } catch (e) { toast(errorMessage(e), "error"); }
  };
  const resend = async (saleId: number) => {
    try { await api.post(`/sales/${saleId}/receipt/sms`, {}); toast("Receipt SMS sent again"); reload(); } catch (e) { toast(errorMessage(e), "error"); }
  };

  return (
    <div>
      <PageHeader title="SMS log" />
      <p className="mt-1 text-sm text-ink-soft">“Submitted” only means the gateway accepted the message. It becomes “Delivered” only when the provider's delivery check confirms it.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <select aria-label="Status" className={`${inputCls} !mt-0 max-w-[11rem]`} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>{["QUEUED", "SUBMITTED", "DELIVERED", "FAILED"].map(s => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}</select>
        <select aria-label="Purpose" className={`${inputCls} !mt-0 max-w-[11rem]`} value={purpose} onChange={e => { setPurpose(e.target.value); setPage(1); }}>
          <option value="">All types</option><option value="RECEIPT">Receipts</option><option value="OTP">Verification codes</option><option value="LOW_STOCK">Low-stock alerts</option></select>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>When</Th><Th>Type</Th><Th>To</Th><Th>Sale</Th><Th>Status</Th><Th>Gateway</Th><Th /></tr></thead>
          <tbody>
            {data.logs.length === 0 && <tr><Td className="text-ink-soft">No SMS messages yet.</Td><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.logs.map(l => (
              <tr key={l.id}>
                <Td className="whitespace-nowrap">{new Date(l.createdAt).toLocaleString("en-GH")}</Td><Td>{PURPOSE[l.purpose] ?? l.purpose}</Td>
                <Td>{l.recipient}</Td><Td>{l.saleNumber ?? "—"}</Td>
                <Td><div className="font-medium">{l.status.charAt(0) + l.status.slice(1).toLowerCase()}</div><div className="text-xs text-ink-soft">{l.error ?? NOTE[l.status]}</div></Td>
                <Td className="text-xs">{l.provider}{l.providerStatus && <div className="text-ink-soft">{l.providerStatus}</div>}</Td>
                <Td className="whitespace-nowrap text-right">
                  {l.status === "SUBMITTED" && l.provider === "HUBTEL" && <button className={btnGhost} onClick={() => refresh(l.id)}>Check delivery</button>}{" "}
                  {l.purpose === "RECEIPT" && l.saleId && <button className={btnGhost} onClick={() => resend(l.saleId!)}>Resend</button>}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
    </div>
  );
}
