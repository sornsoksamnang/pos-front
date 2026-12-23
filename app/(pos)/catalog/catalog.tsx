"use client";

import { ProductThumb } from "@/components/product-thumb";
import { useState } from "react";
import { SearchIcon } from "@/components/icons";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  cx,
  Dialog,
  ErrorNote,
  Field,
  Page,
  PageHeader,
  Pager,
  SelectField,
  Spinner,
  Text,
} from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { catalog, products } from "@/lib/endpoints";
import { brandTint } from "@/lib/brand-colors";
import { formatMoney } from "@/lib/format";
import type { Brand, Color, Model } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";
import { NewProductDialog } from "../inventory/dialogs";

type Editing =
  | { kind: "new-brand" }
  | { kind: "rename-brand"; brand: Brand }
  | { kind: "new-model"; brand: Brand | null }
  | { kind: "rename-model"; model: Model; brand: Brand }
  | { kind: "new-product"; model: Model; brand: Brand }
  | null;

export function Catalog() {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Brand | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  // Bumped after adding a model or product so the brand panel loads fresh lists.
  const [panelVersion, setPanelVersion] = useState(0);
  const debouncedQuery = useDebounced(query.trim());

  const brands = useResource(`${debouncedQuery}|${page}`, () =>
    catalog.brandPage({ name: debouncedQuery || undefined, page }),
  );
  const colors = useResource("colors", () => catalog.colors());

  const pagination = brands.data?.pagination;

  function finish(message: string, after?: () => void) {
    toast(message);
    setEditing(null);
    after?.();
  }

  return (
    <Page>
      <PageHeader
        title="Catalog"
        description="Brands, their models and the colours you stock. A product is one model in one colour."
      >
        <Button onClick={() => setEditing({ kind: "new-brand" })}>New brand</Button>
        <Button variant="primary" onClick={() => setEditing({ kind: "new-model", brand: selected })}>
          New model
        </Button>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <section aria-label="Brands" className="self-start rounded-2xl border border-line bg-surface shadow-card">
          <label className="relative block border-b border-line p-3">
            <span className="sr-only">Search brands</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-6 size-5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search brands"
              className="h-10 w-full rounded-[10px] border border-line-strong pr-3 pl-10 focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none"
            />
          </label>

          <ErrorNote>{brands.error}</ErrorNote>

          <ul className="max-h-[60vh] overflow-y-auto p-2">
            {(brands.data?.list ?? []).map((brand) => (
              <li key={brand.id}>
                <button
                  type="button"
                  aria-current={selected?.id === brand.id ? "true" : undefined}
                  onClick={() => setSelected(brand)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left font-medium",
                    selected?.id === brand.id ? "bg-brand-soft text-brand-strong" : "hover:bg-page",
                  )}
                >
                  <BrandMark name={brand.name} />
                  {brand.name}
                </button>
              </li>
            ))}
            {brands.data?.list.length === 0 ? (
              <li className="px-3 py-8 text-center text-muted">
                {debouncedQuery ? `No brand called “${debouncedQuery}”.` : "No brands yet."}
              </li>
            ) : null}
            {!brands.data && brands.loading ? (
              <li className="grid place-items-center py-8">
                <Spinner />
              </li>
            ) : null}
          </ul>

          {pagination ? (
            <Text tone="muted" size="sm" className="border-t border-line px-4 py-2.5">
              {pagination.totalElements} {pagination.totalElements === 1 ? "brand" : "brands"}
            </Text>
          ) : null}
          {pagination && pagination.totalPages > 1 ? (
            <div className="border-t border-line px-3 pb-3">
              <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} />
            </div>
          ) : null}
        </section>

        <div className="space-y-6">
          {selected ? (
            <BrandPanel
              key={`${selected.id}-${panelVersion}`}
              brand={selected}
              onRename={() => setEditing({ kind: "rename-brand", brand: selected })}
              onAddModel={() => setEditing({ kind: "new-model", brand: selected })}
              onAddProduct={(model) => setEditing({ kind: "new-product", model, brand: selected })}
              onRenameModel={(model) => setEditing({ kind: "rename-model", model, brand: selected })}
            />
          ) : (
            <section className="grid min-h-48 place-items-center rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-center text-muted">
              Pick a brand to see its models and products.
            </section>
          )}

          <ColorsPanel colors={colors.data} error={colors.error} onAdded={colors.reload} />
        </div>
      </div>

      <Dialog open={editing?.kind === "new-brand"} onClose={() => setEditing(null)} title="New brand">
        {editing?.kind === "new-brand" ? (
          <NameForm
            label="Brand name"
            action="Add brand"
            onCancel={() => setEditing(null)}
            onSubmit={async (name) => {
              const brand = await catalog.createBrand(name);
              finish(`${brand.name} added.`, () => {
                brands.reload();
                setSelected(brand);
              });
            }}
          />
        ) : null}
      </Dialog>

      <Dialog open={editing?.kind === "rename-brand"} onClose={() => setEditing(null)} title="Rename brand">
        {editing?.kind === "rename-brand" ? (
          <NameForm
            label="Brand name"
            action="Save name"
            initial={editing.brand.name}
            hint="Product names don't change: they're made from the model and colour."
            onCancel={() => setEditing(null)}
            onSubmit={async (name) => {
              const brand = await catalog.renameBrand(editing.brand.id, name);
              finish(`Renamed to ${brand.name}.`, () => {
                brands.reload();
                setSelected(brand);
              });
            }}
          />
        ) : null}
      </Dialog>

      <Dialog
        open={editing?.kind === "new-model"}
        onClose={() => setEditing(null)}
        title={editing?.kind === "new-model" && editing.brand ? `New ${editing.brand.name} model` : "New model"}
      >
        {editing?.kind === "new-model" ? (
          <NewModelForm
            brand={editing.brand}
            onCancel={() => setEditing(null)}
            onDone={(brand, name) =>
              finish(`${name} added to ${brand.name}.`, () => {
                setSelected(brand);
                setPanelVersion((v) => v + 1);
              })
            }
          />
        ) : null}
      </Dialog>

      <Dialog open={editing?.kind === "rename-model"} onClose={() => setEditing(null)} title="Rename model">
        {editing?.kind === "rename-model" ? (
          <NameForm
            label="Model name"
            action="Save name"
            initial={editing.model.name}
            maxLength={50}
            hint="Its products are renamed too, for example “Galaxy S25 Black”, unless you gave them their own name."
            onCancel={() => setEditing(null)}
            onSubmit={async (name) => {
              const model = await catalog.renameModel(editing.model.id, name);
              finish(`Renamed to ${model.name}.`, () => setPanelVersion((v) => v + 1));
            }}
          />
        ) : null}
      </Dialog>

      <NewProductDialog
        open={editing?.kind === "new-product"}
        brandName={editing?.kind === "new-product" ? editing.brand.name : undefined}
        modelName={editing?.kind === "new-product" ? editing.model.name : undefined}
        onClose={() => setEditing(null)}
        onDone={() => {
          setEditing(null);
          setPanelVersion((v) => v + 1);
          colors.reload();
        }}
      />
    </Page>
  );
}

