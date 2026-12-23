"use client";

import { createContext, use, useEffect, useState } from "react";
import { onShopSessionExpired } from "@/lib/api";
import { clearShopSession, loadShopSession, saveShopSession } from "@/lib/shop-session";
import type { ShopAccount, ShopSession } from "@/lib/types";

interface ShopperValue {
  /** The signed-in shopper, or null for a guest. */
  account: ShopAccount | null;
  signIn: (session: ShopSession) => void;
  signOut: () => void;
}

const ShopperContext = createContext<ShopperValue | null>(null);

// Like the cart, this reads localStorage on first render: the root layout only renders in the browser.
export function ShopperProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<ShopSession | null>(() => loadShopSession());

  useEffect(() => {
    onShopSessionExpired(() => setSession(null));
    return () => onShopSessionExpired(null);
  }, []);

  const value: ShopperValue = {
    account: session?.account ?? null,
    signIn: (next) => {
      saveShopSession(next);
      setSession(next);
    },
    signOut: () => {
      clearShopSession();
      setSession(null);
    },
  };
  return <ShopperContext value={value}>{children}</ShopperContext>;
}

export function useShopper() {
  const value = use(ShopperContext);
  if (!value) throw new Error("useShopper must be used inside <ShopperProvider>");
  return value;
}
