// Shapes returned by the pos_system API. Money (BigDecimal) arrives as a JSON number,
// dates (LocalDate / LocalDateTime) as ISO strings without a time zone.

export type Role = "ADMIN" | "CASHIER";
/** SPLIT (several ways) and CREDIT (goods returned in an exchange) are only ever set by the server. */
export type PaymentMethod = "CASH" | "CARD" | "QR" | "SPLIT" | "CREDIT";
export type SaleStatus = "COMPLETED" | "PARTLY_REFUNDED" | "REFUNDED" | "VOIDED";

export interface User {
  id: number;
  username: string;
  fullName: string | null;
  role: Role;
  enabled: boolean;
  createdAt: string;
  /** Null for the main branch. */
  branchId: number | null;
  branchName: string | null;
}

export interface Session {
  token: string;
  expiresAt: string;
  user: User;
}

export interface Paged<T> {
  list: T[];
  pagination: {
    pageNumber: number;
    pageSize: number;
    totalPages: number;
    totalElements: number;
    first: boolean;
    last: boolean;
    empty: boolean;
  };
}

export interface Product {
  id: number;
  name: string;
  brandName: string | null;
  modelName: string | null;
  colorName: string | null;
  brandId: number | null;
  /** Units in all branches together. */
  availableUnit: number;
  /** Units in your own branch: what the register can sell. */
  branchUnit: number;
  salePrice: number | null;
  /** Today's price while a promotion runs, else null. */
  promoPrice: number | null;
  promoName: string | null;
  /** Each unit is sold with its IMEI. */
  tracksSerial: boolean;
  warrantyMonths: number | null;
  imagePath: string | null;
  barcode: string | null;
  /** False once discontinued. */
  active: boolean;
}

/** What the server records when stock is received. */
export interface StockReceipt {
  id: number;
  importUnit: number;
  pricePerUnit: number;
  dateImport: string;
}

export interface Brand {
  id: number;
  name: string;
}

export interface Model {
  id: number;
  brandId: number;
  name: string;
}

export interface Color {
  id: number;
  name: string;
}

export interface ReceiptLine {
  productId: number;
  productName: string;
  unit: number;
  unitPrice: number;
  amount: number;
  imagePath: string | null;
  /** Given by hand, and by a promotion; both already taken off amount. */
  discountAmount: number;
  promotionAmount: number;
  promotionName: string | null;
  serials: string[];
  warrantyUntil: string | null;
}

export interface PaymentPart {
  method: PaymentMethod;
  amount: number;
  khqrPaymentId?: number | null;
}

export interface Receipt {
  /** Set on the slip of a sale made without a connection, which has no number yet. */
  offline?: boolean;
  payments: PaymentPart[];
  pointsEarned: number;
  pointsRedeemed: number;
  pointsDiscount: number;
  /** The customer's points now. */
  customerPoints: number | null;
  branchName: string | null;
  exchangeOfSaleId: number | null;
  saleId: number;
  saleDate: string;
  cashierName: string | null;
  items: ReceiptLine[];
  subtotal: number;
  discountAmount: number | null;
  discountApprovedBy: string | null;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  amountPaid: number | null;
  changeAmount: number | null;
  status: SaleStatus;
  /** VAT percent and amount; the amount is already in totalAmount. */
  taxRate: number;
  taxAmount: number;
  /** Riel per dollar at the time of the sale; the riel figures are rounded to 100. Null on old sales. */
  exchangeRate: number | null;
  totalKhr: number | null;
  amountPaidKhr: number | null;
  changeKhr: number | null;
  customerId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  refundedAmount: number;
  refunds: Refund[];
}

export interface Refund {
  id: number;
  refundDate: string;
  /** A void cancels the whole sale; a refund gives back some or all of it. */
  kind: "REFUND" | "VOID";
  reason: string | null;
  userName: string | null;
  amount: number;
  taxAmount: number | null;
  items: {
    productId: number;
    productName: string;
    units: number;
    amount: number;
    serials: string[];
  }[];
  method: PaymentMethod | null;
}

export interface SaleRow {
  saleId: number;
  saleDate: string;
  cashierName: string | null;
  itemCount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  refundedAmount: number;
  customerName: string | null;
}

export interface NewSale {
  productSold: SoldLine[];
  /** Split payment: card or QR parts. paymentMethod pays the rest. */
  otherPayments?: PaymentPart[];
  redeemPoints?: number;
  /** Made by the till: sending the same sale twice sells it once. */
  clientId?: string;
  /** Made without a connection, at saleDate. */
  offline?: boolean;
  /** The total on screen; the server refuses the sale if it works out another one. */
  expectedTotal?: number;
  paymentMethod: PaymentMethod;
  /** Dollars handed over; for cash it can be combined with amountPaidKhr. */
  amountPaid?: number;
  amountPaidKhr?: number;
  customerId?: number;
  discountAmount?: number;
  discountPercent?: number;
  /** yyyy-MM-ddTHH:mm:ss, local shop time. Defaults to now on the server. */
  saleDate?: string;
  /** A QR sale paid by Bakong KHQR: the payment, once PAID, for exactly the total. */
  khqrPaymentId?: number;
  /** An admin's sign-in, for a cashier's discount above the limit. */
  discountApproval?: Approval;
}

