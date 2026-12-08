import { useState } from "react";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { btnGhost, btnPrimary, inputCls } from "./ui";
import { useApi } from "../hooks/useApi";
import { api, errorMessage } from "../services/api";
import type { ReceiptData } from "../types";
import { formatGHS } from "../utils/format";

const smsLine = (s: ReceiptData["sms"]) => {
  if (!s) return "No SMS sent yet.";
  if (s.status === "DELIVERED") return `Delivered to ${s.recipient}.`;
  if (s.status === "FAILED") return `SMS failed (${s.recipient}). The sale is not affected. Try again below.`;
  return `Handed to the SMS gateway for ${s.recipient}. Delivery is not confirmed yet.`; // SUBMITTED / QUEUED
};

export function ReceiptModal({ saleId, onClose, justSold = false }: { saleId: number; onClose: () => void; justSold?: boolean }) {
  const toast = useToast();
  const { data, error, reload } = useApi<{ receipt: ReceiptData }>(`/sales/${saleId}/receipt`);
  const r = data?.receipt;
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const smsPhone = phone ?? r?.customerPhone ?? "";
  const change = r?.payments.find(p => p.change && Number(p.change) > 0)?.change;

  const sendSms = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ sms: { status: string; error: string | null } }>(`/sales/${saleId}/receipt/sms`, { phone: smsPhone.trim() || undefined });
      toast(res.data.sms.status === "FAILED" ? `SMS failed: ${res.data.sms.error}` : "SMS handed to the gateway", res.data.sms.status === "FAILED" ? "error" : "ok");
      reload();
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const downloadPdf = async () => {
    try {
      const res = await api.get(`/sales/${saleId}/receipt.pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement("a"); a.href = url; a.download = `${r?.receiptNumber ?? "receipt"}.pdf`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { toast(errorMessage(e), "error"); }
  };

  return (
    <Modal title={justSold ? "Sale complete" : "Receipt"} onClose={onClose}>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!r && !error && <p role="status" className="text-sm">Loading…</p>}
      {r && (<>
        {justSold && change && <p className="mb-3 rounded bg-marigold/20 px-3 py-2 text-lg">Give change: <strong>{formatGHS(change)}</strong></p>}
        <div id="receipt-print" className="border border-rule bg-white p-3 text-sm">
          <div className="text-center"><div className="font-bold">{r.companyName}</div><div>{r.branchName}</div></div>
          <div className="mt-2 text-xs text-ink-soft">
            <div>Receipt: {r.receiptNumber}</div><div>{new Date(r.issuedAt).toLocaleString("en-GH")}</div><div>Served by: {r.sellerName}</div>
          </div>
          <table className="mt-2 w-full text-xs">
            <tbody>{r.items.map((i, n) => (
              <tr key={n} className="border-t border-rule align-top"><td className="py-1">{i.name}<div className="text-ink-soft">{i.quantity} × {formatGHS(i.unitPrice)}</div></td><td className="py-1 text-right">{formatGHS(i.lineTotal)}</td></tr>
            ))}</tbody>
          </table>
          <dl className="mt-2 space-y-0.5 border-t border-rule pt-1 text-xs">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatGHS(r.subtotal)}</dd></div>
            {Number(r.discountAmount) > 0 && <div className="flex justify-between"><dt>Discount{r.discountName ? ` (${r.discountName})` : ""}</dt><dd>-{formatGHS(r.discountAmount)}</dd></div>}
            {r.taxName && <div className="flex justify-between"><dt>{r.taxName} {r.taxRatePercent}%{r.taxMode === "INCLUSIVE" ? " (included)" : ""}</dt><dd>{formatGHS(r.taxAmount)}</dd></div>}
            <div className="flex justify-between text-sm font-bold"><dt>Total</dt><dd>{formatGHS(r.total)}</dd></div>
            {r.payments.map((p, n) => (
              <div key={n}><div className="flex justify-between"><dt>Paid: {p.label}</dt><dd>{formatGHS(p.tendered ?? p.amount)}</dd></div>
                {p.change && Number(p.change) > 0 && <div className="flex justify-between"><dt>Change</dt><dd>{formatGHS(p.change)}</dd></div>}</div>
            ))}
          </dl>
          <p className="mt-2 text-center text-xs">Thank you!</p>
        </div>

        <div className="no-print mt-3 flex flex-wrap gap-2">
          <button className={btnGhost} onClick={() => window.print()}>Print</button>
          <button className={btnGhost} onClick={downloadPdf}>Download PDF</button>
        </div>
        <div className="no-print mt-4 border-t border-rule pt-3">
          <label className="block text-sm font-medium">Send receipt by SMS
            <input inputMode="tel" placeholder="024 123 4567" className={inputCls} value={smsPhone} onChange={e => setPhone(e.target.value)} /></label>
          <p className="mt-1 text-xs text-ink-soft">{smsLine(r.sms)}</p>
          <button className={`${btnPrimary} mt-2`} disabled={busy || !smsPhone.trim()} onClick={sendSms}>{busy ? "Sending…" : r.sms ? "Resend SMS" : "Send SMS"}</button>
        </div>
        <div className="no-print mt-4 text-right"><button className={justSold ? btnPrimary : btnGhost} autoFocus onClick={onClose}>{justSold ? "New sale" : "Close"}</button></div>
      </>)}
    </Modal>
  );
}
