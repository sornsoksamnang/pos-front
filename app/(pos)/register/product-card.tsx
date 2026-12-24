"use client";

import { PlusIcon } from "@/components/icons";
import { ProductThumb } from "@/components/product-thumb";
import { cx, Text } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Product } from "@/lib/types";

export function canSell(product: Product) {
  return product.active && product.branchUnit > 0 && product.salePrice != null;
}

export function ProductCard({ product, inCart, onAdd }: { product: Product; inCart: number; onAdd: () => void }) {
  const sellable = canSell(product);
  const lowStock = product.branchUnit > 0 && product.branchUnit <= 3;

  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={!sellable}
      className={cx(
        "group relative flex h-full w-full flex-col rounded-2xl border bg-surface p-2.5 text-left shadow-card transition",
        sellable
          ? "border-line hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised"
          : "cursor-not-allowed border-line opacity-60",
        inCart > 0 && "border-brand ring-2 ring-brand/20",
      )}
    >
      <ProductThumb product={product} />

      {inCart > 0 ? (
        <span className="absolute top-4 right-4 grid min-w-7 place-items-center rounded-full bg-brand px-2 py-0.5 text-sm font-bold text-white shadow-card">
          {inCart}
        </span>
      ) : null}

      <span className="mt-3 px-1 leading-snug font-semibold wrap-anywhere">{product.name}</span>
      <Text as="span" tone="muted" size="sm" className="px-1">
        {product.brandName ?? "No brand"}
      </Text>

      <span className="mt-auto flex items-center justify-between gap-2 px-1 pt-3">
        {product.salePrice != null ? (
          <span className="text-lg font-bold">
            {formatMoney(product.promoPrice ?? product.salePrice)}
            {product.promoPrice != null ? (
              <Text as="span" tone="muted" size="sm" className="ml-1.5 line-through">
                {formatMoney(product.salePrice)}
              </Text>
            ) : null}
          </span>
        ) : (
          <Text as="span" tone="stop" size="sm" weight="semibold">
            No price
          </Text>
        )}
        {sellable ? (
          <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-brand-strong transition-colors group-hover:bg-brand group-hover:text-white">
            <PlusIcon className="size-[18px]" />
          </span>
        ) : null}
      </span>
      <span
        className={cx(
          "px-1 pt-1 text-xs font-semibold",
          product.branchUnit <= 0 ? "text-stop" : lowStock ? "text-warn" : "text-muted",
        )}
      >
        {product.branchUnit <= 0 ? t("Sold out") : `${product.branchUnit} ${t("in stock")}`}
      </span>
    </button>
  );
}
