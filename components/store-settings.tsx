"use client";

import { createContext, use } from "react";
import { settings as settingsApi } from "@/lib/endpoints";
import { savedSettings } from "@/lib/offline";
import type { StoreSettings } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

interface StoreSettingsValue {
  /** Undefined until loaded. */
  settings: StoreSettings | undefined;
  reload: () => void;
}

const StoreSettingsContext = createContext<StoreSettingsValue>({ settings: undefined, reload: () => {} });

/** Loads the shop's name, tax rate and exchange rate once for the register, receipts and header. */
export function StoreSettingsProvider({ children }: { children: React.ReactNode }) {
  const { data, reload } = useResource("settings", settingsApi.get);
  return <StoreSettingsContext value={{ settings: data ?? savedSettings(), reload }}>{children}</StoreSettingsContext>;
}

export function useStoreSettings() {
  return use(StoreSettingsContext);
}
