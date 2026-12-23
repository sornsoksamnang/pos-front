"use client";

import { useState } from "react";
import { ChevronIcon, DownloadIcon, SearchIcon } from "@/components/icons";
import { ProductThumb } from "@/components/product-thumb";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Dialog,
  EmptyRow,
  ErrorNote,
  Notice,
  Page,
  PageHeader,
  Pager,
  Spinner,
  Table,
  Text,
} from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { exports, products } from "@/lib/endpoints";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { MovementType, Product } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";
import {
  AdjustStockDialog,
  BarcodeDialog,
  NewProductDialog,
  PhotoDialog,
  ReceiveStockDialog,
  SetPriceDialog,
} from "./dialogs";

type Action = { kind: "stock" | "price" | "adjust" | "barcode" | "photo"; product: Product } | { kind: "new" } | null;

export function Inventory() {
  const [query, setQuery] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  // Bumped after stock or price changes so the open product reloads with the new numbers.
  const [detailVersion, setDetailVersion] = useState(0);
  const debouncedQuery = useDebounced(query.trim());
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  async function exportCsv() {
    setExporting(true);
    try {
      await exports.products();
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setExporting(false);
    }
  }

  const list = useResource(`${debouncedQuery}|${inStockOnly}|${page}`, () =>
    products.search({ q: debouncedQuery, inStock: inStockOnly, page, limit: 25 }),
  );
  const detail = useResource(openId === null ? null : `${openId}#${detailVersion}`, () => products.get(openId!));

  const rows = list.data?.list ?? [];
  const pagination = list.data?.pagination;

  function done() {
    setAction(null);
    list.reload();
    setDetailVersion((v) => v + 1);
  }

  return (
    <Page>
      <PageHeader
        title="Inventory"
        description="Stock levels and prices. Open a product to receive stock or change its price."
      >
        <Button onClick={exportCsv} busy={exporting}>
          <DownloadIcon className="size-[18px]" />
          Export CSV
        </Button>
        <Button variant="primary" onClick={() => setAction({ kind: "new" })}>
          New product
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative w-full max-w-md">
          <span className="sr-only">Search products</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search by brand, model or colour"
            className="h-11 w-full rounded-[10px] border border-line-strong bg-surface pr-3 pl-11 shadow-card focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none"
          />
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium select-none">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(event) => {
              setInStockOnly(event.target.checked);
              setPage(1);
            }}
            className="size-4 accent-brand"
          />
          In stock only
        </label>
      </div>

      <ErrorNote>{list.error}</ErrorNote>

      <Table
        head={
          <>
            <th>Product</th>
            <th className="hidden md:table-cell">Colour</th>
            <th className="text-right">In stock</th>
            <th className="text-right">Sale price</th>
            <th className="w-10">
              <span className="sr-only">Open</span>
            </th>
          </>
        }
      >
        {rows.map((product) => (
          <tr key={product.id} onClick={() => setOpenId(product.id)} className="cursor-pointer hover:bg-page/70">
            <td>
              <div className="flex items-center gap-3">
                <ProductThumb product={product} size="sm" />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpenId(product.id);
                    }}
                    className="block truncate text-left font-semibold hover:text-brand-strong"
                  >
                    {product.name}
                  </button>
                  <Text as="span" tone="muted">
                    {product.brandName ?? "No brand"}
                  </Text>
                </div>
              </div>
            </td>
            <td className="hidden md:table-cell">{product.colorName ?? "–"}</td>
            <td className="text-right">
              <StockBadge units={product.availableUnit} />
            </td>
            <td className="text-right font-semibold">
              {product.salePrice != null ? formatMoney(product.salePrice) : <Badge tone="stop">Not set</Badge>}
            </td>
            <td className="text-muted">
              <ChevronIcon className="size-4" />
            </td>
          </tr>
        ))}
        {list.data && rows.length === 0 ? (
          <EmptyRow colSpan={5}>
            {debouncedQuery
              ? "No products match your search."
              : "No products yet. Add your first one with New product."}
          </EmptyRow>
        ) : null}
        {!list.data && list.loading ? (
          <EmptyRow colSpan={5}>
            <Spinner className="text-brand" />
          </EmptyRow>
        ) : null}
      </Table>

      {pagination ? (
        <div className="flex items-center justify-between">
          <Text tone="muted" size="sm" className="mt-4">
            {pagination.totalElements} {pagination.totalElements === 1 ? "product" : "products"}
          </Text>
          <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} />
        </div>
      ) : null}

      <Dialog open={openId !== null} onClose={() => setOpenId(null)} title="Product" variant="sheet">
        <ErrorNote>{detail.error}</ErrorNote>
        {detail.data && !detail.loading ? (
          <ProductDetail
            product={detail.data}
            onReceive={() => setAction({ kind: "stock", product: detail.data! })}
            onPrice={() => setAction({ kind: "price", product: detail.data! })}
            onAdjust={() => setAction({ kind: "adjust", product: detail.data! })}
            onBarcode={() => setAction({ kind: "barcode", product: detail.data! })}
            onPhoto={() => setAction({ kind: "photo", product: detail.data! })}
            historyKey={detailVersion}
          />
        ) : (
          <div className="grid flex-1 place-items-center">
            <Spinner className="text-brand" />
          </div>
        )}
      </Dialog>

      <ReceiveStockDialog
        product={action?.kind === "stock" ? action.product : null}
        onClose={() => setAction(null)}
        onDone={done}
      />
      <SetPriceDialog
        product={action?.kind === "price" ? action.product : null}
        onClose={() => setAction(null)}
        onDone={done}
      />
      <AdjustStockDialog
        product={action?.kind === "adjust" ? action.product : null}
        onClose={() => setAction(null)}
        onDone={done}
      />
      <BarcodeDialog
        product={action?.kind === "barcode" ? action.product : null}
        onClose={() => setAction(null)}
        onDone={done}
      />
      <PhotoDialog
        product={action?.kind === "photo" ? action.product : null}
        onClose={() => setAction(null)}
        onDone={done}
      />
      <NewProductDialog open={action?.kind === "new"} onClose={() => setAction(null)} onDone={done} />
    </Page>
  );
}

