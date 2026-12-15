import { Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function SellerLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-20 border-b border-rule bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-leaf text-sm font-bold text-white">KP</div>
            <div>
              <div className="font-bold leading-tight text-ink">KPORGAS Enterprise</div>
              <div className="text-xs text-ink-soft">Product catalogue</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden font-medium text-ink sm:inline">{user?.name}</span>
            <button
              onClick={logout}
              className="rounded-lg border border-rule px-3 py-2 font-medium text-leaf transition hover:border-leaf hover:bg-leaf/5"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-8"><Outlet /></main>
    </div>
  );
}
