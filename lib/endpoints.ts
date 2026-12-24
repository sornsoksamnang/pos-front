import { api, download } from "./api";
import type {
  Activity,
  Approval,
  Branch,
  BranchUnits,
  Expense,
  HeldSale,
  PaymentPart,
  Promotion,
  PurchaseOrder,
  SerialUnit,
  SoldLine,
  StaffSales,
  StockCountResult,
  Supplier,
  CashMovement,
  OrderRefundMethod,
  ShopAccount,
  ShopFilter,
  ShopSession,
  Brand,
  Color,
  Customer,
  DailySales,
  Khqr,
  LowStock,
  Model,
  NewProduct,
  OnlineOrder,
  OrderPayment,
  OrderStatus,
  PaymentMethod,
  ShopInfo,
  ShopOrder,
  ShopProduct,
  NewSale,
  Paged,
  Product,
  Receipt,
  Role,
  SaleRow,
  SalesSummary,
  Session,
  Shift,
  StockMovement,
  StoreSettings,
  StockReceipt,
  TopProduct,
  User,
} from "./types";

export interface DateRange {
  from: string;
  to: string;
}

const paging = (page?: number, limit?: number) => ({ _page: page, _limit: limit });

export const auth = {
  login: (username: string, password: string) => api.post<Session>("/auth/login", { username, password }),
  me: () => api.get<User>("/auth/me"),
  /** Resolves when this is an admin's sign-in; rejects with the reason otherwise. */
  verifyAdmin: (approval: Approval) => api.post<void>("/auth/verify-admin", approval),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.put<void>("/auth/me/password", { currentPassword, newPassword }),
};

export const products = {
  search: (params: { q?: string; inStock?: boolean; discontinued?: boolean; page?: number; limit?: number }) =>
    api.get<Paged<Product>>("/products", {
      q: params.q,
      inStock: params.inStock,
      discontinued: params.discontinued || undefined,
      ...paging(params.page, params.limit),
    }),
  get: (productId: number) => api.get<Product>(`/products/${productId}`),
  byBarcode: (barcode: string) => api.get<Product>(`/products/barcode/${encodeURIComponent(barcode)}`),
  /** One step: model and colour by id (or a new one by name), plus optional price, opening stock, barcode and photo. */
  create: (input: NewProduct) => api.post<Product>("/products", input),
  setBarcode: (productId: number, barcode: string) => api.put<Product>(`/products/${productId}/barcode`, { barcode }),
  /** Discontinue a product (false) or put it back on sale. */
  setActive: (productId: number, active: boolean) => api.put<Product>(`/products/${productId}/active`, { active }),
  adjustStock: (productId: number, quantity: number, reason: string, serials?: string[]) =>
    api.post<StockMovement>(`/products/${productId}/adjust`, { quantity, reason, serials }),
  movements: (productId: number, page: number, limit = 10) =>
    api.get<Paged<StockMovement>>(`/products/${productId}/movements`, paging(page, limit)),
  receiveStock: (
    productId: number,
    importUnit: number,
    importPrice: number,
    more: { serials?: string[]; supplierId?: number } = {},
  ) => api.post<StockReceipt>("/products/importProducts", { productId, importUnit, importPrice, ...more }),
  setTracking: (productId: number, tracksSerial: boolean, warrantyMonths: number) =>
    api.put<Product>(`/products/${productId}/tracking`, { tracksSerial, warrantyMonths }),
  /** IMEI numbers in stock in your branch. */
  serials: (productId: number) => api.get<SerialUnit[]>(`/products/${productId}/serials`),
  addSerials: (productId: number, serials: string[]) => api.post<void>(`/products/${productId}/serials`, { serials }),
  branchUnits: (productId: number) => api.get<BranchUnits[]>(`/branches/stock/${productId}`),
  setPrice: (productId: number, price: number) => api.post<void>(`/products/${productId}/setSalePrice`, { price }),
  /** Uploads (or replaces) the product's photo: JPEG, PNG, WebP or GIF up to 2 MB. Admin only. */
  uploadImage: (productId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.post<Product>(`/products/${productId}/image`, form);
  },
  removeImage: (productId: number) => api.delete<Product>(`/products/${productId}/image`),
};

