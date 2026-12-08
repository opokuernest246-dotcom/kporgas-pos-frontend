import { useState } from "react";
import { TRANSFER_STATUS, TransferDetail } from "../../components/TransferDetail";
import { btnGhost } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { Paged, Transfer } from "../../types";

export function IncomingTransfersPage() {
  const { data, error, reload } = useApi<{ transfers: Transfer[] } & Paged>("/transfers", { pageSize: 30 });
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div>
      <h1 className="text-2xl font-semibold">Incoming stock</h1>
      <p className="mt-1 text-sm text-ink-soft">When goods arrive at your branch, open the transfer and enter exactly what you received. Report anything missing to the Manager.</p>
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      <ul className="mt-4 divide-y divide-rule border border-rule bg-white">
        {data?.transfers.map(t => (
          <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div><div className="font-medium">{t.reference} from {t.fromBranch.name}</div>
              <div className="text-sm text-ink-soft">{t.items.map(i => `${i.productName} ×${i.dispatchedQty || i.requestedQty}`).join(", ")} · {TRANSFER_STATUS[t.status]}</div></div>
            <button className={btnGhost} onClick={() => setOpen(t.id)}>{t.status === "IN_TRANSIT" || t.status === "PARTIALLY_RECEIVED" ? "Receive" : "View"}</button>
          </li>))}
        {data && data.transfers.length === 0 && <li className="px-4 py-3 text-sm text-ink-soft">Nothing is on its way to your branch.</li>}
      </ul>
      {open !== null && <TransferDetail id={open} manager={false} onClose={() => setOpen(null)} onChanged={reload} />}
    </div>
  );
}
