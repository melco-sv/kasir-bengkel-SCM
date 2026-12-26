import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Pagination, Table } from "@/components/ui";
import { api, one } from "@/lib/api";
import { dateTime, number, rupiah } from "@/lib/format";
import type { Page, Product } from "@/lib/types";

export const metadata: Metadata = { title: "Lengkapi produk" };

export default async function IncompleteProductsPage(props: PageProps<"/produk/lengkapi">) {
  const { page } = await props.searchParams;
  const products = await api<Page<Product>>("/products", { incomplete: "true", page: one(page) });
  return (
    <>
      <PageHeader
        title="Lengkapi produk"
        note="Barang yang ditambahkan dari kasir. Laba penjualannya baru tepat setelah harga beli diisi."
      >
        <Link href="/produk" className="btn btn-secondary">
          Semua produk
        </Link>
      </PageHeader>
      <Table
        rows={products.items}
        empty="Semua data produk sudah lengkap."
        columns={[
          {
            title: "Barang",
            cell: (product) => (
              <>
                <span className="font-medium">{product.name}</span>
                <span className="block text-muted">{product.code}</span>
              </>
            ),
          },
          {
            title: "Ditambahkan",
            cell: (product) => (
              <>
                {product.created_at && dateTime(product.created_at)}
                {product.added_by && <span className="block text-muted">oleh {product.added_by}</span>}
              </>
            ),
          },
          { title: "Kategori", cell: (product) => product.category },
          { title: "Harga jual", align: "right", cell: (product) => rupiah(product.selling_price) },
          { title: "Sisa stok", align: "right", cell: (product) => `${number(product.stock)} ${product.unit}` },
          {
            title: "Tindakan",
            align: "right",
            cell: (product) => (
              <Link href={`/produk/${product.id}`} className="btn btn-primary">
                Lengkapi<span className="sr-only"> {product.name}</span>
              </Link>
            ),
          },
        ]}
      />
      <Pagination page={products} path="/produk/lengkapi" />
    </>
  );
}
