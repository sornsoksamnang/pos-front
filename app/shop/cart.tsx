"use client";

import { createContext, use, useEffect, useState } from "react";
import type { ShopProduct } from "@/lib/types";

/** The shop only takes up to 5 of each product per order; the server checks this too. */
export const MAX_PER_PRODUCT = 5;
const CART_KEY = "pos.shop.cart";
const ORDERS_KEY = "pos.shop.orders";

export interface CartLine {
  product: ShopProduct;
  quantity: number;
}

interface CartValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  quantityOf: (productId: number) => number;
  /** Most the shopper can take of a product: 5, or fewer when only a few are left. */
  limitOf: (product: ShopProduct) => number;
  setQuantity: (product: ShopProduct, quantity: number) => void;
  clear: () => void;
  /** Codes of orders placed from this browser, newest first, so they can be found again. */
  recentOrders: string[];
  rememberOrder: (code: string) => void;
}

const CartContext = createContext<CartValue | null>(null);

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// The root layout only renders in the browser (see SessionProvider), so localStorage is there on first render.
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => read(CART_KEY, []));
  const [recentOrders, setRecentOrders] = useState<string[]>(() => read(ORDERS_KEY, []));

  useEffect(() => localStorage.setItem(CART_KEY, JSON.stringify(lines)), [lines]);
  useEffect(() => localStorage.setItem(ORDERS_KEY, JSON.stringify(recentOrders)), [recentOrders]);

  const limitOf = (product: ShopProduct) =>
    product.inStock ? Math.min(MAX_PER_PRODUCT, product.unitsLeft ?? MAX_PER_PRODUCT) : 0;

  const value: CartValue = {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: Math.round(lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0) * 100) / 100,
    quantityOf: (productId) => lines.find((line) => line.product.id === productId)?.quantity ?? 0,
    limitOf,
    setQuantity: (product, quantity) =>
      setLines((current) => {
        const next = Math.max(0, Math.min(quantity, limitOf(product)));
        const others = current.filter((line) => line.product.id !== product.id);
        if (next === 0) return others;
        const index = current.findIndex((line) => line.product.id === product.id);
        const line = { product, quantity: next };
        return index === -1 ? [...current, line] : current.map((l, i) => (i === index ? line : l));
      }),
    clear: () => setLines([]),
    recentOrders,
    rememberOrder: (code) => setRecentOrders((current) => [code, ...current.filter((c) => c !== code)].slice(0, 5)),
  };

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const cart = use(CartContext);
  if (!cart) throw new Error("useCart must be used inside <CartProvider>");
  return cart;
}
