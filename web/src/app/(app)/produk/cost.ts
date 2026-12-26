import type { Product } from "@/lib/types";

/** Barang dari kasir bermodal nol berarti harga belinya belum diketahui, bukan gratis. */
export function hasUnknownCost(product: Pick<Product, "is_incomplete" | "purchase_price">) {
  return product.is_incomplete && Number(product.purchase_price) === 0;
}
