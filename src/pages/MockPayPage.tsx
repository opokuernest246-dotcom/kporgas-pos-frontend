import { useState } from "react";
import { useParams } from "react-router-dom";
import { btnGhost, btnPrimary } from "../components/ui";
import { api, errorMessage } from "../services/api";

/** Stand-in for Hubtel's hosted checkout while the system runs in mock mode. It does not exist in production. */
export function MockPayPage() {
  const { reference } = useParams();
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const resolve = async (outcome: "paid" | "failed") => {
    setBusy(true);
    try { const r = await api.post<{ status: string }>(`/payments/mock/${reference}/resolve`, { outcome }); setResult(r.data.status === "SUCCESSFUL" ? "Payment approved. You can close this page." : `Payment status: ${r.data.status.toLowerCase()}.`); }
    catch (e) { setResult(errorMessage(e)); }
    setBusy(false);
  };
  return (
    <div className="mx-auto max-w-sm p-6">
      <p className="rounded bg-marigold/20 px-3 py-2 text-xs">Test checkout. No real money moves.</p>
      <h1 className="mt-4 text-xl font-semibold">Pay KPORGAS ENTERPRISE</h1>
      <p className="mt-1 break-all text-xs text-ink-soft">{reference}</p>
      {result ? <p role="status" className="mt-6">{result}</p> : (
        <div className="mt-6 flex gap-3">
          <button className={btnPrimary} disabled={busy} onClick={() => resolve("paid")}>Approve payment</button>
          <button className={btnGhost} disabled={busy} onClick={() => resolve("failed")}>Decline</button>
        </div>
      )}
    </div>
  );
}
