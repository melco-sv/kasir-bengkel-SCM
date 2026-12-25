import type { Metadata } from "next";
import Link from "next/link";
import { SalesBars } from "@/components/chart";
import { Badge, PageHeader, Stat, Stats } from "@/components/ui";
import { api } from "@/lib/api";
import { number, rupiah } from "@/lib/format";
import type { Dashboard } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const data = await api<Dashboard>("/dashboard");
  return (
    <>
      <PageHeader title="Dashboard">
        <Link href="/kasir" className="btn btn-primary">
          Buka kasir
        </Link>
      </PageHeader>
      <Stats>
        <Stat label="Omzet hari ini" value={rupiah(data.today.revenue)} />
        <Stat label="Laba kotor hari ini" value={rupiah(data.today.profit)} />
        <Stat label="Transaksi hari ini" value={number(data.today.transactions)} />
        <Stat label="Produk aktif" value={number(data.active_products)} note={`${data.active_services} jasa aktif`} />
      </Stats>
      <SalesBars title="Omzet" days={data.sales_chart} />
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Stok menipis</h2>
          {data.low_stock.length === 0 && <p className="text-sm text-gray-600">Semua stok masih cukup.</p>}
          <ul className="divide-y divide-gray-100 text-sm">
            {data.low_stock.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <Link href={`/produk/${item.id}`} className="min-w-0 hover:text-blue-700">
                  <span className="block font-medium">{item.name}</span>
                  <span className="text-gray-600">Minimum {number(item.minimum_stock)}</span>
                </Link>
                <Badge tone="red">
                  {number(item.stock)} {item.unit}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
        <TopList title="Produk terlaris" items={data.top_products} />
        <TopList title="Jasa terlaris" items={data.top_services} />
      </div>
    </>
  );
}

function TopList({ title, items }: { title: string; items: Dashboard["top_products"] }) {
  return (
    <section className="card p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {items.length === 0 && <p className="text-sm text-gray-600">Belum ada penjualan.</p>}
      <ol className="divide-y divide-gray-100 text-sm">
        {items.map((item) => (
          <li key={`${item.id}-${item.name}`} className="flex justify-between gap-3 py-2">
            <span>
              <span className="block font-medium">{item.name}</span>
              <span className="text-gray-600">{number(item.quantity)} terjual</span>
            </span>
            <span className="whitespace-nowrap tabular-nums">{rupiah(item.revenue)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