export interface SoldLine {
  productId: number;
  numberOfUnit: number;
  serials?: string[];
  discountAmount?: number;
}

export interface Approval {
  username: string;
  password: string;
}

export interface SalesSummary {
  from: string;
  to: string;
  numberOfSales: number;
  unitsSold: number;
  subtotal: number;
  discounts: number;
  taxes: number;
  numberOfRefunds: number;
  refunds: number;
  /** Sale totals (tax included) minus refunds. */
  revenue: number;
  averageSale: number;
  costOfGoods: number;
  grossProfit: number;
  unitsWithoutCost: number;
  revenueByPaymentMethod: Partial<Record<PaymentMethod, number>>;
  expenses: number;
  netProfit: number;
}

export interface DailySales {
  date: string;
  numberOfSales: number;
  revenue: number;
}

export interface TopProduct {
  productId: number;
  productName: string;
  unitsSold: number;
  salesAmount: number;
  imagePath: string | null;
}

export interface LowStock {
  productId: number;
  productName: string;
  availableUnit: number;
  salePrice: number | null;
  imagePath: string | null;
}

export interface StoreSettings {
  storeName: string;
  address: string | null;
  phone: string | null;
  receiptFooter: string | null;
  /** VAT percent added after the discount; 0 for none. */
  taxRate: number;
  /** Riel for one US dollar. */
  exchangeRate: number;
  /** Percent of the subtotal a cashier may take off without an admin. */
  maxCashierDiscount: number;
  /** Points a customer earns per dollar; 0 turns points off. */
  pointsPerDollar: number;
  /** Dollars one point takes off. */
  pointValue: number;
  updatedAt?: string | null;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  createdAt: string;
  visits: number;
  totalSpent: number;
  points: number;
  lastVisit: string | null;
}

/** Dollars throughout. difference is counted minus expected: above 0 over, below 0 short. */
export interface Shift {
  id: number;
  cashierId: number;
  cashierName: string | null;
  openedAt: string;
  closedAt: string | null;
  openingCash: number;
  numberOfSales: number;
  salesTotal: number;
  cashSales: number;
  cashRefunds: number;
  /** Put in and taken out by hand. */
  cashIn: number;
  cashOut: number;
  expectedCash: number;
  countedUsd: number | null;
  countedKhr: number | null;
  countedCash: number | null;
  difference: number | null;
  exchangeRate: number | null;
  note: string | null;
}

export interface CashMovement {
  id: number;
  type: "IN" | "OUT";
  amount: number;
  reason: string;
  userName: string | null;
  createdAt: string;
}

export type OrderRefundMethod = "TRANSFER" | "CASH";

export type MovementType = "RECEIVED" | "SOLD" | "REFUNDED" | "ADJUSTED" | "TRANSFERRED";

export interface StockMovement {
  id: number;
  type: MovementType;
  /** Signed: received and refunded add, sold and most adjustments take away. */
  quantity: number;
  balanceAfter: number;
  createdAt: string;
  userName: string | null;
  note: string | null;
  /** The sale behind a sale or refund, or the stock receipt. */
  referenceId: number | null;
  branchName: string | null;
}

export type OrderStatus = "PENDING" | "CONFIRMED" | "READY" | "COMPLETED" | "CANCELLED";

/** A product as the public shop shows it: unitsLeft is only set when 5 or fewer remain. */
export interface ShopProduct {
  id: number;
  name: string;
  brandName: string | null;
  modelName: string | null;
  colorName: string | null;
  price: number;
  imagePath: string | null;
  /** The usual price while a promotion makes price lower. */
  originalPrice: number | null;
  inStock: boolean;
  unitsLeft: number | null;
}

export interface ShopInfo {
  storeName: string;
  address: string | null;
  phone: string | null;
  taxRate: number;
  exchangeRate: number | null;
  /** Orders can be paid in advance by Bakong KHQR. */
  khqr: boolean;
}

export type KhqrStatus = "PENDING" | "PAID" | "EXPIRED";

/** How the shopper chose to pay at checkout. */
export type OrderPayment = "COUNTER" | "KHQR";

