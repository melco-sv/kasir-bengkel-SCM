import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { number } from "@/lib/format";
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
      <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
        <ProductForm key={product.id} product={product} categories={categories} />
        <ImageForm id={product.id} name={product.name} image={product.image} />
      </div>
    </>
  );
}
