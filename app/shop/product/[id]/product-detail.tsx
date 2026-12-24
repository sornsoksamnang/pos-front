"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { productImageSrc } from "@/components/product-thumb";
import { Badge, Button, cx, ErrorNote, QuantityStepper, Spinner, Text } from "@/components/ui";
import { brandTint, monogram } from "@/lib/brand-colors";
import { shop } from "@/lib/endpoints";
import { formatMoney, formatRiel, toRiel } from "@/lib/format";
import type { ShopProduct } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useCart } from "../../cart";
import { useShopInfo } from "../../shop-frame";
import { ColorDot } from "../../storefront";

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const product = useResource(`shop-product|${id}`, () => shop.product(Number(id)));

  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">
      <Link
        href="/shop"
        className="mb-5 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <span aria-hidden>←</span> All products
      </Link>
      {product.data ? (
        <Detail product={product.data} />
      ) : product.error ? (
        <div className="space-y-4">
          <ErrorNote>{product.error}</ErrorNote>
          <Text tone="muted">It may have sold out or been taken off the shop.</Text>
        </div>
      ) : (
        <div className="grid place-items-center py-24">
          <Spinner />
        </div>
      )}
    </main>
  );
}

function Detail({ product }: { product: ShopProduct }) {
  const info = useShopInfo();
  const cart = useCart();
  const quantity = cart.quantityOf(product.id);
  const riel = toRiel(product.price, info?.exchangeRate);
  const tint = brandTint(product.brandName);

  const facts = [
    ["Brand", product.brandName],
    ["Model", product.modelName],
    ["Colour", product.colorName],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <div className="grid gap-6 md:grid-cols-2 md:gap-10">
      <div className="isolate overflow-hidden rounded-3xl border border-line bg-page shadow-card">
        {product.imagePath ? (
          // Product photos come from whatever path the API stores, so they skip next/image optimisation.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={productImageSrc(product.imagePath)}
            alt={product.name}
            className="aspect-square w-full object-contain p-8 mix-blend-multiply"
          />
        ) : (
          <div
            aria-hidden
            className="grid aspect-square w-full place-items-center text-7xl font-bold"
            style={{ background: tint.bg, color: tint.fg }}
          >
            {monogram(product.modelName || product.name)}
          </div>
        )}
      </div>

      <div className="flex flex-col">
        {product.brandName ? (
          <Text tone="muted" weight="semibold">
            {product.brandName}
          </Text>
        ) : null}
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{product.name}</h1>

        <div className="mt-5">
          <p className="text-3xl font-bold">
            {formatMoney(product.price)}
            {product.originalPrice != null ? (
              <Text as="span" tone="muted" size="base" weight="medium" className="ml-2 line-through">
                {formatMoney(product.originalPrice)}
              </Text>
            ) : null}
          </p>
          {riel ? <Text tone="muted">{formatRiel(riel)}</Text> : null}
          {info && info.taxRate > 0 ? (
            <Text tone="muted" size="sm" className="mt-1">
              VAT {info.taxRate}% is added in store.
            </Text>
          ) : null}
        </div>

        <p className="mt-4">
          <Badge tone={!product.inStock ? "stop" : product.unitsLeft ? "warn" : "go"} size="md" className="gap-2">
            <span aria-hidden className="size-2 rounded-full bg-current" />
            {!product.inStock ? "Sold out" : product.unitsLeft ? `Only ${product.unitsLeft} left` : "In stock"}
          </Badge>
        </p>

        <ColourChoices product={product} />

        <div className="mt-6">
          {quantity > 0 ? (
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-brand/40 bg-brand-soft/50 p-4">
              <Text as="span" tone="go" weight="semibold">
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
              className="h-12 w-full text-base sm:w-auto sm:px-10"
              disabled={!product.inStock}
              onClick={() => cart.setQuantity(product, 1)}
            >
              {product.inStock ? "Add to cart" : "Sold out"}
            </Button>
          )}
        </div>

        {facts.length > 0 ? (
          <dl className="mt-8 divide-y divide-line rounded-2xl border border-line bg-surface">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 px-4 py-3">
                <Text as="dt" tone="muted">
                  {label}
                </Text>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <Text tone="muted" size="sm" className="mt-6">
          {info?.khqr
            ? "Order online and pay now with KHQR, or pay when you collect it in store: cash in dollars or riel, card or QR."
            : "Reserve it online and pay when you collect it in store: cash in dollars or riel, card or QR."}
          {info?.phone ? ` Questions? Call ${info.phone}.` : ""}
        </Text>
      </div>
    </div>
  );
}

/** The same model in its other colours. Each one is its own product, so choosing one opens its page. */
function ColourChoices({ product }: { product: ShopProduct }) {
  const variants = useResource(`shop-variants|${product.id}`, () => shop.variants(product.id));
  const list = variants.data ?? [];
  if (list.length < 2) return null;

  return (
    <fieldset className="mt-6">
      <legend className="mb-2 font-semibold">
        Colour:{" "}
        <Text as="span" tone="soft" weight="normal">
          {product.colorName}
        </Text>
      </legend>
      <div className="flex flex-wrap gap-2">
        {list.map((option) => {
          const current = option.id === product.id;
          return (
            <Link
              key={option.id}
              href={`/shop/product/${option.id}`}
              replace
              scroll={false}
              aria-current={current ? "page" : undefined}
              className={cx(
                "flex items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-1.5 text-sm font-semibold transition-colors",
                current
                  ? "border-ink bg-surface ring-2 ring-ink/10"
                  : "border-line bg-surface hover:border-line-strong",
                !option.inStock && "text-muted",
              )}
            >
              <ColorDot name={option.colorName} large />
              {option.colorName}
              {!option.inStock ? <span className="font-normal">(sold out)</span> : null}
            </Link>
          );
        })}
      </div>
    </fieldset>
  );
}
