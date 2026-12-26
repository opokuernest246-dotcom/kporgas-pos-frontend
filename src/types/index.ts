export type Role = "MANAGER" | "SELLER";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  branchId: number | null;
}

export interface Branch {
  id: number;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  isActive: boolean;
  sellerCount?: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: { path: string; message: string }[] };
}

export interface Paged { page: number; pageSize: number; total: number; totalPages: number }

export interface Category { id: number; name: string; isActive: boolean; productCount?: number }

export interface Product {
  id: number; name: string; categoryId: number;
  costPrice?: string; // present for Managers only
  sellingPrice: string; minStockLevel: number; isActive: boolean;
  category: { id: number; name: string };
}

export interface UserRow {
  id: number; name: string; email: string; role: Role; branchId: number | null; isActive: boolean;
  lastLoginAt: string | null; branch: { id: number; code: string; name: string } | null;
}

export type StockState = "OK" | "LOW" | "OUT";
export interface StockItem {
  id: number; branchId: number; branchName: string; productId: number; productName: string; categoryName: string;
  quantity: number; available: number; minStockLevel: number; state: StockState; sellingPrice: string;
  receivedQty?: number; soldQty?: number;
  reservedQty?: number; damagedQty?: number; costPrice?: string; stockValue?: string; isActive?: boolean; // Manager only
}
export interface CompanyStockItem {
  productId: number; productName: string; categoryName: string; quantity: number; damagedQty: number;
  minStockLevel: number; state: StockState; sellingPrice: string; stockValue: string; isActive: boolean;
  branchQuantity: number; branchReservedQty: number; branchDamagedQty: number;
  branches: { id: number; branchId: number; branchName: string; quantity: number; reservedQty: number; damagedQty: number }[];
}
export interface StockDistribution {
  id: number; transferId: number; reference: string | null; status: string; dispatchedAt: string | null;
  productId: number; productName: string; fromBranchName: string; toBranchId: number; toBranchName: string;
  quantity: number; receivedQty: number;
}
export interface InventorySummary {
  total: { units: number; damaged: number; value: string; sellingValue: string; profit: string; outOfStock: number; lowStock: number;
    inTransitUnits: number; inTransitValue: string; companyUnits: number; companyValue: string; companySellingValue: string; companyProfit: string };
  branches: { branchId: number; branchName: string; units: number; damaged: number; value: string; sellingValue: string; profit: string; outOfStock: number; lowStock: number }[];
}
export interface NewArrival {
  purchaseId: number; purchaseItemId: number; purchaseDate: string; invoiceRef: string | null;
  warehouseBranchId: number; warehouseBranchName: string; productId: number; productName: string;
  quantityReceived: number; allocatedQty: number; remainingQty: number;
}
export interface Matrix {
  branches: { id: number; name: string; code: string }[];
  rows: { productId: number; name: string; category: string; minStockLevel: number; stock: Record<string, number>; total: number }[];
}
export interface Movement {
  id: string; createdAt: string; type: string; quantityChange: number; balanceAfter: number;
  branchId: number; branchName: string; productId: number; productName: string; createdBy: string | null;
}
export interface PurchaseItem { id: number; productId: number; productName: string; quantityOrdered: number; quantityReceived: number; unitCost: string }
export interface Purchase {
  id: number; status: "ORDERED" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED"; invoiceRef: string | null; notes: string | null;
  purchaseDate: string; totalCost: string; branch: { id: number; name: string }; items: PurchaseItem[];
}

