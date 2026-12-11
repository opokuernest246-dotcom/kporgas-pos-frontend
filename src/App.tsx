import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { ManagerLayout } from "./layouts/ManagerLayout";
import { SellerLayout } from "./layouts/SellerLayout";
import { LoginPage } from "./pages/LoginPage";
import { BranchesPage } from "./pages/manager/BranchesPage";
import { CategoriesPage } from "./pages/manager/CategoriesPage";
import { ProductsPage } from "./pages/manager/ProductsPage";
import { SellersPage } from "./pages/manager/SellersPage";
import { ProductSearchPage } from "./pages/seller/ProductSearchPage";
import { InventoryPage } from "./pages/manager/InventoryPage";
import { PurchasesPage } from "./pages/manager/PurchasesPage";
import { StockHistoryPage } from "./pages/manager/StockHistoryPage";
import { SuppliersPage } from "./pages/manager/SuppliersPage";
import { DiscountsTaxPage } from "./pages/manager/DiscountsTaxPage";
import { SalesPage } from "./pages/manager/SalesPage";
import { MySalesPage } from "./pages/seller/MySalesPage";
import { PosPage } from "./pages/seller/PosPage";
import { MockPayPage } from "./pages/MockPayPage";
import { PaymentsPage } from "./pages/manager/PaymentsPage";
import { SmsLogsPage } from "./pages/manager/SmsLogsPage";
import { DailyReportPage } from "./pages/manager/DailyReportPage";
import { ExpensesPage } from "./pages/manager/ExpensesPage";
import { ReportsPage } from "./pages/manager/ReportsPage";
import { TransfersPage } from "./pages/manager/TransfersPage";
import { IncomingTransfersPage } from "./pages/seller/IncomingTransfersPage";
import { ReturnsPage } from "./pages/ReturnsPage";
import { MyStockPage } from "./pages/seller/MyStockPage";
import { ManagerDashboard } from "./pages/manager/ManagerDashboard";
import { AuditLogsPage } from "./pages/manager/AuditLogsPage";
import { ManagerProfilePage } from "./pages/manager/ManagerProfilePage";
import { StockAuditPage } from "./pages/manager/StockAuditPage";
import { SellerDashboard } from "./pages/seller/SellerDashboard";
import { ProtectedRoute, homeFor } from "./routes/ProtectedRoute";

function Root() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? homeFor(user.role) : "/login"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Root />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/mock-pay/:reference" element={<MockPayPage />} />
      <Route element={<ProtectedRoute role="MANAGER" />}>
        <Route path="/manager" element={<ManagerLayout />}>
          <Route index element={<ManagerDashboard />} />
          <Route path="branches" element={<BranchesPage />} />
          <Route path="sellers" element={<SellersPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="stock-history" element={<StockHistoryPage />} />
          <Route path="suppliers" element={<SuppliersPage />} />
          <Route path="purchases" element={<PurchasesPage />} />
          <Route path="sales" element={<SalesPage />} />
          <Route path="discounts-tax" element={<DiscountsTaxPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="transfers" element={<TransfersPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="returns" element={<ReturnsPage manager />} />
          <Route path="daily" element={<DailyReportPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="stock-audit" element={<StockAuditPage />} />
          <Route path="sms-logs" element={<SmsLogsPage />} />
          <Route path="audit-log" element={<AuditLogsPage />} />
          <Route path="profile" element={<ManagerProfilePage />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute role="SELLER" />}>
        <Route path="/seller" element={<SellerLayout />}>
          <Route index element={<SellerDashboard />} />
          <Route path="products" element={<ProductSearchPage />} />
          <Route path="stock" element={<MyStockPage />} />
          <Route path="pos" element={<PosPage />} />
          <Route path="transfers" element={<IncomingTransfersPage />} />
          <Route path="returns" element={<ReturnsPage manager={false} />} />
          <Route path="sales" element={<MySalesPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
