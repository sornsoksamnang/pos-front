"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useId, useRef, useState } from "react";
import { CartIcon, ChevronIcon, MenuIcon, RegisterIcon } from "@/components/icons";
import { ProductThumb } from "@/components/product-thumb";
import { Button, cx, Dialog, QuantityStepper, Text } from "@/components/ui";
import { shop } from "@/lib/endpoints";
import { formatMoney, formatRiel, toRiel } from "@/lib/format";
import type { ShopInfo } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { CartProvider, useCart } from "./cart";
import { ShopperProvider, useShopper } from "./shopper";

const ShopInfoContext = createContext<ShopInfo | undefined>(undefined);

/** The store's name, address, phone, VAT and exchange rate; undefined while loading. */
export function useShopInfo() {
  return use(ShopInfoContext);
}

export function ShopFrame({ children }: { children: React.ReactNode }) {
  const info = useResource("shop-info", shop.info);
  return (
    <ShopInfoContext value={info.data}>
      <ShopperProvider>
        <CartProvider>
          <Frame>{children}</Frame>
        </CartProvider>
      </ShopperProvider>
    </ShopInfoContext>
  );
}

const linkStyle = "rounded-[10px] px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-page hover:text-ink";

function Frame({ children }: { children: React.ReactNode }) {
  const info = useShopInfo();
  const cart = useCart();
  const { account } = useShopper();
  const brands = useResource("shop-brands", shop.brands);
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const name = info?.storeName ?? "Shop";
  const brandList = brands.data ?? [];

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="-ml-2 grid size-10 place-items-center rounded-[10px] text-ink-soft hover:bg-page md:hidden"
            aria-label="Open menu"
          >
            <MenuIcon />
          </button>
          <Link href="/shop" className="flex min-w-0 items-center gap-2.5 font-bold">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-brand text-white">
              <RegisterIcon className="size-[18px]" />
            </span>
            <span className="truncate">{name}</span>
          </Link>

          <nav aria-label="Shop" className="ml-4 hidden items-center gap-1 md:flex">
            <Link href="/shop" className={linkStyle}>
              All phones
            </Link>
            {brandList.length > 0 ? (
              <Dropdown label="Brands">
                {brandList.map((brand) => (
                  <DropdownLink key={brand.id} href={`/shop?brand=${encodeURIComponent(brand.name)}`}>
                    {brand.name}
                  </DropdownLink>
                ))}
              </Dropdown>
            ) : null}
            <Link href="/shop/help" className={linkStyle}>
              How it works
            </Link>
            <Link href="/shop/help#contact" className={linkStyle}>
              Contact
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {account ? (
              <Dropdown
                align="right"
                label={
                  <span className="flex max-w-36 items-center gap-2">
                    <span
                      aria-hidden
                      className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong"
                    >
                      {account.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="hidden truncate sm:inline">{account.name}</span>
                  </span>
                }
                ariaLabel={`Account menu for ${account.name}`}
              >
                <DropdownLink href="/shop/account">My orders</DropdownLink>
                <DropdownLink href="/shop/account?tab=settings">Account settings</DropdownLink>
                <SignOutItem />
              </Dropdown>
            ) : (
              <Link href="/shop/account" className={linkStyle}>
                Sign in
              </Link>
            )}
            <Button variant="primary" onClick={() => setCartOpen(true)} aria-label={`Cart, ${cart.count} items`}>
              <CartIcon className="size-5" />
              <span className="tabular-nums">{cart.count}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-muted sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <p className="font-semibold text-ink">{name}</p>
            {info?.address ? <p className="mt-1">{info.address}</p> : null}
            {info?.phone ? (
              <a href={`tel:${info.phone.replace(/\s/g, "")}`} className="mt-1 block hover:text-ink">
                Tel {info.phone}
              </a>
            ) : null}
          </div>
          <FooterLinks title="Shop">
            <Link href="/shop">All phones</Link>
            {brandList.slice(0, 5).map((brand) => (
              <Link key={brand.id} href={`/shop?brand=${encodeURIComponent(brand.name)}`}>
                {brand.name}
              </Link>
            ))}
          </FooterLinks>
          <FooterLinks title="Help">
            <Link href="/shop/help">How it works</Link>
            <Link href="/shop/help#payment">Paying in store</Link>
            <Link href="/shop/help#contact">Contact us</Link>
          </FooterLinks>
          <FooterLinks title="Your account">
            {account ? <Link href="/shop/account">My orders</Link> : <Link href="/shop/account">Sign in</Link>}
            {cart.recentOrders.length > 0 && !account ? (
              <Link href={`/shop/order/${cart.recentOrders[0]}`}>Your last order</Link>
            ) : null}
            <Link href="/overview">Staff sign-in</Link>
          </FooterLinks>
        </div>
      </footer>

      <Dialog open={cartOpen} onClose={() => setCartOpen(false)} title="Your cart" variant="sheet">
        <CartSheet onClose={() => setCartOpen(false)} />
      </Dialog>

      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" variant="sheet">
        <nav
          aria-label="Shop"
          className="-mx-1 flex-1 space-y-6 overflow-y-auto px-1"
          onClick={(event) => {
            // Any link in the menu closes it.
            if ((event.target as HTMLElement).closest("a")) setMenuOpen(false);
          }}
        >
          <MenuSection>
            <MenuLink href="/shop">All phones</MenuLink>
            {account ? (
              <>
                <MenuLink href="/shop/account">My orders</MenuLink>
                <MenuLink href="/shop/account?tab=settings">Account settings</MenuLink>
              </>
            ) : (
              <MenuLink href="/shop/account">Sign in or create account</MenuLink>
            )}
          </MenuSection>
          {brandList.length > 0 ? (
            <MenuSection title="Brands">
              {brandList.map((brand) => (
                <MenuLink key={brand.id} href={`/shop?brand=${encodeURIComponent(brand.name)}`}>
                  {brand.name}
                </MenuLink>
              ))}
            </MenuSection>
          ) : null}
          <MenuSection title="Help">
            <MenuLink href="/shop/help">How it works</MenuLink>
            <MenuLink href="/shop/help#contact">Contact us</MenuLink>
            {info?.phone ? <MenuLink href={`tel:${info.phone.replace(/\s/g, "")}`}>Call {info.phone}</MenuLink> : null}
          </MenuSection>
        </nav>
      </Dialog>
    </div>
  );
}

