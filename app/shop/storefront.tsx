"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CloseIcon, FilterIcon, SearchIcon } from "@/components/icons";
import { productImageSrc } from "@/components/product-thumb";
import { Button, Checkbox, cx, Dialog, ErrorNote, Pager, QuantityStepper, Text, TextButton } from "@/components/ui";
import { shop } from "@/lib/endpoints";
import { formatMoney, formatRiel, toRiel } from "@/lib/format";
import { swatchFor } from "@/lib/color-swatch";
import type { ShopFilter, ShopProduct, ShopSort } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";
import { brandTint, monogram } from "@/lib/brand-colors";
import { useCart } from "./cart";
import { useShopInfo } from "./shop-frame";

const SORTS: { value: ShopSort; label: string }[] = [
  { value: "name", label: "Name, A to Z" },
  { value: "price_asc", label: "Price, low to high" },
  { value: "price_desc", label: "Price, high to low" },
  { value: "newest", label: "Newest first" },
];

const PRICES: { label: string; min?: number; max?: number }[] = [
  { label: "Any price" },
  { label: "Under $200", max: 200 },
  { label: "$200 to $500", min: 200, max: 500 },
  { label: "$500 to $1,000", min: 500, max: 1000 },
  { label: "Over $1,000", min: 1000 },
];

/** The shopper's choices live in the URL, so the Brands menu can link to them and Back works. */
function useShopFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const number = (key: string) => (params.get(key) ? Number(params.get(key)) : undefined);
  const filter: ShopFilter = {
    q: params.get("q") ?? undefined,
    brand: params.get("brand") ?? undefined,
    color: params.get("color") ?? undefined,
    minPrice: number("min"),
    maxPrice: number("max"),
    inStock: params.get("stock") === "1",
    sort: (params.get("sort") as ShopSort | null) ?? undefined,
  };
  const page = number("page") ?? 1;

  function update(changes: Record<string, string | number | boolean | undefined>, keepPage = false) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === "" || value === false) next.delete(key);
      else next.set(key, value === true ? "1" : String(value));
    }
    if (!keepPage) next.delete("page");
    const query = next.toString();
    router.replace(query ? `/shop?${query}` : "/shop", { scroll: false });
  }

  return { filter, page, update };
}

