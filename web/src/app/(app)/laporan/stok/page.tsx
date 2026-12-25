import type { Metadata } from "next";
import Link from "next/link";
import { Badge, FilterBar, Labeled, PageHeader, Pagination, Stat, Stats, Table } from "@/components/ui";
import { api, one } from "@/lib/api";
import { number, rupiah } from "@/lib/format";
import type { Category, StockReport } from "@/lib/types";

export const metadata: Metadata = { title: "Laporan stok" };

export default async function StockReportPage(props: PageProps<"/laporan/stok">) {
  const query = await props.searchParams;
  const filter = { category_id: one(query.category_id), low_stock: one(query.low_stock) };
  const [data, categories] = await Promise.all([
    api<StockReport>("/reports/stock", { ...filter, page: one(query.page) }),
    api<Category[]>("/categories"),
  ]);

  return (
    <>
      <PageHeader title="Laporan stok" />
      <FilterBar path="/laporan/stok">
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
      <Stats>
        <Stat label="Jumlah produk" value={number(data.summary.products)} />
        <Stat label="Stok menipis" value={number(data.summary.low_stock)} />
        <Stat label="Nilai stok" value={rupiah(data.summary.value)} />
      </Stats>
      <Table
        rows={data.products.items}
        empty="Tidak ada produk yang cocok."
        columns={[
          {
            title: "Produk",
            cell: (item) => (
              <Link href={`/produk/${item.id}`} className="font-medium text-blue-700 hover:underline">
                {item.name}
              </Link>
            ),
          },
          { title: "Kode", cell: (item) => item.code },
          { title: "Kategori", cell: (item) => item.category },
          {
            title: "Stok",
            align: "right",
            cell: (item) => (
              <>
                {item.stock <= item.minimum_stock && <Badge tone="red">Menipis</Badge>} {number(item.stock)} {item.unit}
              </>
            ),
          },
          { title: "Harga beli", align: "right", cell: (item) => rupiah(item.purchase_price) },
          { title: "Harga jual", align: "right", cell: (item) => rupiah(item.selling_price) },
        ]}
      />
      <Pagination page={data.products} path="/laporan/stok" params={filter} />
    </>
  );
}
