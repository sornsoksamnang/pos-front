"use client";

import { useId, useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { productImageSrc } from "@/components/product-thumb";
import { SerialsField } from "@/components/serials-field";
import { Button, Checkbox, Choice, Dialog, ErrorNote, Field, FormActions, SelectField, Text } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { catalog, products, purchases } from "@/lib/endpoints";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useSubmit } from "@/lib/use-submit";

interface ProductDialogProps {
  product: Product | null;
  onClose: () => void;
  onDone: () => void;
}

export function ReceiveStockDialog({ product, onClose, onDone }: ProductDialogProps) {
  return (
    <Dialog open={product !== null} onClose={onClose} title={`Receive stock: ${product?.name ?? ""}`}>
      {product ? <ReceiveStockForm product={product} onClose={onClose} onDone={onDone} /> : null}
    </Dialog>
  );
}

function ReceiveStockForm({ product, onClose, onDone }: ProductDialogProps & { product: Product }) {
  const { busy, error, run } = useSubmit();
  const suppliers = useResource("suppliers", purchases.suppliers);
  const [units, setUnits] = useState("");
  const [serials, setSerials] = useState<string[]>([]);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        run(
          () =>
            products.receiveStock(product.id, Number(units), Number(form.get("cost")), {
              serials: serials.length > 0 ? serials : undefined,
              supplierId: Number(form.get("supplier")) || undefined,
            }),
          // Confirm with what the server recorded, not what was typed.
          (received) =>
            `Received ${received.importUnit} × ${product.name} at ${formatMoney(received.pricePerUnit)} each.`,
          onDone,
        );
      }}
    >
      <Text tone="muted" size="sm">
        Currently {product.branchUnit} in stock in your branch.
      </Text>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Units received"
          type="number"
          min={1}
          step={1}
          required
          autoFocus
          value={units}
          onChange={(event) => {
            setUnits(event.target.value);
            setSerials((all) => all.slice(0, Number(event.target.value) || 0));
          }}
        />
        <Field
          label="Cost per unit"
          name="cost"
          type="number"
          min={0.1}
          step={0.01}
          required
          hint="Used for profit reports."
        />
      </div>
      <SelectField label="Supplier" name="supplier" defaultValue="">
        <option value="">Not recorded</option>
        {suppliers.data
          ?.filter((s) => s.active)
          .map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
      </SelectField>
      {product.tracksSerial ? <SerialsField value={serials} onChange={setSerials} max={Number(units) || 0} /> : null}
      <ErrorNote>{error}</ErrorNote>
      <FormActions onCancel={onClose} busy={busy} label="Add to stock" />
    </form>
  );
}

/** Whether each unit has an IMEI, its warranty, and the numbers of units already in stock. */
export function TrackingDialog({ product, onClose, onDone }: ProductDialogProps) {
  return (
    <Dialog open={product !== null} onClose={onClose} title={`IMEI and warranty: ${product?.name ?? ""}`}>
      {product ? <TrackingForm product={product} onClose={onClose} onDone={onDone} /> : null}
    </Dialog>
  );
}

function TrackingForm({ product, onClose, onDone }: ProductDialogProps & { product: Product }) {
  const { busy, error, run } = useSubmit();
  const [tracks, setTracks] = useState(product.tracksSerial);
  const [serials, setSerials] = useState<string[]>([]);
  const known = useResource(`serials-${product.id}`, () => products.serials(product.id));
  const unknown = Math.max(0, product.branchUnit - (known.data?.length ?? 0));

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const months = Number(new FormData(event.currentTarget).get("months")) || 0;
        run(
          async () => {
            await products.setTracking(product.id, tracks, months);
            if (tracks && serials.length > 0) await products.addSerials(product.id, serials);
          },
          "Saved.",
          onDone,
        );
      }}
    >
      <Checkbox checked={tracks} onChange={(event) => setTracks(event.target.checked)}>
        Ask for the IMEI of each unit sold
      </Checkbox>
      <Field
        label="Warranty (months)"
        name="months"
        type="number"
        min={0}
        max={120}
        step={1}
        defaultValue={product.warrantyMonths ?? 0}
        hint="Starts on the day of the sale and is printed on the receipt. 0 for none."
      />
      {tracks ? (
        <>
          <Text tone="muted" size="sm">
            {known.data?.length ?? 0} of {product.branchUnit} in your branch have a known IMEI. The others can be
            entered here, or when they are sold.
          </Text>
          {unknown > 0 ? (
            <SerialsField label="IMEI in stock" value={serials} onChange={setSerials} max={unknown} />
          ) : null}
          {known.data?.length ? (
            <Text tone="muted" size="sm" className="max-h-32 overflow-y-auto rounded-xl bg-page p-3 break-all">
              {known.data.map((unit) => unit.serial).join(", ")}
            </Text>
          ) : null}
        </>
      ) : null}
      <ErrorNote>{error || known.error}</ErrorNote>
      <FormActions onCancel={onClose} busy={busy} label="Save" />
    </form>
  );
}