export function Storefront() {
  const info = useShopInfo();
  const { filter, page, update } = useShopFilters();
  const [query, setQuery] = useState(filter.q ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const debounced = useDebounced(query.trim());

  // Typing updates the URL after a short pause, so every keystroke doesn't add a history step.
  useEffect(() => {
    if (debounced !== (filter.q ?? "")) update({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const key = JSON.stringify([filter, page]);
  const products = useResource(`shop|${key}`, () => shop.products(filter, page));
  const list = products.data?.list ?? [];
  const pagination = products.data?.pagination;

  const price = PRICES.find((p) => p.min === filter.minPrice && p.max === filter.maxPrice);
  const chips = [
    filter.brand && { label: filter.brand, clear: { brand: undefined } },
    filter.color && { label: filter.color, clear: { color: undefined } },
    (filter.minPrice !== undefined || filter.maxPrice !== undefined) && {
      label: price?.label ?? "Price",
      clear: { min: undefined, max: undefined },
    },
    filter.inStock && { label: "In stock", clear: { stock: undefined } },
    filter.q && { label: `“${filter.q}”`, clear: { q: undefined } },
  ].filter(Boolean) as { label: string; clear: Record<string, undefined> }[];
  const activeCount = chips.filter((c) => !c.label.startsWith("“")).length;

  return (
    <main className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6">
      <section className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {filter.brand ? `${filter.brand} phones` : "Order now, collect today."}
        </h1>
        <Text tone="muted" size="lg" className="mt-2 max-w-xl">
          Every phone here is in our shop{info?.address ? ` on ${info.address}` : ""}. Reserve it online, then pay when
          you pick it up.
        </Text>
      </section>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Search the shop</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a model or colour"
            className="h-12 w-full rounded-xl border border-line bg-surface pr-4 pl-12 text-base shadow-card focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none"
          />
        </label>
        <Button className="h-12 lg:hidden" onClick={() => setFiltersOpen(true)}>
          <FilterIcon />
          Filters
          {activeCount > 0 ? (
            <span className="grid size-5 place-items-center rounded-full bg-brand text-xs text-white">
              {activeCount}
            </span>
          ) : null}
        </Button>
        <label className="flex items-center gap-2">
          <Text as="span" tone="soft" size="sm" weight="medium">
            Sort
          </Text>
          <select
            value={filter.sort ?? "name"}
            onChange={(event) => update({ sort: event.target.value === "name" ? undefined : event.target.value })}
            className="h-12 rounded-xl border border-line bg-surface px-3 font-medium shadow-card focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none"
          >
            {SORTS.map((sort) => (
              <option key={sort.value} value={sort.value}>
                {sort.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <FilterPanel filter={filter} update={update} />
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex min-h-8 flex-wrap items-center gap-2">
            <Text tone="muted" size="sm" className="mr-2" aria-live="polite">
              {pagination ? `${pagination.totalElements} ${pagination.totalElements === 1 ? "phone" : "phones"}` : " "}
            </Text>
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  if ("q" in chip.clear) setQuery("");
                  update(chip.clear);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ink px-3 text-sm font-semibold text-white hover:bg-ink-soft"
                aria-label={`Remove filter ${chip.label}`}
              >
                {chip.label}
                <CloseIcon className="size-3.5" />
              </button>
            ))}
            {chips.length > 1 ? (
              <TextButton
                onClick={() => {
                  setQuery("");
                  update({
                    brand: undefined,
                    color: undefined,
                    min: undefined,
                    max: undefined,
                    stock: undefined,
                    q: undefined,
                  });
                }}
              >
                Clear all
              </TextButton>
            ) : null}
          </div>

          <ErrorNote>{products.error}</ErrorNote>

          {products.data && list.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
              <p className="font-semibold">No phones match these choices.</p>
              <Text tone="muted" className="mt-1">
                Remove a filter to see more{info?.phone ? `, or call us on ${info.phone} and we'll check for you` : ""}.
              </Text>
            </div>
          ) : (
            <ul
              className={cx(
                "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4",
                products.loading && products.data && "opacity-60",
              )}
            >
              {list.map((product) => (
                <li key={product.id}>
                  <ShopCard product={product} rate={info?.exchangeRate ?? null} />
                </li>
              ))}
              {!products.data && products.loading
                ? Array.from({ length: 6 }, (_, i) => (
                    <li key={i} className="h-80 animate-pulse rounded-2xl bg-surface" />
                  ))
                : null}
            </ul>
          )}

          {pagination ? (
            <Pager
              page={pagination.pageNumber}
              totalPages={pagination.totalPages}
              onChange={(next) => update({ page: next > 1 ? next : undefined }, true)}
            />
          ) : null}
        </div>
      </div>

      <Dialog open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" variant="sheet">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="-mx-1 flex-1 overflow-y-auto px-1 pb-4">
            <FilterPanel filter={filter} update={update} />
          </div>
          <div className="border-t border-line pt-4">
            <Button variant="primary" className="h-12 w-full" onClick={() => setFiltersOpen(false)}>
              {pagination
                ? `Show ${pagination.totalElements} ${pagination.totalElements === 1 ? "phone" : "phones"}`
                : "Done"}
            </Button>
          </div>
        </div>
      </Dialog>
    </main>
  );
}

function FilterPanel({
  filter,
  update,
}: {
  filter: ShopFilter;
  update: (changes: Record<string, string | number | boolean | undefined>) => void;
}) {
  const brands = useResource("shop-brands", shop.brands);
  const colors = useResource("shop-colors", shop.colors);
  const sameText = (a?: string, b?: string) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();

  return (
    <div className="space-y-7">
      <FilterGroup title="Brand">
        <OptionButton selected={!filter.brand} onClick={() => update({ brand: undefined })}>
          All brands
        </OptionButton>
        {(brands.data ?? []).map((brand) => (
          <OptionButton
            key={brand.id}
            selected={sameText(filter.brand, brand.name)}
            onClick={() => update({ brand: sameText(filter.brand, brand.name) ? undefined : brand.name })}
          >
            {brand.name}
          </OptionButton>
        ))}
      </FilterGroup>

      <FilterGroup title="Price">
        {PRICES.map((range) => (
          <OptionButton
            key={range.label}
            selected={range.min === filter.minPrice && range.max === filter.maxPrice}
            onClick={() => update({ min: range.min, max: range.max })}
          >
            {range.label}
          </OptionButton>
        ))}
      </FilterGroup>

      {(colors.data ?? []).length > 0 ? (
        <FilterGroup title="Colour">
          {(colors.data ?? []).map((color) => {
            const selected = sameText(filter.color, color.name);
            return (
              <OptionButton
                key={color.id}
                selected={selected}
                onClick={() => update({ color: selected ? undefined : color.name })}
              >
                <ColorDot name={color.name} />
                {color.name}
              </OptionButton>
            );
          })}
        </FilterGroup>
      ) : null}

      <Checkbox
        className="rounded-xl border border-line bg-surface px-3 py-3"
        checked={Boolean(filter.inStock)}
        onChange={(event) => update({ stock: event.target.checked })}
      >
        In stock only
      </Checkbox>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{title}</legend>
      <div className="flex flex-col gap-0.5">{children}</div>
    </fieldset>
  );
}

function OptionButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        "flex min-h-10 items-center gap-2.5 rounded-[10px] px-3 text-left text-[15px] transition-colors",
        selected ? "bg-brand-soft font-semibold text-brand-strong" : "text-ink-soft hover:bg-surface hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

export function ColorDot({ name, large }: { name: string | null; large?: boolean }) {
  const swatch = swatchFor(name);
  return (
    <span
      aria-hidden
      className={cx("shrink-0 rounded-full border border-ink/15", large ? "size-7" : "size-4")}
      style={
        swatch
          ? { background: swatch }
          : { background: "repeating-linear-gradient(45deg, #e5e7eb 0 3px, #f3f4f6 3px 6px)" }
      }
    />
  );
}

function ShopCard({ product, rate }: { product: ShopProduct; rate: number | null }) {
  const cart = useCart();
  const quantity = cart.quantityOf(product.id);
  const riel = toRiel(product.price, rate);
  const href = `/shop/product/${product.id}`;
  const stock = !product.inStock
    ? { text: "Sold out", tone: "bg-stop text-white" }
    : product.unitsLeft
      ? {
          text: `Only ${product.unitsLeft} left`,
          tone: "bg-warn-soft text-warn",
        }
      : null;

  return (
    <article
      className={cx(
        "group flex h-full flex-col overflow-hidden rounded-2xl border bg-surface shadow-card transition-colors",
        quantity > 0 ? "border-brand/50 ring-2 ring-brand/15" : "border-line hover:border-line-strong",
      )}
    >
      {/* The photo stands on a soft backdrop, whole and uncropped, like a phone on a display shelf.
          mix-blend-multiply melts a photo's white background into it. */}
      <Link
        href={href}
        className="relative isolate block aspect-square bg-page focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
        aria-label={product.name}
      >
        <ShopPhoto product={product} />
        {stock ? (
          <span className={cx("absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold", stock.tone)}>
            {stock.text}
          </span>
        ) : null}
        {quantity > 0 ? (
          <span className="absolute top-3 right-3 grid min-w-7 place-items-center rounded-full bg-brand px-2 py-1 text-xs font-bold text-white">
            {quantity} in cart
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {product.brandName ? (
          <Text tone="muted" size="sm">
            {product.brandName}
          </Text>
        ) : null}
        <h2 className="line-clamp-2 leading-snug font-semibold">
          <Link href={href} className="hover:text-brand-strong hover:underline">
            {product.name}
          </Link>
        </h2>
        <p className="mt-2 text-xl font-bold tracking-tight">
          {formatMoney(product.price)}
          {product.originalPrice != null ? (
            <Text as="span" tone="muted" size="base" weight="medium" className="ml-2 line-through">
              {formatMoney(product.originalPrice)}
            </Text>
          ) : null}
        </p>
        {riel ? (
          <Text tone="muted" size="sm">
            {formatRiel(riel)}
          </Text>
        ) : null}

        <div className="mt-auto pt-4">
          {quantity > 0 ? (
            <div className="flex items-center justify-between gap-2">
              <Text as="span" tone="go" size="sm" weight="semibold">
                In your cart
              </Text>
              <QuantityStepper
                name={product.name}
                value={quantity}
                max={cart.limitOf(product)}
                maxHint={`${cart.limitOf(product)} is the most you can order online`}
                onChange={(q) => cart.setQuantity(product, q)}
              />
            </div>
          ) : (
            <Button
              variant={product.inStock ? "primary" : "secondary"}
              className="w-full"
              disabled={!product.inStock}
              onClick={() => cart.setQuantity(product, 1)}
            >
              {product.inStock ? "Add to cart" : "Sold out"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

function ShopPhoto({ product }: { product: ShopProduct }) {
  const faded = !product.inStock && "opacity-50 grayscale";
  if (!product.imagePath) {
    const tint = brandTint(product.brandName);
    return (
      <span
        aria-hidden
        className={cx("absolute inset-0 grid place-items-center text-4xl font-bold", faded)}
        style={{ background: tint.bg, color: tint.fg }}
      >
        {monogram(product.modelName || product.name)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={productImageSrc(product.imagePath)}
      alt=""
      loading="lazy"
      className={cx(
        "absolute inset-0 size-full object-contain p-5 mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:p-6",
        faded,
      )}
    />
  );
}
