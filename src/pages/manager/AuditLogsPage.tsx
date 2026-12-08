import { useState } from "react";
import { PageHeader, Pager, TableWrap, Td, Th, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { AuditLogRow, Paged } from "../../types";

export function AuditLogsPage() {
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi<{ logs: AuditLogRow[] } & Paged>(
    "/audit-logs",
    { action: action || undefined, entity: entity || undefined, page, pageSize: 25 },
  );

  return (
    <div>
      <PageHeader title="Audit log" />
      <p className="mt-1 text-sm text-ink-soft">Review recorded actions across the system.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="text-sm">Action
          <input aria-label="Filter by action" className={`${inputCls} !mt-0`} value={action}
            onChange={e => { setAction(e.target.value); setPage(1); }} placeholder="e.g. STOCK_ADDED" />
        </label>
        <label className="text-sm">Entity
          <input aria-label="Filter by entity" className={`${inputCls} !mt-0`} value={entity}
            onChange={e => { setEntity(e.target.value); setPage(1); }} placeholder="e.g. product" />
        </label>
      </div>
      {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      {loading && !data ? <p className="mt-4 text-sm" role="status">Loading…</p> : data && (<>
        <TableWrap>
          <thead><tr><Th>When</Th><Th>User</Th><Th>Action</Th><Th>Entity</Th><Th>Record</Th><Th>IP address</Th><Th>Details</Th></tr></thead>
          <tbody>
            {data.logs.length === 0 && <tr><Td className="text-ink-soft">No audit events found.</Td><Td /><Td /><Td /><Td /><Td /><Td /></tr>}
            {data.logs.map(log => (
              <tr key={log.id}>
                <Td className="whitespace-nowrap">{new Date(log.createdAt).toLocaleString("en-GH")}</Td>
                <Td>{log.actor}</Td>
                <Td className="whitespace-nowrap">{log.action}</Td>
                <Td>{log.entity ?? "—"}</Td>
                <Td>{log.entityId ?? "—"}</Td>
                <Td>{log.ip ?? "—"}</Td>
                <Td>{log.metadata == null ? "—" : (
                  <details>
                    <summary className="cursor-pointer">View</summary>
                    <pre className="mt-1 max-w-md whitespace-pre-wrap break-all text-xs">{JSON.stringify(log.metadata, null, 2)}</pre>
                  </details>
                )}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <Pager meta={data} onPage={setPage} />
      </>)}
    </div>
  );
}