export function SetPriceDialog({ product, onClose, onDone }: ProductDialogProps) {
  const { busy, error, run } = useSubmit();

  return (
    <Dialog open={product !== null} onClose={onClose} title={`Set price: ${product?.name ?? ""}`}>
      {product ? (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const price = Number(new FormData(event.currentTarget).get("price"));
            run(
              () => products.setPrice(product.id, price),
              `${product.name} now sells for ${formatMoney(price)}.`,
              onDone,
            );
          }}
        >
          <Field
            label="Sale price"
            name="price"
            type="number"
            min={0.01}
            step={0.01}
            defaultValue={product.salePrice ?? ""}
            required
            autoFocus
            hint={
              product.salePrice != null
                ? `Currently ${formatMoney(product.salePrice)}.`
                : "Not on sale until it has a price."
            }
          />
          <ErrorNote>{error}</ErrorNote>
          <FormActions onCancel={onClose} busy={busy} label="Save price" />
        </form>
      ) : null}
    </Dialog>
  );
}

export function NewProductDialog({
  open,
  onClose,
  onDone,
  brandName,
  modelName,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  /** Fill in the brand and model ahead, e.g. when adding from a model in the Catalog. */
  brandName?: string;
  modelName?: string;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="New product" variant="sheet">
      {/* Mounted only while open, so the form starts empty every time. */}
      {open ? (
        <NewProductForm onClose={onClose} onDone={onDone} initialBrand={brandName} initialModel={modelName} />
      ) : null}
    </Dialog>
  );
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function NewProductForm({
  onClose,
  onDone,
  initialBrand = "",
  initialModel = "",
}: {
  onClose: () => void;
  onDone: () => void;
  initialBrand?: string;
  initialModel?: string;
}) {
  const { busy, error, run } = useSubmit();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState(initialBrand);
  const [model, setModel] = useState(initialModel);
  const [color, setColor] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [cost, setCost] = useState("");
  const [barcode, setBarcode] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);

  const brands = useResource("brands", () => catalog.brands());
  const colors = useResource("colors", () => catalog.colors());
  // Suggest the models of the brand typed so far, once it matches a brand you already have.
  const knownBrand = brands.data?.list.find((b) => sameName(b.name, brand));
  const models = useResource(knownBrand ? `models-${knownBrand.id}` : null, () => catalog.models(knownBrand!.id));

  const isNew = (value: string, options?: { name: string }[]) =>
    value.trim() !== "" && options !== undefined && !options.some((o) => sameName(o.name, value));
  const autoName = model.trim() && color.trim() ? `${model.trim()} ${color.trim()}` : "";
  const units = Number(stock) || 0;
  const margin = Number(price) > 0 && Number(cost) > 0 ? Number(price) - Number(cost) : null;
  const ready = brand.trim() && model.trim() && color.trim();

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        // The photo goes up after the product exists, because the upload needs its id.
        let photoFailed = "";
        run(
          async () => {
            // The server reuses a brand, model or colour you already have (ignoring case) and creates the rest.
            const product = await products.create({
              name: name.trim() || undefined,
              brandName: brand.trim(),
              modelName: model.trim(),
              colorName: color.trim(),
              salePrice: price ? Number(price) : undefined,
              openingStock: units || undefined,
              unitCost: units && cost ? Number(cost) : undefined,
              barcode: barcode.trim() || undefined,
            });
            if (!photo) return product;
            try {
              return await products.uploadImage(product.id, photo);
            } catch (err) {
              photoFailed = errorMessage(err);
              return product;
            }
          },
          (product) =>
            photoFailed
              ? `${product.name} added, but the photo didn't upload: ${photoFailed} Open it to try again.`
              : product.salePrice && units
                ? `${product.name} added and ready to sell.`
                : `${product.name} added. ${product.salePrice ? "Receive stock" : "Set a price"} before selling it.`,
          onDone,
        );
      }}
    >
      <div className="-mx-1 flex-1 space-y-6 overflow-y-auto px-1 pb-4">
        <section className="space-y-4">
          <h3 className="font-semibold">Product</h3>
          <Text tone="muted" size="sm" className="-mt-2">
            Type or pick. Anything new, like a brand you don&apos;t sell yet, is added for you.
          </Text>

          <SuggestField
            label="Brand"
            placeholder="e.g. Apple"
            value={brand}
            onChange={setBrand}
            options={brands.data?.list}
            isNew={isNew(brand, brands.data?.list)}
            autoFocus={!initialBrand}
          />
          <SuggestField
            label="Model"
            placeholder="e.g. iPhone 15"
            value={model}
            onChange={setModel}
            options={knownBrand ? models.data : []}
            isNew={isNew(model, knownBrand ? models.data : [])}
          />
          <SuggestField
            label="Colour"
            placeholder="e.g. Black"
            value={color}
            onChange={setColor}
            options={colors.data}
            isNew={isNew(color, colors.data)}
            autoFocus={Boolean(initialBrand && initialModel)}
          />
          <Field
            label="Product name"
            maxLength={100}
            autoComplete="off"
            placeholder={autoName || "Filled in from model and colour"}
            hint={
              autoName
                ? `Leave empty to call it “${autoName}”, or type your own, e.g. “${model.trim()} 128GB ${color.trim()}”.`
                : "Optional. Leave empty to use the model and colour."
            }
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </section>

        <section className="space-y-4">
          <h3 className="font-semibold">Price and stock</h3>
          <Field
            label="Selling price ($)"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            hint="Leave empty to set it later. Without a price it can't be sold or shown in the shop."
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Units on hand"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              placeholder="0"
              value={stock}
              onChange={(event) => setStock(event.target.value)}
            />
            <Field
              label="Cost each ($)"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              placeholder="Optional"
              disabled={!units}
              value={units ? cost : ""}
              onChange={(event) => setCost(event.target.value)}
            />
          </div>
          {margin !== null ? (
            <Text size="sm" tone={margin > 0 ? "muted" : "stop"} weight={margin > 0 ? undefined : "semibold"}>
              {margin > 0
                ? `You make ${formatMoney(margin)} on each one (${Math.round((margin / Number(price)) * 100)}%).`
                : "The selling price is below the cost."}
            </Text>
          ) : null}
        </section>

        <section className="space-y-4">
          <h3 className="font-semibold">Photo</h3>
          <PhotoPicker file={photo} onChange={setPhoto} />
        </section>

        <section className="space-y-4">
          <h3 className="font-semibold">Barcode</h3>
          <Field
            label="Barcode or SKU"
            maxLength={64}
            autoComplete="off"
            hint="Optional. Scan the box so the register can find it by scanning."
            value={barcode}
            onChange={(event) => setBarcode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
        </section>
      </div>

      <div className="border-t border-line pt-4">
        <ErrorNote>{error || brands.error || colors.error}</ErrorNote>
        <FormActions onCancel={onClose} busy={busy} label="Add product" disabled={!ready} />
      </div>
    </form>
  );
}