function StockBadge({ units }: { units: number }) {
  if (units === 0) return <Badge tone="stop">Sold out</Badge>;
  if (units <= 5) return <Badge tone="warn">{units} left</Badge>;
  return <span className="font-medium">{units}</span>;
}

function ProductDetail({
  product,
  onReceive,
  onPrice,
  onAdjust,
  onBarcode,
  onPhoto,
  historyKey,
}: {
  product: Product;
  onReceive: () => void;
  onPrice: () => void;
  onAdjust: () => void;
  onBarcode: () => void;
  onPhoto: () => void;
  /** Changes after any stock change, so the history reloads. */
  historyKey: number;
}) {
  const stockValue = product.salePrice != null ? product.salePrice * product.availableUnit : null;

  return (
    <div className="-mx-5 flex min-h-0 flex-1 flex-col overflow-y-auto px-5 sm:-mx-6 sm:px-6">
      <div className="flex items-center gap-4">
        <ProductThumb product={product} size="lg" />
        <div className="min-w-0">
          <p className="text-xl font-bold">{product.name}</p>
          <Text tone="muted">{product.brandName ?? "No brand"}</Text>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-page p-4">
          <Text tone="muted" size="sm">
            In stock
          </Text>
          <p className="mt-1 text-2xl font-bold">{product.availableUnit}</p>
        </div>
        <div className="rounded-xl bg-page p-4">
          <Text tone="muted" size="sm">
            Sale price
          </Text>
          <p className="mt-1 text-2xl font-bold">
            {product.salePrice != null ? formatMoney(product.salePrice) : "Not set"}
          </p>
        </div>
      </div>

      <dl className="mt-6 divide-y divide-line text-sm">
        {[
          ["Brand", product.brandName ?? "–"],
          ["Model", product.modelName ?? "–"],
          ["Colour", product.colorName ?? "–"],
          ["Barcode", product.barcode ?? "None"],
          ["Stock value at sale price", stockValue != null ? formatMoney(stockValue) : "–"],
          ["Product number", `#${product.id}`],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between py-2.5">
            <Text as="dt" tone="muted">
              {label}
            </Text>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      {product.salePrice == null ? (
        <Notice tone="warn" className="mt-4 text-sm">
          This product can&apos;t be sold until it has a price.
        </Notice>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-2">
        <Button variant="primary" className="h-11" onClick={onReceive}>
          Receive stock
        </Button>
        <Button className="h-11" onClick={onPrice}>
          {product.salePrice == null ? "Set price" : "Change price"}
        </Button>
        <Button variant="ghost" onClick={onAdjust}>
          Correct stock
        </Button>
        <Button variant="ghost" onClick={onBarcode}>
          {product.barcode ? "Change barcode" : "Add barcode"}
        </Button>
        <Button variant="ghost" className="col-span-2" onClick={onPhoto}>
          {product.imagePath ? "Change photo" : "Add photo"}
        </Button>
      </div>

      <StockHistory key={`${product.id}-${historyKey}`} productId={product.id} />
    </div>
  );
}

const movementLabel: Record<MovementType, string> = {
  RECEIVED: "Received",
  SOLD: "Sold",
  REFUNDED: "Returned",
  ADJUSTED: "Corrected",
};

/** Every change to the stock count, newest first, so a number that looks wrong can be explained. */
function StockHistory({ productId }: { productId: number }) {
  const [page, setPage] = useState(1);
  const history = useResource(`movements-${productId}-${page}`, () => products.movements(productId, page));
  const rows = history.data?.list ?? [];
  const pagination = history.data?.pagination;

  return (
    <section className="mt-8 pb-2">
      <h3 className="mb-2 font-semibold">Stock history</h3>
      <ErrorNote>{history.error}</ErrorNote>
      {history.data && rows.length === 0 ? (
        <Text tone="muted" size="sm">
          No changes recorded yet. History starts from the first delivery, sale or correction.
        </Text>
      ) : (
        <ol className="divide-y divide-line rounded-xl border border-line text-sm">
          {rows.map((m) => (
            <li key={m.id} className="flex items-start gap-3 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {movementLabel[m.type]}
                  {m.type === "SOLD" || m.type === "REFUNDED" ? (
                    <Text as="span" tone="muted" weight="normal">
                      {" "}
                      on sale #{m.referenceId}
                    </Text>
                  ) : null}
                </p>
                <Text tone="muted">
                  {formatDateTime(m.createdAt)}
                  {m.userName ? `, ${m.userName}` : ""}
                </Text>
                {m.note ? <Text tone="muted">{m.note}</Text> : null}
              </div>
              <div className="text-right">
                <Text tone={m.quantity > 0 ? "go" : "stop"} weight="bold">
                  {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                </Text>
                <Text tone="muted">{m.balanceAfter} left</Text>
              </div>
            </li>
          ))}
          {!history.data && history.loading ? (
            <li className="grid place-items-center py-6">
              <Spinner />
            </li>
          ) : null}
        </ol>
      )}
      {pagination && pagination.totalPages > 1 ? (
        <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} />
      ) : null}
    </section>
  );
}
