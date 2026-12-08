import { z } from "zod";

const money = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount with at most 2 decimals.");

export const branchSchema = z.object({
  code: z.string().trim().min(2, "At least 2 characters.").max(20).regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, - or _ only."),
  name: z.string().trim().min(2, "Enter the branch name.").max(120),
  address: z.string().trim().max(255),
  phone: z.string().trim().max(30),
});
export type BranchForm = z.infer<typeof branchSchema>;

export const sellerSchema = z.object({
  name: z.string().trim().min(2, "Enter the seller's name.").max(120),
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(12, "Use at least 12 characters.").max(128),
  branchId: z.string().min(1, "Choose a branch."),
});
export type SellerForm = z.infer<typeof sellerSchema>;

export const passwordSchema = z.object({ password: z.string().min(12, "Use at least 12 characters.").max(128) });
export const assignSchema = z.object({ branchId: z.string().min(1, "Choose a branch.") });
export const categorySchema = z.object({ name: z.string().trim().min(2, "Enter a category name.").max(120) });

export const productSchema = z.object({
  name: z.string().trim().min(2, "Enter the product name.").max(190),
  categoryId: z.string().min(1, "Choose a category."),
  description: z.string().trim().max(2000),
  costPrice: money,
  sellingPrice: money.refine(v => Number(v) > 0, "Selling price must be above 0."),
  minStockLevel: z.string().trim().regex(/^\d+$/, "Enter a whole number."),
  isActive: z.boolean(),
});
export type ProductForm = z.infer<typeof productSchema>;

const whole = (msg = "Enter a whole number.") => z.string().trim().regex(/^\d+$/, msg);
const positive = z.string().trim().regex(/^[1-9]\d*$/, "Enter a whole number above 0.");

export const addStockSchema = z.object({
  branchId: z.string().min(1, "Choose a branch."), productId: z.string().min(1, "Choose a product."),
  quantity: positive, reason: z.string().trim().max(255),
});
export const adjustSchema = z.object({
  newQuantity: whole("Enter the counted quantity."), reason: z.string().trim().min(3, "A reason is required.").max(255),
});
export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Enter the supplier name.").max(150),
  phone: z.string().trim().max(30),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email.")]),
  address: z.string().trim().max(255),
});
export type SupplierForm = z.infer<typeof supplierSchema>;

export const purchaseSchema = z.object({
  supplierId: z.string().min(1, "Choose a supplier."), branchId: z.string().min(1, "Choose the receiving branch."),
  invoiceRef: z.string().trim().max(80), purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  notes: z.string().trim().max(500),
  items: z.array(z.object({ productId: z.string().min(1, "Choose a product."), quantity: positive, unitCost: money }))
    .min(1, "Add at least one product."),
});
export type PurchaseForm = z.infer<typeof purchaseSchema>;

export const taxSchema = z.object({
  enabled: z.boolean(),
  name: z.string().trim().min(1, "Enter a name, e.g. VAT.").max(40),
  ratePercent: z.string().trim().regex(/^\d{1,3}(\.\d{1,2})?$/, "Enter a rate with at most 2 decimals.").refine(v => Number(v) <= 100, "Rate cannot exceed 100."),
  mode: z.enum(["EXCLUSIVE", "INCLUSIVE"]),
});
export type TaxForm = z.infer<typeof taxSchema>;

export const discountSchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(120),
  type: z.enum(["PERCENT", "FIXED"]),
  value: money.refine(v => Number(v) > 0, "Value must be above 0."),
  startsAt: z.string(), endsAt: z.string(), isActive: z.boolean(),
}).superRefine((v, ctx) => {
  if (v.type === "PERCENT" && Number(v.value) > 100) ctx.addIssue({ code: "custom", path: ["value"], message: "A percentage cannot exceed 100." });
});
export type DiscountForm = z.infer<typeof discountSchema>;

export const transferSchema = z.object({
  fromBranchId: z.string().min(1, "Choose the sending branch."), toBranchId: z.string().min(1, "Choose the receiving branch."),
  reason: z.string().trim().min(3, "Give a reason.").max(255),
  items: z.array(z.object({ productId: z.string().min(1, "Choose a product."), quantity: positive })).min(1, "Add at least one product."),
}).superRefine((v, ctx) => { if (v.fromBranchId && v.fromBranchId === v.toBranchId) ctx.addIssue({ code: "custom", path: ["toBranchId"], message: "A branch cannot transfer stock to itself." }); });
export type TransferForm = z.infer<typeof transferSchema>;

export const expenseSchema = z.object({
  branchId: z.string().min(1, "Choose a branch."), category: z.string().min(1, "Choose a category."),
  description: z.string().trim().min(2, "Describe the expense.").max(255),
  amount: money.refine(v => Number(v) > 0, "Amount must be above 0."), expenseDate: z.string().min(1, "Choose a date."),
  reference: z.string().trim().max(80), notes: z.string().trim().max(500),
});
export type ExpenseForm = z.infer<typeof expenseSchema>;