export const catalog = {
  brands: (name?: string) => api.get<Paged<Brand>>("/brands", { name, ...paging(1, 100) }),
  brandPage: (params: { name?: string; page: number; limit?: number }) =>
    api.get<Paged<Brand>>("/brands", {
      name: params.name,
      ...paging(params.page, params.limit ?? 20),
    }),
  createBrand: (name: string) => api.post<Brand>("/brands", { name }),
  renameBrand: (brandId: number, name: string) => api.put<Brand>(`/brands/${brandId}`, { name }),
  models: (brandId: number) => api.get<Model[]>(`/brands/${brandId}/models`),
  createModel: (brandId: number, name: string) => api.post<{ id: number; name: string }>("/models", { brandId, name }),
  renameModel: (modelId: number, name: string) =>
    api.put<{ id: number; brandId: number; name: string }>(`/models/${modelId}`, { name }),
  colors: () => api.get<Color[]>("/colors"),
  createColor: (name: string) => api.post<Color>("/colors", { name }),
};

export const sales = {
  create: (sale: NewSale) => api.post<Receipt>("/sales", sale),
  list: (range: DateRange, page: number, cashierId?: number, limit = 20) =>
    api.get<Paged<SaleRow>>("/sales", { ...range, cashierId, ...paging(page, limit) }),
  get: (saleId: number) => api.get<Receipt>(`/sales/${saleId}`),
  /** What giving these units back would come to. Changes nothing. */
  refundQuote: (saleId: number, items: SoldLine[]) =>
    api.post<{ amount: number }>(`/sales/${saleId}/refund-quote`, items),
  /** Take goods back and sell others against their value; returns the new receipt. */
  exchange: (saleId: number, returned: { items: SoldLine[]; reason: string }, sale: NewSale) =>
    api.post<Receipt>(`/sales/${saleId}/exchange`, { returned, sale }),
  refund: (saleId: number, items: SoldLine[], reason: string, method?: PaymentMethod) =>
    api.post<Receipt>(`/sales/${saleId}/refunds`, { items, reason, method }),
  void: (saleId: number, reason: string) => api.post<Receipt>(`/sales/${saleId}/void`, { reason }),
};

export const customers = {
  search: (q: string, page: number, limit = 20) =>
    api.get<Paged<Customer>>("/customers", { q, ...paging(page, limit) }),
  get: (customerId: number) => api.get<Customer>(`/customers/${customerId}`),
  sales: (customerId: number, page: number) =>
    api.get<Paged<SaleRow>>(`/customers/${customerId}/sales`, paging(page, 10)),
  create: (input: { name: string; phone?: string }) => api.post<Customer>("/customers", input),
  update: (customerId: number, input: { name: string; phone?: string }) =>
    api.put<Customer>(`/customers/${customerId}`, input),
};

export interface ShiftCount {
  countedUsd: number;
  countedKhr: number;
  note?: string;
}

export const shifts = {
  /** The signed-in user's open shift; undefined when there is none (the API answers 204). */
  current: () => api.get<Shift | undefined>("/shifts/current"),
  open: (openingCash: number) => api.post<Shift>("/shifts", { openingCash }),
  close: (count: ShiftCount) => api.post<Shift>("/shifts/current/close", count),
  closeById: (shiftId: number, count: ShiftCount) => api.post<Shift>(`/shifts/${shiftId}/close`, count),
  moveCash: (input: { type: "IN" | "OUT"; amount: number; reason: string }) =>
    api.post<Shift>("/shifts/current/cash", input),
  cash: (shiftId: number) => api.get<CashMovement[]>(`/shifts/${shiftId}/cash`),
  list: (page: number, limit = 20) => api.get<Paged<Shift>>("/shifts", paging(page, limit)),
};

export const settings = {
  get: () => api.get<StoreSettings>("/settings"),
  update: (input: StoreSettings) => api.put<StoreSettings>("/settings", input),
};

/** CSV downloads for spreadsheets; the browser saves them under the server's file name. */
export const exports = {
  sales: (range: DateRange) => download("/exports/sales.csv", { ...range }),
  saleItems: (range: DateRange) => download("/exports/sale-items.csv", { ...range }),
  products: () => download("/exports/products.csv"),
};

