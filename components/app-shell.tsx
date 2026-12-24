"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BagIcon,
  BoxIcon,
  ChartIcon,
  DrawerIcon,
  ExitIcon,
  GearIcon,
  HomeIcon,
  KeyIcon,
  PeopleIcon,
  PersonIcon,
  ReceiptIcon,
  RegisterIcon,
  SearchIcon,
  StoreIcon,
  TagIcon,
} from "./icons";
import { orders } from "@/lib/endpoints";
import { language, switchLanguage, t } from "@/lib/i18n";
import { formatDateTime } from "@/lib/format";
import { useResource } from "@/lib/use-resource";
import { OfflineBar } from "./offline";
import { useSession } from "./session-provider";
import { SignIn } from "./sign-in";
import { StoreSettingsProvider, useStoreSettings } from "./store-settings";
import { cx, Text, TextLink } from "./ui";

const navigation = [
  { href: "/overview", label: "Overview", icon: HomeIcon, adminOnly: false },
  { href: "/register", label: "Register", icon: RegisterIcon, adminOnly: false },
  { href: "/sales", label: "Sales", icon: ReceiptIcon, adminOnly: false },
  { href: "/orders", label: "Orders", icon: BagIcon, adminOnly: false },
  { href: "/shifts", label: "Shifts", icon: DrawerIcon, adminOnly: false },
  { href: "/customers", label: "Customers", icon: PersonIcon, adminOnly: false },
  { href: "/inventory", label: "Inventory", icon: BoxIcon, adminOnly: true },
  { href: "/catalog", label: "Catalog", icon: TagIcon, adminOnly: true },
  { href: "/reports", label: "Reports", icon: ChartIcon, adminOnly: true },
];

