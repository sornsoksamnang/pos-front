import { download, request } from "./api";
import type {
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

export const auth = {
  login: (username: string, password: string) =>
    request<Session>("/auth/login", {
      method: "POST",
      body: { username, password },
    }),
  me: () => request<User>("/auth/me"),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>("/auth/me/password", {
      method: "PUT",
      body: { currentPassword, newPassword },
    }),
};

export const products = {
  search: (params: { q?: string; inStock?: boolean; page?: number; limit?: number }) =>
    request<Paged<Product>>("/products", {
      query: {
        q: params.q,
        inStock: params.inStock,
        _page: params.page,
        _limit: params.limit,
      },
    }),
  get: (productId: number) => request<Product>(`/products/${productId}`),
  byBarcode: (barcode: string) => request<Product>(`/products/barcode/${encodeURIComponent(barcode)}`),
  /** One step: model and colour by id (or a new one by name), plus optional price, opening stock, barcode and photo. */
  create: (input: NewProduct) => request<Product>("/products", { method: "POST", body: input }),
  setBarcode: (productId: number, barcode: string) =>
    request<Product>(`/products/${productId}/barcode`, {
      method: "PUT",
      body: { barcode },
    }),
  adjustStock: (productId: number, quantity: number, reason: string) =>
    request<StockMovement>(`/products/${productId}/adjust`, {
      method: "POST",
      body: { quantity, reason },
    }),
  movements: (productId: number, page: number, limit = 10) =>
    request<Paged<StockMovement>>(`/products/${productId}/movements`, {
      query: { _page: page, _limit: limit },
    }),
  receiveStock: (productId: number, importUnit: number, importPrice: number) =>
    request<StockReceipt>("/products/importProducts", {
      method: "POST",
      body: { productId, importUnit, importPrice },
    }),
  setPrice: (productId: number, price: number) =>
    request<void>(`/products/${productId}/setSalePrice`, {
      method: "POST",
      body: { price },
    }),
  /** Uploads (or replaces) the product's photo: JPEG, PNG, WebP or GIF up to 2 MB. Admin only. */
  uploadImage: (productId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<Product>(`/products/${productId}/image`, {
      method: "POST",
      body: form,
    });
  },
  removeImage: (productId: number) => request<Product>(`/products/${productId}/image`, { method: "DELETE" }),
};

export const catalog = {
  brands: (name?: string) =>
    request<Paged<Brand>>("/brands", {
      query: { name, _page: 1, _limit: 100 },
    }),
  brandPage: (params: { name?: string; page: number; limit?: number }) =>
    request<Paged<Brand>>("/brands", {
      query: {
        name: params.name,
        _page: params.page,
        _limit: params.limit ?? 20,
      },
    }),
  createBrand: (name: string) => request<Brand>("/brands", { method: "POST", body: { name } }),
  renameBrand: (brandId: number, name: string) =>
    request<Brand>(`/brands/${brandId}`, { method: "PUT", body: { name } }),
  models: (brandId: number) => request<Model[]>(`/brands/${brandId}/models`),
  createModel: (brandId: number, name: string) =>
    request<{ id: number; name: string }>("/models", {
      method: "POST",
      body: { brandId, name },
    }),
  renameModel: (modelId: number, name: string) =>
    request<{ id: number; brandId: number; name: string }>(`/models/${modelId}`, { method: "PUT", body: { name } }),
  colors: () => request<Color[]>("/colors"),
  createColor: (name: string) => request<Color>("/colors", { method: "POST", body: { name } }),
};

export const sales = {
  create: (sale: NewSale) => request<Receipt>("/sales", { method: "POST", body: sale }),
  list: (range: DateRange, page: number, cashierId?: number, limit = 20) =>
    request<Paged<SaleRow>>("/sales", {
      query: { ...range, cashierId, _page: page, _limit: limit },
    }),
  get: (saleId: number) => request<Receipt>(`/sales/${saleId}`),
  refund: (saleId: number, items: { productId: number; numberOfUnit: number }[], reason: string) =>
    request<Receipt>(`/sales/${saleId}/refunds`, {
      method: "POST",
      body: { items, reason },
    }),
  void: (saleId: number, reason: string) =>
    request<Receipt>(`/sales/${saleId}/void`, {
      method: "POST",
      body: { reason },
    }),
};

export const customers = {
  search: (q: string, page: number, limit = 20) =>
    request<Paged<Customer>>("/customers", {
      query: { q, _page: page, _limit: limit },
    }),
  get: (customerId: number) => request<Customer>(`/customers/${customerId}`),
  sales: (customerId: number, page: number) =>
    request<Paged<SaleRow>>(`/customers/${customerId}/sales`, {
      query: { _page: page, _limit: 10 },
    }),
  create: (input: { name: string; phone?: string }) => request<Customer>("/customers", { method: "POST", body: input }),
  update: (customerId: number, input: { name: string; phone?: string }) =>
    request<Customer>(`/customers/${customerId}`, {
      method: "PUT",
      body: input,
    }),
};

export interface ShiftCount {
  countedUsd: number;
  countedKhr: number;
  note?: string;
}

export const shifts = {
  /** The signed-in user's open shift; undefined when there is none (the API answers 204). */
  current: () => request<Shift | undefined>("/shifts/current"),
  open: (openingCash: number) => request<Shift>("/shifts", { method: "POST", body: { openingCash } }),
  close: (count: ShiftCount) => request<Shift>("/shifts/current/close", { method: "POST", body: count }),
  closeById: (shiftId: number, count: ShiftCount) =>
    request<Shift>(`/shifts/${shiftId}/close`, { method: "POST", body: count }),
  list: (page: number, limit = 20) => request<Paged<Shift>>("/shifts", { query: { _page: page, _limit: limit } }),
};

export const settings = {
  get: () => request<StoreSettings>("/settings"),
  update: (input: StoreSettings) => request<StoreSettings>("/settings", { method: "PUT", body: input }),
};

/** CSV downloads for spreadsheets; the browser saves them under the server's file name. */
export const exports = {
  sales: (range: DateRange) => download("/exports/sales.csv", { ...range }),
  saleItems: (range: DateRange) => download("/exports/sale-items.csv", { ...range }),
  products: () => download("/exports/products.csv"),
};

export const reports = {
  summary: (range: DateRange) => request<SalesSummary>("/reports/summary", { query: { ...range } }),
  daily: (range: DateRange) => request<DailySales[]>("/reports/daily", { query: { ...range } }),
  topProducts: (range: DateRange, limit = 10) =>
    request<TopProduct[]>("/reports/top-products", {
      query: { ...range, limit },
    }),
  lowStock: (threshold = 5) => request<LowStock[]>("/reports/low-stock", { query: { threshold } }),
};

export const users = {
  list: () => request<User[]>("/users"),
  create: (input: { username: string; password: string; fullName: string; role: Role }) =>
    request<User>("/users", { method: "POST", body: input }),
  update: (userId: number, changes: { fullName?: string; role?: Role; enabled?: boolean }) =>
    request<User>(`/users/${userId}`, { method: "PUT", body: changes }),
  resetPassword: (userId: number, newPassword: string) =>
    request<void>(`/users/${userId}/password`, {
      method: "PUT",
      body: { newPassword },
    }),
};

/**
 * The public shop. Browsing sends no sign-in at all (a staff member's token has no business there);
 * placing an order sends the shopper's, so a signed-in shopper sees it under My orders.
 */
export const shop = {
  info: () => request<ShopInfo>("/shop/info", { auth: "none" }),
  brands: () => request<Brand[]>("/shop/brands", { auth: "none" }),
  colors: () => request<Color[]>("/shop/colors", { auth: "none" }),
  products: (filter: ShopFilter, page: number, limit = 24) =>
    request<Paged<ShopProduct>>("/shop/products", {
      query: { ...filter, inStock: filter.inStock || undefined, _page: page, _limit: limit },
      auth: "none",
    }),
  product: (productId: number) => request<ShopProduct>(`/shop/products/${productId}`, { auth: "none" }),
  /** Every colour of the product's model, itself included. */
  variants: (productId: number) => request<ShopProduct[]>(`/shop/products/${productId}/variants`, { auth: "none" }),
  placeOrder: (order: {
    name: string;
    phone: string;
    note?: string;
    items: { productId: number; quantity: number }[];
    /** KHQR to pay right after ordering; COUNTER (default) to pay when collecting. */
    payBy?: OrderPayment;
  }) =>
    request<ShopOrder>("/shop/orders", {
      method: "POST",
      body: order,
      auth: "shopper",
    }),
  track: (code: string) =>
    request<ShopOrder>(`/shop/orders/${encodeURIComponent(code)}`, {
      auth: "none",
    }),
  /** The KHQR to pay the order now; the same one again while it can still be paid. */
  payByKhqr: (code: string) =>
    request<Khqr>(`/shop/orders/${encodeURIComponent(code)}/khqr`, { method: "POST", auth: "none" }),
  /** The order's KHQR, after the server has asked Bakong whether it's paid; undefined before one is made. */
  khqr: (code: string) => request<Khqr | undefined>(`/shop/orders/${encodeURIComponent(code)}/khqr`, { auth: "none" }),
};

/** A shopper's own account on the shop. */
export const shopAccount = {
  register: (input: { name: string; phone: string; password: string }) =>
    request<ShopSession>("/shop/account/register", {
      method: "POST",
      body: input,
      auth: "none",
    }),
  login: (input: { phone: string; password: string }) =>
    request<ShopSession>("/shop/account/login", {
      method: "POST",
      body: input,
      auth: "none",
    }),
  orders: () => request<ShopOrder[]>("/shop/account/orders", { auth: "shopper" }),
  rename: (name: string) =>
    request<ShopAccount>("/shop/account/me", { method: "PUT", body: { name }, auth: "shopper" }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>("/shop/account/me/password", {
      method: "PUT",
      body: { currentPassword, newPassword },
      auth: "shopper",
    }),
};

/** Bakong KHQR at the register: show a QR for the total, then ring the sale up once it's paid. */
export const khqr = {
  status: () => request<{ enabled: boolean }>("/payments/khqr"),
  create: (amount: number) => request<Khqr>("/payments/khqr", { method: "POST", body: { amount } }),
  get: (paymentId: number) => request<Khqr>(`/payments/khqr/${paymentId}`),
};

/** Online orders, for staff. */
export const orders = {
  list: (statuses: OrderStatus[], page: number) =>
    request<Paged<OnlineOrder>>("/orders", {
      query: { status: statuses.join(","), _page: page, _limit: 20 },
    }),
  counts: () => request<Record<OrderStatus, number>>("/orders/counts"),
  get: (orderId: number) => request<OnlineOrder>(`/orders/${orderId}`),
  setStatus: (orderId: number, status: OrderStatus, reason?: string) =>
    request<OnlineOrder>(`/orders/${orderId}/status`, {
      method: "POST",
      body: { status, reason },
    }),
  complete: (
    orderId: number,
    payment: {
      paymentMethod: PaymentMethod;
      amountPaid?: number;
      amountPaidKhr?: number;
    },
  ) =>
    request<Receipt>(`/orders/${orderId}/complete`, {
      method: "POST",
      body: payment,
    }),
  /** Ask Bakong now whether the customer paid the order's KHQR (as CEC-Electronic's admin does). */
  verifyPayment: (orderId: number) =>
    request<{ paid: boolean; message: string }>(`/orders/${orderId}/verify-payment`, { method: "POST" }),
};