export const reports = {
  summary: (range: DateRange) => api.get<SalesSummary>("/reports/summary", { ...range }),
  daily: (range: DateRange) => api.get<DailySales[]>("/reports/daily", { ...range }),
  topProducts: (range: DateRange, limit = 10) => api.get<TopProduct[]>("/reports/top-products", { ...range, limit }),
  staff: (range: DateRange) => api.get<StaffSales[]>("/reports/staff", { ...range }),
  lowStock: (threshold = 5) => api.get<LowStock[]>("/reports/low-stock", { threshold }),
};

export const users = {
  list: () => api.get<User[]>("/users"),
  create: (input: { username: string; password: string; fullName: string; role: Role; branchId?: number }) =>
    api.post<User>("/users", input),
  update: (userId: number, changes: { fullName?: string; role?: Role; enabled?: boolean; branchId?: number }) =>
    api.put<User>(`/users/${userId}`, changes),
  resetPassword: (userId: number, newPassword: string) => api.put<void>(`/users/${userId}/password`, { newPassword }),
};

/**
 * The public shop. Browsing sends no sign-in at all (a staff member's token has no business there);
 * placing an order sends the shopper's, so a signed-in shopper sees it under My orders.
 */
export const shop = {
  info: () => api.get<ShopInfo>("/shop/info", undefined, { auth: "none" }),
  brands: () => api.get<Brand[]>("/shop/brands", undefined, { auth: "none" }),
  colors: () => api.get<Color[]>("/shop/colors", undefined, { auth: "none" }),
  products: (filter: ShopFilter, page: number, limit = 24) =>
    api.get<Paged<ShopProduct>>(
      "/shop/products",
      { ...filter, inStock: filter.inStock || undefined, ...paging(page, limit) },
      { auth: "none" },
    ),
  product: (productId: number) => api.get<ShopProduct>(`/shop/products/${productId}`, undefined, { auth: "none" }),
  /** Every colour of the product's model, itself included. */
  variants: (productId: number) =>
    api.get<ShopProduct[]>(`/shop/products/${productId}/variants`, undefined, { auth: "none" }),
  placeOrder: (order: {
    name: string;
    phone: string;
    note?: string;
    items: { productId: number; quantity: number }[];
    /** KHQR to pay right after ordering; COUNTER (default) to pay when collecting. */
    payBy?: OrderPayment;
  }) => api.post<ShopOrder>("/shop/orders", order, { auth: "shopper" }),
  track: (code: string) => api.get<ShopOrder>(`/shop/orders/${encodeURIComponent(code)}`, undefined, { auth: "none" }),
  /** The KHQR to pay the order now; the same one again while it can still be paid. */
  payByKhqr: (code: string) =>
    api.post<Khqr>(`/shop/orders/${encodeURIComponent(code)}/khqr`, undefined, { auth: "none" }),
  /** The order's KHQR, after the server has asked Bakong whether it's paid; undefined before one is made. */
  khqr: (code: string) =>
    api.get<Khqr | undefined>(`/shop/orders/${encodeURIComponent(code)}/khqr`, undefined, { auth: "none" }),
};