/** A text box that suggests names you already have, and says when what you typed will be added as new. */
function SuggestField({
  label,
  value,
  onChange,
  options,
  isNew,
  placeholder,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options?: { id: number; name: string }[];
  isNew: boolean;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const listId = useId();
  return (
    <div>
      <Field
        label={label}
        list={listId}
        required
        maxLength={50}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {(options ?? []).map((option) => (
          <option key={option.id} value={option.name} />
        ))}
      </datalist>
      {isNew ? (
        <Text tone="go" size="sm" className="mt-1">
          New {label.toLowerCase()}: it will be added.
        </Text>
      ) : null}
    </div>
  );
}

export function AdjustStockDialog({ product, onClose, onDone }: ProductDialogProps) {
  const { busy, error, run } = useSubmit();
  const [direction, setDirection] = useState<"remove" | "add">("remove");
  const [serials, setSerials] = useState<string[]>([]);

  return (
    <Dialog open={product !== null} onClose={onClose} title={`Correct stock: ${product?.name ?? ""}`}>
      {product ? (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const units = Number(form.get("units"));
            const reason = String(form.get("reason"));
            const quantity = direction === "remove" ? -units : units;
            run(
              () => products.adjustStock(product.id, quantity, reason, serials.length > 0 ? serials : undefined),
              (movement) => `${product.name}: ${movement.balanceAfter} in stock now.`,
              () => {
                setSerials([]);
                onDone();
              },
            );
          }}
        >
          <Text tone="muted" size="sm">
            For changes that aren&apos;t a sale or a delivery: damaged, lost, or a stock count that doesn&apos;t match.
            Currently {product.branchUnit} in stock in your branch.
          </Text>
          <Choice
            label="Add or take away"
            options={[
              { value: "remove", label: "Take away" },
              { value: "add", label: "Add" },
            ]}
            value={direction}
            onChange={setDirection}
          />
          <Field
            label="Units"
            name="units"
            type="number"
            min={1}
            max={direction === "remove" ? product.branchUnit : undefined}
            step={1}
            required
            autoFocus
          />
          <Field
            label="Reason"
            name="reason"
            required
            maxLength={255}
            placeholder={direction === "remove" ? "Screen cracked in storage" : "Found in the back room"}
          />
          {product.tracksSerial ? <SerialsField value={serials} onChange={setSerials} max={1000} /> : null}
          <ErrorNote>{error}</ErrorNote>
          <FormActions onCancel={onClose} busy={busy} label="Save correction" />
        </form>
      ) : null}
    </Dialog>
  );
}

