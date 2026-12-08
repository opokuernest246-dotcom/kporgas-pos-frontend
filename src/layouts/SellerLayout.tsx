import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Deliberately a light top bar (no sidebar) so the Seller workspace looks different from the Manager's.
export function SellerLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="bg-white border-b-4 border-marigold">
        <div className="mx-auto max-w-6xl flex items-center justify-between px-4 py-3">
          <div>
            <div className="font-bold leading-tight">KPORGAS Enterprise</div>
            <div className="text-xs text-ink-soft">Point of sale</div>
          </div>
          <div className="text-right text-sm">
            <div className="font-medium">{user?.name}</div>
            <button onClick={logout} className="text-leaf underline">Sign out</button>
          </div>
        </div>
      </header>
      <nav aria-label="Seller" className="mx-auto max-w-6xl flex flex-wrap gap-4 px-4 pt-3 text-sm font-medium">
        {[["/seller", "Home", true], ["/seller/pos", "Sell", false], ["/seller/sales", "My sales", false], ["/seller/products", "Products", false], ["/seller/stock", "My stock", false], ["/seller/transfers", "Incoming", false], ["/seller/returns", "Returns", false]].map(([to, label, end]) => (
          <NavLink key={String(to)} to={String(to)} end={Boolean(end)} className={({ isActive }) => `pb-1 border-b-2 ${isActive ? "border-leaf text-leaf" : "border-transparent"}`}>{String(label)}</NavLink>
        ))}
      </nav>
      <main className="mx-auto max-w-6xl p-4 md:p-6"><Outlet /></main>
    </div>
  );
}
