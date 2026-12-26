import type { Metadata } from "next";
import Link from "next/link";
import { Badge, FilterBar, Labeled, PageHeader, Pagination, Table } from "@/components/ui";
import { api, one } from "@/lib/api";
import { number, rupiah } from "@/lib/format";
import type { Category, Page, Product } from "@/lib/types";
import { hasUnknownCost } from "./cost";
import { StockButton } from "./stock-button";

export const metadata: Metadata = { title: "Produk" };

export default async function ProductsPage(props: PageProps<"/produk">) {
  const query = await props.searchParams;
  const filter = {
    search: one(query.search),
    category_id: one(query.category_id),
    low_stock: one(query.low_stock),
  };
  const [products, categories, incomplete] = await Promise.all([
    api<Page<Product>>("/products", { ...filter, page: one(query.page) }),
    api<Category[]>("/categories"),
    api<Page<Product>>("/products", { incomplete: "true" }),
  ]);

  return (
    <>
      <PageHeader title="Produk">
        <Link href="/produk/lengkapi" className="btn btn-secondary">
          Lengkapi data
          {incomplete.total > 0 && (
            <span className="rounded bg-lamp px-1.5 text-sm font-bold text-lamp-ink tabular-nums">{number(incomplete.total)}</span>
          )}
        </Link>
        <Link href="/produk/baru" className="btn btn-primary">
          Tambah produk
        </Link>
      </PageHeader>
      <FilterBar path="/produk">
        <Labeled label="Nama atau kode" className="min-w-60 flex-1">
          <input key={filter.search} className="field" type="search" name="search" defaultValue={filter.search} />
        </Labeled>
        <Labeled label="Kategori">
          <select key={filter.category_id} className="field" name="category_id" defaultValue={filter.category_id}>
            <option value="">Semua</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Labeled>
        <Labeled label="Stok">
          <select key={filter.low_stock} className="field" name="low_stock" defaultValue={filter.low_stock}>
            <option value="">Semua</option>
            <option value="true">Hanya yang menipis</option>
          </select>
        </Labeled>
      </FilterBar>
      <Table
        rows={products.items}
        empty="Tidak ada produk yang cocok."
        columns={[
          {
            title: "Produk",
            cell: (product) => (
              <>
                <Link href={`/produk/${product.id}`} className="font-medium text-beam hover:underline">
                  {product.name}
                </Link>
                <span className="block text-muted">{product.code}</span>
              </>
            ),
          },
          { title: "Kategori", cell: (product) => product.category },
          {
            title: "Status",
            cell: (product) => (
              <>
                {product.is_active ? <Badge tone="green">Aktif</Badge> : <Badge>Nonaktif</Badge>}{" "}
                {product.is_incomplete && <Badge tone="red">Belum lengkap</Badge>}
              </>
            ),
          },
          { title: "Harga beli", align: "right", cell: (product) => (hasUnknownCost(product) ? "Belum diisi" : rupiah(product.purchase_price)) },
          { title: "Harga jual", align: "right", cell: (product) => rupiah(product.selling_price) },
          {
            title: "Stok",
            align: "right",
            cell: (product) => (
              <>
                {product.stock <= product.minimum_stock && <Badge tone="red">Menipis</Badge>} {number(product.stock)}{" "}
                {product.unit}
              </>
            ),
          },
          {
            title: "Tindakan",
            align: "right",
            cell: (product) => <StockButton product={product} variant="ghost" />,
          },
        ]}
      />
      <Pagination page={products} path="/produk" params={filter} />
    </>
  );
}