export function BarcodeDialog({ product, onClose, onDone }: ProductDialogProps) {
  const { busy, error, run } = useSubmit();

  return (
    <Dialog open={product !== null} onClose={onClose} title={`Barcode: ${product?.name ?? ""}`}>
      {product ? (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const barcode = String(new FormData(event.currentTarget).get("barcode")).trim();
            run(
              () => products.setBarcode(product.id, barcode),
              barcode ? `${product.name} scans as ${barcode}.` : `Barcode removed from ${product.name}.`,
              onDone,
            );
          }}
        >
          <Field
            label="Barcode or SKU"
            name="barcode"
            maxLength={64}
            defaultValue={product.barcode ?? ""}
            autoFocus
            autoComplete="off"
            hint="Click here and scan the box, or type the code. Leave empty to remove it."
            // A scanner ends with Enter, which would submit before you can check the code.
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
          <ErrorNote>{error}</ErrorNote>
          <FormActions onCancel={onClose} busy={busy} label="Save barcode" />
        </form>
      ) : null}
    </Dialog>
  );
}

export function PhotoDialog({ product, onClose, onDone }: ProductDialogProps) {
  const { busy, error, run } = useSubmit();
  const [file, setFile] = useState<File | null>(null);
  const [removing, setRemoving] = useState(false);

  function close() {
    setFile(null);
    onClose();
  }

  return (
    <Dialog open={product !== null} onClose={close} title={`Photo: ${product?.name ?? ""}`}>
      {product ? (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!file) return;
            run(
              () => products.uploadImage(product.id, file),
              `New photo saved for ${product.name}.`,
              () => {
                setFile(null);
                onDone();
              },
            );
          }}
        >
          <PhotoPicker
            file={file}
            onChange={setFile}
            current={product.imagePath ? productImageSrc(product.imagePath) : null}
          />
          <ErrorNote>{error}</ErrorNote>
          <div className="flex items-center justify-between gap-2 pt-2">
            {product.imagePath && !file ? (
              <Button
                variant="danger"
                busy={removing}
                onClick={async () => {
                  setRemoving(true);
                  await run(() => products.removeImage(product.id), `Photo removed from ${product.name}.`, onDone);
                  setRemoving(false);
                }}
              >
                Remove photo
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" busy={busy && !removing} disabled={!file || removing}>
                Save photo
              </Button>
            </div>
          </div>
        </form>
      ) : null}
    </Dialog>
  );
}
