import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Entries for later phases are listed but disabled so the Manager sees the roadmap, not dead links.
const nav = [
  { to: "/manager", label: "Dashboard", end: true, ready: true },
  { to: "/manager/sales", label: "Sales", ready: true },
  { to: "/manager/returns", label: "Returns & refunds", ready: true },
  { to: "/manager/inventory", label: "Inventory", ready: true },
  { to: "/manager/transfers", label: "Transfers", ready: true },
  { to: "/manager/stock-history", label: "Stock history", ready: true },
  { to: "/manager/purchases", label: "Purchases", ready: true },
  { to: "/manager/suppliers", label: "Suppliers", ready: true },
  { to: "/manager/products", label: "Products", ready: true },
  { to: "/manager/categories", label: "Categories", ready: true },
  { to: "/manager/expenses", label: "Expenses", ready: true },
  { to: "/manager/daily", label: "Daily closing", ready: true },
  { to: "/manager/stock-audit", label: "Stock audit", ready: true },
  { to: "/manager/reports", label: "Reports", ready: true },
  { to: "/manager/branches", label: "Branches", ready: true },
  { to: "/manager/sellers", label: "Sellers", ready: true },
  { to: "/manager/payments", label: "Payments", ready: true },
  { to: "/manager/sms-logs", label: "SMS log", ready: true },
  { to: "/manager/audit-log", label: "Audit log", ready: true },
  { to: "/manager/profile", label: "Manager profile", ready: true },
  { to: "/manager/discounts-tax", label: "Payment settings", ready: true },
];

export function ManagerLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-ink text-white md:w-60 md:min-h-screen md:flex md:flex-col">
        <div className="px-5 py-4 border-b border-ink-line">
          <div className="text-lg font-bold tracking-tight">KPORGAS</div>
          <div className="text-xs text-white/60">Enterprise · Manager</div>
        </div>
        <nav aria-label="Main" className="flex md:flex-col gap-1 overflow-x-auto p-2 md:p-3 md:flex-1">
          {nav.map(n => n.ready ? (
            <NavLink key={n.label} to={n.to} end={n.end}
              className={({ isActive }) => `whitespace-nowrap rounded px-3 py-2 text-sm font-medium ${isActive ? "bg-marigold text-ink" : "hover:bg-ink-soft"}`}>
              {n.label}
            </NavLink>
          ) : (
            <span key={n.label} aria-disabled="true" title="Coming in a later phase"
              className="whitespace-nowrap rounded px-3 py-2 text-sm text-white/35 cursor-not-allowed">{n.label}</span>
          ))}
        </nav>
        <div className="hidden md:block border-t border-ink-line p-4 text-sm">
          <div className="font-medium">{user?.name}</div>
          <button onClick={logout} className="mt-1 text-white/70 underline hover:text-white">Sign out</button>
        </div>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="md:hidden flex items-center justify-between border-b border-rule bg-white px-4 py-2 text-sm">
          <span>{user?.name}</span>
          <button onClick={logout} className="underline">Sign out</button>
        </header>
        <main className="p-4 md:p-8 max-w-6xl"><Outlet /></main>
      </div>
    </div>
  );
}