export interface SaleItemRow { id: number; productId: number; productName: string; quantity: number; unitPrice: string; lineTotal: string }
export interface PaymentRow { id: number; method: "CASH" | "MOBILE_MONEY" | "CARD" | "OTHER"; methodLabel: string | null; status: string; amount: string; amountTendered: string | null; changeGiven: string | null; paidAt: string | null }
export interface Sale {
  id: number; saleNumber: string | null; status: string; createdAt: string; completedAt: string | null; receiptNumber: string | null; customerPhone: string | null;
  subtotal: string; discountName: string | null; discountAmount: string; taxName: string | null; taxRatePercent: string | null; taxMode: string | null;
  taxAmount: string; total: string; seller: { id: number; name: string }; branch: { id: number; name: string; code: string };
  items: SaleItemRow[]; payments: PaymentRow[];
}
export interface Quote {
  lines: { productId: number; name: string; unitPrice: string; quantity: number; lineTotal: string; available: number; insufficient: boolean }[];
  subtotal: string; discountName: string | null; discountAmount: string; taxName: string | null; taxMode: string; taxRatePercent: string | null; taxAmount: string; total: string;
}
export interface DiscountRule { id: number; name: string; type: "PERCENT" | "FIXED"; value: string; startsAt: string | null; endsAt: string | null; isActive: boolean }
export interface SalesSummary {
  period: string; count: number; total: string; discounts: string; taxes: string;
  byMethod: { method: string; count: number; total: string }[]; byBranch: { branchId: number; branchName: string; count: number; total: string }[];
}
export interface TaxConfig { enabled: boolean; name: string; ratePercent: string; mode: "EXCLUSIVE" | "INCLUSIVE" }

export interface ReceiptData {
  saleId: number; companyName: string; branchName: string; receiptNumber: string; saleNumber: string; issuedAt: string; sellerName: string; customerPhone: string | null;
  items: { name: string; quantity: number; unitPrice: string; lineTotal: string }[];
  subtotal: string; discountName: string | null; discountAmount: string; taxName: string | null; taxRatePercent: string | null; taxMode: string | null; taxAmount: string; total: string;
  payments: { method: string; label: string; amount: string; tendered: string | null; change: string | null }[];
}
export interface AuditLogRow {
  id: string; createdAt: string; actor: string; action: string; entity: string | null; entityId: string | null; ip: string | null; metadata: unknown;
}

export interface TransferItem { id: number; productId: number; productName: string; requestedQty: number; approvedQty: number; dispatchedQty: number; receivedQty: number; writtenOffQty: number; outstandingQty: number }
export interface BranchRef { id: number; name: string; code: string }
export interface Transfer {
  id: number; reference: string | null; status: string; fromBranch: BranchRef; toBranch: BranchRef;
  requestedBy: string | null; approvedBy: string | null; dispatchedBy: string | null; receivedBy: string | null;
  requestedAt: string; approvedAt: string | null; dispatchedAt: string | null; receivedAt: string | null;
  discrepancyNotes: string | null; items: TransferItem[];
}
export interface ExpenseRow { id: number; branchId: number; branchName: string; category: string; amount: string; expenseDate: string; reference: string | null; notes: string | null; voided: boolean }
export interface CapitalOperation {
  id: number; branchId: number | null; branchName: string; periodStart: string; periodEnd: string;
  oldCapital: string; cashIn: string; newLoad: string; expenses: string; newCapital: string; actualCapital: string;
}
export interface FishingEquipmentProduct {
  id: number; name: string; unitPrice: string; isActive: boolean; createdAt: string;
}
export interface FishingEquipmentActivity {
  id: number; productId: number; productName?: string; activityDate: string;
  quantitySold: number | null; unitPrice: string; productAmount: string | null;
  messagesReceived: number; actualSalesAmount: string | null;
}
export interface FishingEquipmentReport {
  period: { from: string; to: string };
  totals: { amountReceived: string };
  cashIns: FishingEquipmentCashIn[];
}
export interface FishingEquipmentRecordItem {
  productId: number; productName: string; quantity: number; unitPrice: string; productAmount: string;
}
export interface FishingEquipmentRecord {
  id: number; recordDate: string; reference: string | null; totalAmount: string;
  createdAt: string; updatedAt: string; items: FishingEquipmentRecordItem[];
}
export interface FishingEquipmentCashIn {
  id: number; cashDate: string; amount: string; createdAt: string;
}
export interface ReturnRow {
  id: number; saleId: number; saleNumber: string | null; saleTotal: string; branch: { id: number; name: string }; status: "REQUESTED" | "APPROVED" | "REJECTED";
  requestedBy: string | null; decidedBy: string | null; decisionNote: string | null; requestedAt: string; decidedAt: string | null;
  items: { id: number; saleItemId: number; productName: string; quantity: number; condition: "SELLABLE" | "DAMAGED"; unitPrice: string; lineRefund: string | null }[];
  refund: { amount: string; taxAmount: string; method: string; reference: string | null; processedAt: string } | null;
}