/** A shopper's own account on the shop. */
export const shopAccount = {
  register: (input: { name: string; phone: string; password: string }) =>
    api.post<ShopSession>("/shop/account/register", input, { auth: "none" }),
  login: (input: { phone: string; password: string }) =>
    api.post<ShopSession>("/shop/account/login", input, { auth: "none" }),
  orders: () => api.get<ShopOrder[]>("/shop/account/orders", undefined, { auth: "shopper" }),
  rename: (name: string) => api.put<ShopAccount>("/shop/account/me", { name }, { auth: "shopper" }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.put<void>("/shop/account/me/password", { currentPassword, newPassword }, { auth: "shopper" }),
};

/** Bakong KHQR at the register: show a QR for the total, then ring the sale up once it's paid. */
export const khqr = {
  status: () => api.get<{ enabled: boolean }>("/payments/khqr"),
  create: (amount: number) => api.post<Khqr>("/payments/khqr", { amount }),
  get: (paymentId: number) => api.get<Khqr>(`/payments/khqr/${paymentId}`),
};

/** Online orders, for staff. */
export const orders = {
  list: (statuses: OrderStatus[], page: number) =>
    api.get<Paged<OnlineOrder>>("/orders", { status: statuses.join(","), ...paging(page, 20) }),
  counts: () => api.get<Record<OrderStatus, number>>("/orders/counts"),
  get: (orderId: number) => api.get<OnlineOrder>(`/orders/${orderId}`),
  setStatus: (orderId: number, status: OrderStatus, reason?: string) =>
    api.post<OnlineOrder>(`/orders/${orderId}/status`, { status, reason }),
  complete: (
    orderId: number,
    payment: {
      paymentMethod: PaymentMethod;
      amountPaid?: number;
      amountPaidKhr?: number;
      discountAmount?: number;
      discountApproval?: Approval;
      otherPayments?: PaymentPart[];
      /** IMEI numbers by product id. */
      serials?: Record<number, string[]>;
    },
  ) => api.post<Receipt>(`/orders/${orderId}/complete`, payment),
  /** Record that a cancelled order's payment was given back. Admin only. */
  refund: (orderId: number, method: OrderRefundMethod, note?: string) =>
    api.post<OnlineOrder>(`/orders/${orderId}/refund`, { method, note }),
  /** Ask Bakong now whether the customer paid the order's KHQR (as CEC-Electronic's admin does). */
  verifyPayment: (orderId: number) => api.post<{ paid: boolean; message: string }>(`/orders/${orderId}/verify-payment`),
};

/** Who bought this phone, when, and is it under warranty? */
export const findSerial = (serial: string) => api.get<SerialUnit>(`/serials/${encodeURIComponent(serial)}`);

export const branches = {
  list: () => api.get<Branch[]>("/branches"),
  save: (branch: { id?: number; name: string; address?: string; phone?: string; active?: boolean }) =>
    api.save<Branch>("/branches", branch),
  transfer: (input: { fromBranchId: number; toBranchId: number; lines: SoldLine[]; note?: string }) =>
    api.post<void>("/branches/transfers", input),
  /** Corrects the stock of your own branch where the count differs. */
  count: (lines: { productId: number; counted: number; serials?: string[] }[], note?: string) =>
    api.post<StockCountResult[]>("/branches/stock-count", { lines, note }),
};

export type PromotionInput = Omit<Promotion, "id" | "brandName" | "productName"> & { id?: number };

export const promotions = {
  list: () => api.get<Promotion[]>("/promotions"),
  save: (promotion: PromotionInput) => api.save<Promotion>("/promotions", promotion),
};

export const purchases = {
  suppliers: () => api.get<Supplier[]>("/suppliers"),
  saveSupplier: (supplier: { id?: number; name: string; phone?: string; note?: string; active?: boolean }) =>
    api.save<Supplier>("/suppliers", supplier),
  list: (page: number) => api.get<Paged<PurchaseOrder>>("/purchase-orders", paging(page, 20)),
  get: (id: number) => api.get<PurchaseOrder>(`/purchase-orders/${id}`),
  create: (input: {
    supplierId: number;
    note?: string;
    lines: { productId: number; quantity: number; unitCost: number }[];
  }) => api.post<PurchaseOrder>("/purchase-orders", input),
  receive: (id: number, lines: { itemId: number; quantity: number; serials?: string[] }[]) =>
    api.post<PurchaseOrder>(`/purchase-orders/${id}/receive`, { lines }),
  cancel: (id: number) => api.post<PurchaseOrder>(`/purchase-orders/${id}/cancel`),
};

export const heldSales = {
  list: () => api.get<HeldSale[]>("/held-sales"),
  hold: (input: { label: string; cart: string; itemCount: number; total: number }) =>
    api.post<HeldSale>("/held-sales", input),
  /** Returns the cart and takes the sale off the list, so only one till can continue it. */
  resume: (id: number) => api.post<HeldSale>(`/held-sales/${id}/resume`),
  discard: (id: number) => api.post<void>(`/held-sales/${id}/discard`),
};

export const expenses = {
  list: (range: DateRange) => api.get<Expense[]>("/expenses", { ...range }),
  add: (input: { spentOn: string; category: string; amount: number; note?: string; fromDrawer: boolean }) =>
    api.post<Expense>("/expenses", input),
  remove: (id: number) => api.delete<void>(`/expenses/${id}`),
};

export const activity = {
  list: (page: number) => api.get<Paged<Activity>>("/activity", paging(page, 50)),
};