function BrandPanel({
  brand,
  onRename,
  onAddModel,
  onAddProduct,
  onRenameModel,
}: {
  brand: Brand;
  onRename: () => void;
  onAddModel: () => void;
  onAddProduct: (model: Model) => void;
  onRenameModel: (model: Model) => void;
}) {
  const models = useResource(`models-${brand.id}`, () => catalog.models(brand.id));
  // Product search matches brand names; keep only exact matches for this brand.
  const stock = useResource(`products-${brand.id}`, () => products.search({ q: brand.name, limit: 100 }));
  const brandProducts = (stock.data?.list ?? []).filter((p) => p.brandName === brand.name);

  return (
    <section aria-label={brand.name} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
        <h2 className="flex items-center gap-3 text-xl font-bold">
          <BrandMark name={brand.name} large />
          {brand.name}
        </h2>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={onRename}>
            Rename
          </Button>
          <Button size="sm" onClick={onAddModel}>
            Add model
          </Button>
        </div>
      </header>

      <ErrorNote>{models.error || stock.error}</ErrorNote>

      <div className="grid gap-px bg-line md:grid-cols-2">
        <div className="bg-surface p-5">
          <h3 className="mb-3 font-semibold">Models</h3>
          {models.data?.length === 0 ? (
            <Text tone="muted">No models yet. Add one to create products for {brand.name}.</Text>
          ) : (
            <ul className="divide-y divide-line">
              {(models.data ?? []).map((model) => (
                <li key={model.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">{model.name}</span>
                  <span className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => onRenameModel(model)}>
                      Rename
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => onAddProduct(model)}>
                      Add product
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {models.loading && !models.data ? <Spinner /> : null}
        </div>

        <div className="bg-surface p-5">
          <h3 className="mb-3 font-semibold">Products</h3>
          {stock.data && brandProducts.length === 0 ? (
            <Text tone="muted">Nothing on the shelf for {brand.name} yet.</Text>
          ) : (
            <ul className="divide-y divide-line">
              {brandProducts.map((product) => (
                <li key={product.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="flex min-w-0 items-center gap-3">
                    <ProductThumb product={product} size="sm" />
                    <span className="truncate">{product.name}</span>
                  </span>
                  <span className="flex items-center gap-2 text-sm">
                    {product.salePrice != null ? formatMoney(product.salePrice) : <Badge tone="stop">No price</Badge>}
                    <Badge
                      tone={product.availableUnit === 0 ? "stop" : product.availableUnit <= 5 ? "warn" : "neutral"}
                    >
                      {product.availableUnit} in stock
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {stock.loading && !stock.data ? <Spinner /> : null}
        </div>
      </div>
    </section>
  );
}

function ColorsPanel({ colors, error, onAdded }: { colors?: Color[]; error?: string; onAdded: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [addError, setAddError] = useState("");

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (colors?.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setAddError(`${trimmed} is already on the list.`);
      return;
    }
    setBusy(true);
    setAddError("");
    try {
      await catalog.createColor(trimmed);
      toast(`${trimmed} added.`);
      setName("");
      onAdded();
    } catch (err) {
      setAddError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Colours" className="rounded-2xl border border-line bg-surface p-5 shadow-card">
      <h2 className="mb-3 font-semibold">Colours</h2>
      <ErrorNote>{error}</ErrorNote>
      <ul className="mb-4 flex flex-wrap gap-2">
        {(colors ?? []).map((color) => (
          <li key={color.id} className="rounded-full bg-page px-3 py-1 text-sm font-medium">
            {color.name}
          </li>
        ))}
        {colors?.length === 0 ? <li className="text-muted">No colours yet.</li> : null}
      </ul>
      <form onSubmit={add} className="flex max-w-sm gap-2">
        <label htmlFor="new-colour" className="sr-only">
          New colour
        </label>
        <input
          id="new-colour"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="New colour, e.g. Titanium Blue"
          className="h-10 min-w-0 flex-1 rounded-[10px] border border-line-strong px-3 shadow-card focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none"
        />
        <Button type="submit" busy={busy} disabled={!name.trim()}>
          Add colour
        </Button>
      </form>
      {addError ? (
        <div className="mt-3">
          <ErrorNote>{addError}</ErrorNote>
        </div>
      ) : null}
    </section>
  );
}

function NameForm({
  label,
  action,
  initial = "",
  hint,
  maxLength,
  onCancel,
  onSubmit,
}: {
  label: string;
  action: string;
  initial?: string;
  hint?: string;
  maxLength?: number;
  onCancel: () => void;
  onSubmit: (name: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("name")).trim();
        if (!name) return;
        setBusy(true);
        setError("");
        try {
          await onSubmit(name);
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <Field label={label} name="name" defaultValue={initial} required autoFocus maxLength={maxLength} hint={hint} />
      <ErrorNote>{error}</ErrorNote>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" busy={busy}>
          {action}
        </Button>
      </div>
    </form>
  );
}

function BrandMark({ name, large }: { name: string; large?: boolean }) {
  const tint = brandTint(name);
  return (
    <span
      aria-hidden
      className={cx(
        "grid shrink-0 place-items-center rounded-lg font-bold",
        large ? "size-10 text-base" : "size-7 text-xs",
      )}
      style={{ background: tint.bg, color: tint.fg }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Adds a model; asks for the brand too when opened from the page header with no brand picked. */
function NewModelForm({
  brand,
  onCancel,
  onDone,
}: {
  brand: Brand | null;
  onCancel: () => void;
  onDone: (brand: Brand, name: string) => void;
}) {
  const [brandId, setBrandId] = useState(brand ? String(brand.id) : "");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const brands = useResource(brand ? null : "all-brands", () => catalog.brands());
  const chosen = brand ?? brands.data?.list.find((b) => String(b.id) === brandId) ?? null;

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!chosen || !name.trim()) return;
        setBusy(true);
        setError("");
        try {
          const model = await catalog.createModel(chosen.id, name.trim());
          onDone(chosen, model.name);
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      {brand ? null : (
        <SelectField
          label="Brand"
          value={brandId}
          required
          autoFocus
          onChange={(event) => setBrandId(event.target.value)}
        >
          <option value="">Choose a brand</option>
          {(brands.data?.list ?? []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </SelectField>
      )}
      <Field
        label="Model name"
        required
        autoFocus={Boolean(brand)}
        maxLength={50}
        placeholder={chosen?.name === "Apple" ? "iPhone 16 Pro" : "Galaxy S25"}
        hint="Then add a product for each colour you stock."
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <ErrorNote>{error || brands.error}</ErrorNote>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" busy={busy} disabled={!chosen || !name.trim()}>
          Add model
        </Button>
      </div>
    </form>
  );
}