function FooterLinks({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-semibold text-ink">{title}</p>
      <div className="flex flex-col gap-1.5 [&_a:hover]:text-ink">{children}</div>
    </div>
  );
}

function MenuSection({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div>
      {title ? (
        <Text tone="muted" size="sm" weight="semibold" className="mb-1 px-3">
          {title}
        </Text>
      ) : null}
      <div className="flex flex-col">{children}</div>
    </div>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex min-h-12 items-center rounded-xl px-3 text-base font-semibold hover:bg-page">
      {children}
    </Link>
  );
}

/** A small menu that opens under its button. Closes on Escape, on an outside click, and after choosing. */
function Dropdown({
  label,
  ariaLabel,
  align = "left",
  children,
}: {
  label: React.ReactNode;
  ariaLabel?: string;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={cx(linkStyle, "flex items-center gap-1", open && "bg-page text-ink")}
      >
        {label}
        <ChevronIcon className={cx("size-4 transition-transform", open ? "-rotate-90" : "rotate-90")} />
      </button>
      {open ? (
        <div
          id={menuId}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a, button")) setOpen(false);
          }}
          className={cx(
            "absolute top-full z-40 mt-1.5 min-w-52 rounded-xl border border-line bg-surface p-1.5 shadow-raised",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function DropdownLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium hover:bg-page">
      {children}
    </Link>
  );
}

function SignOutItem() {
  const { signOut } = useShopper();
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        signOut();
        router.push("/shop");
      }}
      className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-stop hover:bg-stop-soft"
    >
      Sign out
    </button>
  );
}

function CartSheet({ onClose }: { onClose: () => void }) {
  const cart = useCart();
  const info = useShopInfo();
  const router = useRouter();

  if (cart.lines.length === 0) {
    return (
      <div className="grid flex-1 place-items-center text-center text-muted">
        <div>
          <p className="font-semibold text-ink">Your cart is empty.</p>
          <p className="mt-1">Add a phone or accessory from the shop.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul className="-mx-1 flex-1 space-y-2 overflow-y-auto px-1">
        {cart.lines.map(({ product, quantity }) => (
          <li key={product.id} className="flex items-center gap-3 rounded-xl border border-line p-2.5">
            <ProductThumb product={product} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</p>
              <Text tone="muted" size="sm">
                {formatMoney(product.price)}
              </Text>
            </div>
            <QuantityStepper
              name={product.name}
              value={quantity}
              max={cart.limitOf(product)}
              maxHint={`${cart.limitOf(product)} is the most you can order online`}
              onChange={(q) => cart.setQuantity(product, q)}
            />
          </li>
        ))}
      </ul>
      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Subtotal</span>
          <span className="text-right">
            <span className="block text-2xl font-bold">{formatMoney(cart.subtotal)}</span>
            {info?.exchangeRate ? (
              <Text as="span" tone="muted" size="sm" className="block">
                {formatRiel(toRiel(cart.subtotal, info.exchangeRate))}
              </Text>
            ) : null}
          </span>
        </div>
        {info && info.taxRate > 0 ? (
          <Text tone="muted" size="sm">
            VAT {info.taxRate}% is added in store.
          </Text>
        ) : null}
        <Button
          variant="primary"
          className="h-12 w-full"
          onClick={() => {
            onClose();
            router.push("/shop/checkout");
          }}
        >
          Continue to checkout
        </Button>
      </div>
    </div>
  );
}
