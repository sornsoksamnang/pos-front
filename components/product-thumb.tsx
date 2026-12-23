import { brandTint, monogram } from "@/lib/brand-colors";
import type { Product } from "@/lib/types";
import { cx } from "./ui";

/** The product's photo when it has one, otherwise a monogram in its brand's tint. */
export function ProductThumb({
  product,
  size = "md",
}: {
  /** Brand and model only matter for the monogram, so lists that don't have them can leave them out. */
  product: Pick<Product, "name" | "imagePath"> & Partial<Pick<Product, "brandName" | "modelName">>;
  size?: "sm" | "md" | "lg";
}) {
  const tint = brandTint(product.brandName);
  const box =
    size === "sm"
      ? "size-10 rounded-lg text-sm"
      : size === "lg"
        ? "size-20 rounded-2xl text-2xl"
        : "aspect-[16/9] w-full rounded-xl text-2xl";

  if (product.imagePath) {
    return (
      // Product photos come from whatever path the API stores, so they skip next/image optimisation.
      // object-contain: product shots are usually tall phones, and cropping them cuts off the top and bottom.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={productImageSrc(product.imagePath)}
        alt=""
        className={cx(box, "shrink-0 bg-page object-contain mix-blend-multiply", size === "sm" ? "p-0.5" : "p-2")}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={cx(box, "grid shrink-0 place-items-center font-bold")}
      style={{ background: tint.bg, color: tint.fg }}
    >
      {monogram(product.modelName || product.name)}
    </span>
  );
}

/**
 * Photos uploaded to the API are stored as "/products/{id}/image?v=..." (a backend path), so they
 * go through the /api proxy. Links typed in by hand are used as they are.
 */
export function productImageSrc(imagePath: string) {
  return imagePath.startsWith("/products/") ? `/api${imagePath}` : imagePath;
}