/** Admin pages that are visited rarely: in the user menu rather than the tab bar. */
const adminMenu = [
  { href: "/purchases", label: "Purchases", icon: BoxIcon },
  { href: "/promotions", label: "Promotions", icon: TagIcon },
  { href: "/expenses", label: "Expenses", icon: DrawerIcon },
  { href: "/stock-count", label: "Stock count", icon: BoxIcon },
  { href: "/branches", label: "Branches", icon: StoreIcon },
  { href: "/activity", label: "Activity log", icon: ReceiptIcon },
  { href: "/staff", label: "Staff", icon: PeopleIcon },
  { href: "/settings", label: "Store settings", icon: GearIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  if (!user) return <SignIn />;
  return (
    <StoreSettingsProvider>
      <Frame>{children}</Frame>
    </StoreSettingsProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useSession();
  const { settings } = useStoreSettings();
  const pathname = usePathname();
  const storeName = settings?.storeName || process.env.NEXT_PUBLIC_STORE_NAME || "POS";

  const links = navigation.filter((item) => isAdmin || !item.adminOnly);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const newOrders = useNewOrderCount();
  const badge = (href: string) =>
    href === "/orders" && newOrders > 0 ? (
      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-stop px-1.5 text-[11px] font-bold text-white tabular-nums">
        {newOrders}
        <span className="sr-only"> new</span>
      </span>
    ) : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-6 px-4 sm:px-6">
          <Link href="/overview" className="flex items-center gap-2.5 font-bold">
            <span aria-hidden className="grid size-8 place-items-center rounded-[10px] bg-brand text-white">
              <RegisterIcon className="size-[18px]" />
            </span>
            <span className="max-w-[12rem] truncate">{storeName}</span>
          </Link>

          <nav aria-label="Main" className="hidden flex-1 items-center gap-0.5 lg:flex">
            {links.map(({ href, label, icon: NavIcon }) => (
              <Link
                key={href}
                href={href}
                title={t(label)}
                aria-current={isActive(href) ? "page" : undefined}
                className={cx(
                  "flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-sm font-semibold transition-colors xl:px-3",
                  isActive(href) ? "bg-brand-soft text-brand-strong" : "text-muted hover:bg-page hover:text-ink",
                )}
              >
                <NavIcon className="size-[18px]" />
                {/* Icons alone on small laptops, where nine labels don't fit beside the store name. */}
                <span className={isActive(href) ? undefined : "hidden xl:inline"}>{t(label)}</span>
                {badge(href)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto lg:ml-0">
            <UserMenu />
          </div>
        </div>
      </header>

      <OfflineBar />

      <div className="min-w-0 flex-1 pb-20 lg:pb-0">{children}</div>

      {/* Phones and tablets: tabs along the bottom, where thumbs reach. */}
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-line bg-surface [scrollbar-width:none] lg:hidden"
      >
        {links.map(({ href, label, icon: NavIcon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={cx(
              "relative flex min-w-[72px] flex-1 flex-col items-center gap-1 px-2 pt-2.5 pb-3 text-[11px] font-semibold",
              isActive(href) ? "text-brand-strong" : "text-muted",
            )}
          >
            <NavIcon className="size-[22px]" />
            {t(label)}
            <span className="absolute top-1 left-1/2 ml-1.5">{badge(href)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Orders placed on the shop that nobody has looked at yet, checked every minute. */
function useNewOrderCount() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const counts = useResource(`order-counts-${tick}`, orders.counts);
  return counts.data?.PENDING ?? 0;
}

function UserMenu() {
  const { user, isAdmin, expiresAt, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!user) return null;
  const name = user.fullName || user.username;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-full py-1 pr-3 pl-1 hover:bg-page"
      >
        <span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-white">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden text-left text-sm leading-tight sm:block">
          <span className="block font-semibold">{name}</span>
          <Text as="span" tone="muted" className="block">
            {t(isAdmin ? "Admin" : "Cashier")}
            {user.branchName ? `, ${user.branchName}` : ""}
          </Text>
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 mt-2 max-h-[calc(100dvh-5rem)] w-60 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-raised"
        >
          <Text tone="muted" size="sm" className="px-3 py-2">
            Signed in as <span className="font-semibold text-ink">{user.username}</span>
            {expiresAt ? (
              <>
                <br />
                until {formatDateTime(expiresAt)}
              </>
            ) : null}
          </Text>
          {isAdmin
            ? adminMenu.map(({ href, label, icon: MenuIcon }) => (
                <Link
                  key={href}
                  role="menuitem"
                  href={href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-page"
                >
                  <MenuIcon className="size-[18px] text-muted" />
                  {t(label)}
                </Link>
              ))
            : null}
          <Link
            role="menuitem"
            href="/imei"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-page"
          >
            <SearchIcon className="size-[18px] text-muted" />
            {t("Find an IMEI")}
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={() => switchLanguage(language() === "km" ? "en" : "km")}
            className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-page"
          >
            <PersonIcon className="size-[18px] text-muted" />
            {language() === "km" ? "English" : "ភាសាខ្មែរ"}
          </button>
          <a
            role="menuitem"
            href="/shop"
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-page"
          >
            <StoreIcon className="size-[18px] text-muted" />
            {t("Open the online shop")}
          </a>
          <Link
            role="menuitem"
            href="/account"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-page"
          >
            <KeyIcon className="size-[18px] text-muted" />
            {t("Change password")}
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium text-stop hover:bg-stop-soft"
          >
            <ExitIcon className="size-[18px]" />
            {t("Sign out")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Wrap admin screens; cashiers who open the URL directly get a clear message instead of API errors. */
export function AdminOnly({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useSession();
  if (isAdmin) return children;
  return (
    <div className="mx-auto max-w-md p-10 text-center">
      <h1 className="text-xl font-bold">{t("Admins only")}</h1>
      <Text tone="muted" className="mt-2">
        Ask an admin if you need something changed here.
      </Text>
      <TextLink href="/register" className="mt-4 inline-block">
        Back to the register
      </TextLink>
    </div>
  );
}
