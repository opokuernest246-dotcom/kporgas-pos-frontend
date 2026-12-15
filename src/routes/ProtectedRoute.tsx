import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types";

export const homeFor = (role: Role) => (role === "MANAGER" ? "/manager" : "/seller/products");

/** UI guard only. The backend enforces every permission independently. */
export function ProtectedRoute({ role }: { role: Role }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-ink-soft" role="status">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
