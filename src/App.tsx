import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { ManagerLayout } from "./layouts/ManagerLayout";
import { SellerLayout } from "./layouts/SellerLayout";
import { ProtectedRoute, homeFor } from "./routes/ProtectedRoute";

const LoginPage = lazy(() => import("./pages/LoginPage").then(module => ({ default: module.LoginPage })));
const BranchesPage = lazy(() => import("./pages/manager/BranchesPage").then(module => ({ default: module.BranchesPage })));
const CategoriesPage = lazy(() => import("./pages/manager/CategoriesPage").then(module => ({ default: module.CategoriesPage })));
const ProductsPage = lazy(() => import("./pages/manager/ProductsPage").then(module => ({ default: module.ProductsPage })));
const SellersPage = lazy(() => import("./pages/manager/SellersPage").then(module => ({ default: module.SellersPage })));
const ProductSearchPage = lazy(() => import("./pages/seller/ProductSearchPage").then(module => ({ default: module.ProductSearchPage })));
const InventoryPage = lazy(() => import("./pages/manager/InventoryPage").then(module => ({ default: module.InventoryPage })));
const PurchasesPage = lazy(() => import("./pages/manager/PurchasesPage").then(module => ({ default: module.PurchasesPage })));
const StockHistoryPage = lazy(() => import("./pages/manager/StockHistoryPage").then(module => ({ default: module.StockHistoryPage })));
const DiscountsTaxPage = lazy(() => import("./pages/manager/DiscountsTaxPage").then(module => ({ default: module.DiscountsTaxPage })));
const SalesPage = lazy(() => import("./pages/manager/SalesPage").then(module => ({ default: module.SalesPage })));
const DailyReportPage = lazy(() => import("./pages/manager/DailyReportPage").then(module => ({ default: module.DailyReportPage })));
const ExpensesPage = lazy(() => import("./pages/manager/ExpensesPage").then(module => ({ default: module.ExpensesPage })));
const ReportsPage = lazy(() => import("./pages/manager/ReportsPage").then(module => ({ default: module.ReportsPage })));
const TransfersPage = lazy(() => import("./pages/manager/TransfersPage").then(module => ({ default: module.TransfersPage })));
const ReturnsPage = lazy(() => import("./pages/ReturnsPage").then(module => ({ default: module.ReturnsPage })));
const ManagerDashboard = lazy(() => import("./pages/manager/ManagerDashboard").then(module => ({ default: module.ManagerDashboard })));
const AuditLogsPage = lazy(() => import("./pages/manager/AuditLogsPage").then(module => ({ default: module.AuditLogsPage })));
const ManagerProfilePage = lazy(() => import("./pages/manager/ManagerProfilePage").then(module => ({ default: module.ManagerProfilePage })));
const StockAuditPage = lazy(() => import("./pages/manager/StockAuditPage").then(module => ({ default: module.StockAuditPage })));

function Root() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? homeFor(user.role) : "/login"} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<p role="status" className="p-4 text-sm text-ink-soft">Loading page…</p>}>
      <Routes>
        <Route path="/" element={<Root />} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute role="MANAGER" />}>
          <Route path="/manager" element={<ManagerLayout />}>
            <Route index element={<ManagerDashboard />} />
            <Route path="branches" element={<BranchesPage />} />
            <Route path="sellers" element={<SellersPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="stock-history" element={<StockHistoryPage />} />
            <Route path="purchases" element={<PurchasesPage />} />
            <Route path="sales" element={<SalesPage />} />
            <Route path="discounts-tax" element={<DiscountsTaxPage />} />
            <Route path="transfers" element={<TransfersPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="returns" element={<ReturnsPage manager />} />
            <Route path="daily" element={<DailyReportPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="stock-audit" element={<StockAuditPage />} />
            <Route path="audit-log" element={<AuditLogsPage />} />
            <Route path="profile" element={<ManagerProfilePage />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute role="SELLER" />}>
          <Route path="/seller" element={<SellerLayout />}>
            <Route index element={<Navigate to="/seller/products" replace />} />
            <Route path="products" element={<ProductSearchPage />} />
            <Route path="*" element={<Navigate to="/seller/products" replace />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