/** A Bakong KHQR shown to a customer, and whether it has been paid. */
export interface Khqr {
  id: number;
  /** The text to draw as a QR code. */
  qr: string;
  amount: number;
  currency: string;
  merchantName: string;
  billNumber: string;
  status: KhqrStatus;
  createdAt: string;
  expiresAt: string;
  /** Counted by the server when it answered; 0 once the QR can't be paid. */
  secondsLeft: number;
  paidAt: string | null;
}

export interface OrderItem {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  /** Staff only: units in stock right now. */
  inStock: number | null;
  imagePath: string | null;
  tracksSerial: boolean;
}

/** The shopper's view of an order, found by its code. The phone is masked. */
export interface ShopOrder {
  code: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string | null;
  customerName: string;
  phone: string;
  note: string | null;
  items: OrderItem[];
  subtotal: number;
  taxRate: number;
  estimatedTotal: number;
  cancelReason: string | null;
  /** Set when paid in advance by KHQR. */
  paidAt: string | null;
  paidAmount: number | null;
  payBy: OrderPayment;
}

/** An online order as staff see it; items are only filled in when fetched one by one. */
export interface OnlineOrder {
  id: number;
  code: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string | null;
  customerId: number | null;
  customerName: string;
  phone: string;
  note: string | null;
  units: number;
  subtotal: number;
  items: OrderItem[];
  saleId: number | null;
  cancelReason: string | null;
  /** Set when the shopper paid in advance by KHQR: hand it over without taking money. */
  paidAt: string | null;
  paidAmount: number | null;
  /** What the shopper chose at checkout. */
  payBy: OrderPayment;
  /** Set once the money for a cancelled, paid order was given back. */
  refundedAt: string | null;
  refundMethod: OrderRefundMethod | null;
  refundNote: string | null;
  refundedBy: string | null;
}

/** What POST /products takes. Give modelId or brand + modelName, and colorId or colorName. */
export interface NewProduct {
  /** Leave out to call it "model colour", e.g. "iPhone 15 Black". */
  name?: string;
  modelId?: number;
  brandId?: number;
  brandName?: string;
  modelName?: string;
  colorId?: number;
  colorName?: string;
  salePrice?: number;
  openingStock?: number;
  unitCost?: number;
  barcode?: string;
  imagePath?: string;
}

/** A shopper's own account on the public shop (not staff). */
export interface ShopAccount {
  id: number;
  name: string;
  phone: string;
}

export interface ShopSession {
  token: string;
  expiresAt: string;
  account: ShopAccount;
}

/** What a shopper narrowed the shop down to; every part is optional. */
export interface ShopFilter {
  q?: string;
  brand?: string;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: ShopSort;
}

export type ShopSort = "name" | "price_asc" | "price_desc" | "newest";

export interface SerialUnit {
  serial: string;
  status: "IN_STOCK" | "SOLD" | "REMOVED";
  productId: number;
  productName: string;
  branchName: string | null;
  saleId: number | null;
  saleDate: string | null;
  customerName: string | null;
  warrantyUntil: string | null;
  underWarranty: boolean;
}

export interface Branch {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  main: boolean;
  active: boolean;
}

export interface BranchUnits {
  branchId: number;
  branchName: string;
  units: number;
}

/** A percent off one product, one brand, or everything. Both dates are included. */
export interface Promotion {
  id: number;
  name: string;
  percent: number;
  brandId: number | null;
  brandName: string | null;
  productId: number | null;
  productName: string | null;
  startsOn: string;
  endsOn: string;
  active: boolean;
}

export interface Supplier {
  id: number;
  name: string;
  phone: string | null;
  note: string | null;
  active: boolean;
}

export type PurchaseStatus = "ORDERED" | "PARTLY_RECEIVED" | "RECEIVED" | "CANCELLED";

export interface PurchaseOrder {
  id: number;
  supplierId: number;
  supplierName: string;
  status: PurchaseStatus;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
  total: number;
  /** Only filled in when fetched one by one. */
  items: {
    id: number;
    productId: number;
    productName: string;
    tracksSerial: boolean;
    quantity: number;
    received: number;
    unitCost: number;
  }[];
}

export interface HeldSale {
  id: number;
  label: string;
  /** Only filled in when resumed. */
  cart: string | null;
  itemCount: number;
  total: number;
  userName: string | null;
  createdAt: string;
}

export interface Expense {
  id: number;
  spentOn: string;
  category: string;
  amount: number;
  note: string | null;
  fromDrawer: boolean;
  branchName: string | null;
  userName: string | null;
}

export interface Activity {
  id: number;
  username: string | null;
  action: string;
  detail: string | null;
  createdAt: string;
}

export interface StockCountResult {
  productId: number;
  productName: string;
  expected: number;
  counted: number;
  difference: number;
}

export interface StaffSales {
  branchName: string;
  cashierName: string | null;
  numberOfSales: number;
  salesTotal: number;
}
