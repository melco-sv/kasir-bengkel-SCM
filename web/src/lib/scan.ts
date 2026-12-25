import type { CatalogProduct } from "./types";

/** Produk dengan kode atau barcode yang persis sama; huruf besar-kecil baru diabaikan bila perlu. */
export function findByCode(products: CatalogProduct[], text: string) {
  const code = text.trim();
  const lower = code.toLowerCase();
  return (
    products.find((product) => product.code === code || product.barcodes.includes(code)) ??
    products.find((product) => [product.code, ...product.barcodes].some((item) => item.toLowerCase() === lower))
  );
}

/** Cocok bila semua kata ada di nama, atau teks utuh ada di kode atau barcode. */
export function matches(product: CatalogProduct, text: string) {
  const query = text.trim().toLowerCase();
  const name = product.name.toLowerCase();
  return (
    query.split(/\s+/).every((word) => name.includes(word)) ||
    [product.code, ...product.barcodes].some((code) => code.toLowerCase().includes(query))
  );
}
