import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { Alert, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, number } from "@/lib/format";
import type { Category, ProductDetail } from "@/lib/types";
import { ImageForm } from "../image-form";
import { ProductForm } from "../product-form";
import { StockButton } from "../stock-button";

export const metadata: Metadata = { title: "Rincian produk" };

export default async function ProductPage(props: PageProps<"/produk/[id]">) {
  const { id } = await props.params;
  const [product, categories] = await Promise.all([
    api<ProductDetail>(`/products/${encodeURIComponent(id)}`),
    api<Category[]>("/categories"),
  ]);

  return (
    <>
      <PageHeader title={product.name} note={`Stok ${number(product.stock)} ${product.unit}`}>
        <StockButton product={product} />
        <DeleteButton name={product.name} path={`/products/${product.id}`} goTo="/produk" />
      </PageHeader>
      {product.is_incomplete && (
        <div className="mb-5">
          <Alert tone="warning">
            Ditambahkan dari kasir{product.added_by && ` oleh ${product.added_by}`}
            {product.created_at && ` pada ${dateTime(product.created_at)}`}. Isi harga beli dan kategorinya; laba penjualan
            barang ini yang sudah terjadi ikut dihitung ulang. Cocokkan juga stoknya lewat Ubah stok.
          </Alert>
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
        <ProductForm key={product.id} product={product} categories={categories} />
        <ImageForm id={product.id} name={product.name} image={product.image} />
      </div>
    </>
  );
}
