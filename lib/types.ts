// Shapes returned by the pos_system API. Money (BigDecimal) arrives as a JSON number,
// dates (LocalDate / LocalDateTime) as ISO strings without a time zone.

export type Role = "ADMIN" | "CASHIER";
export type PaymentMethod = "CASH" | "CARD" | "QR";
export type SaleStatus = "COMPLETED" | "PARTLY_REFUNDED" | "REFUNDED" | "VOIDED";

export interface User {
  id: number;
  username: string;
  fullName: string | null;
  role: Role;
  enabled: boolean;
  createdAt: string;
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
  availableUnit: number;
  salePrice: number | null;
  imagePath: string | null;
  barcode: string | null;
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
}

export interface Receipt {
  saleId: number;
  saleDate: string;
  cashierName: string | null;
  items: ReceiptLine[];
  subtotal: number;
  discountAmount: number | null;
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
  }[];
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
  productSold: { productId: number; numberOfUnit: number }[];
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
  updatedAt?: string | null;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  createdAt: string;
  visits: number;
  totalSpent: number;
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
  expectedCash: number;
  countedUsd: number | null;
  countedKhr: number | null;
  countedCash: number | null;
  difference: number | null;
  exchangeRate: number | null;
  note: string | null;
}

export type MovementType = "RECEIVED" | "SOLD" | "REFUNDED" | "ADJUSTED";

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
