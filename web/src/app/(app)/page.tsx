import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { BackupWarning } from "@/components/backup-status";
import { niceMax, SalesBars } from "@/components/chart";
import { Gauge } from "@/components/gauge";
import { Icon, type IconName } from "@/components/icons";
import { Rolling } from "@/components/rolling";
import { PageHeader } from "@/components/ui";
import { api, currentUser } from "@/lib/api";
import { number, rupiah } from "@/lib/format";
import type { BackupStatus, Dashboard, Page, Product } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user.can_view_reports) redirect("/kasir");
  const [data, backup, incomplete] = await Promise.all([
    api<Dashboard>("/dashboard"),
    user.role === "pemilik" ? api<BackupStatus>("/backup") : null,
    user.can_manage_stock ? api<Page<Product>>("/products", { incomplete: "true" }) : null,
  ]);
  const revenue = Number(data.today.revenue);
  const best = Math.max(0, ...data.sales_chart.map((day) => Number(day.revenue)));
  const empty = data.low_stock.filter((item) => item.stock <= 0).length;
  const low = data.low_stock.length - empty;
  // API mengirim paling banyak sepuluh barang.
  const count = (value: number) => (data.low_stock.length >= 10 ? `${value}+` : number(value));
  return (
    <>
      <PageHeader title="Dashboard">
        <Link href="/kasir" className="btn btn-primary">
          Buka kasir
        </Link>
      </PageHeader>
      {backup && <BackupWarning status={backup} />}
      <section
        aria-label="Hari ini"
        className="mb-5 grid items-center gap-6 rounded-3xl border border-line bg-panel p-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] sm:p-7 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-10"
      >
        <Gauge
          label="Omzet hari ini"
          value={revenue}
          text={rupiah(data.today.revenue)}
          max={niceMax(Math.max(best, revenue, 1_000_000))}
          mark={best > 0 ? best : undefined}
        />
        <div>
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <Reading label="Laba kotor hari ini" value={rupiah(data.today.profit)} large />
            <Reading label="Transaksi hari ini" value={number(data.today.transactions)} large />
            <Reading
              label="Omzet terbaik 7 hari"
              value={rupiah(best)}
              icon={<span className="size-0 border-x-6 border-t-9 border-x-transparent border-t-beam" />}
            />
            <Reading label="Produk dan jasa aktif" value={`${number(data.active_products)} + ${number(data.active_services)}`} />
          </dl>
          <ul className="mt-6 flex flex-wrap gap-x-7 gap-y-3 border-t border-line pt-5">
            <Telltale
              icon="alert"
              on={empty > 0 && "oil"}
              text={empty > 0 ? `${count(empty)} produk habis` : "Tidak ada yang habis"}
            />
            <Telltale
              icon="box"
              on={low > 0 && "lamp"}
              text={low > 0 ? `${count(low)} produk menipis` : "Stok cukup"}
            />
            {incomplete && (
              <Telltale
                icon="layers"
                on={incomplete.total > 0 && "lamp"}
                text={
                  incomplete.total > 0 ? (
                    <Link href="/produk/lengkapi" className="hover:text-lamp hover:underline">
                      {number(incomplete.total)} produk perlu dilengkapi
                    </Link>
                  ) : (
                    "Data produk lengkap"
                  )
                }
              />
            )}
            {backup && (
              <Telltale
                icon="shield"
                on={backup.backup_late || backup.copy_late || backup.error ? "lamp" : "go"}
                text={backup.backup_late || backup.copy_late || backup.error ? "Periksa cadangan" : "Cadangan aman"}
              />
            )}
          </ul>
        </div>
      </section>
      <SalesBars title="Omzet" days={data.sales_chart} />
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Stok menipis</h2>
          {data.low_stock.length === 0 && <p className="text-sm text-muted">Semua stok masih cukup.</p>}
          <ul className="divide-y divide-line text-sm">
            {data.low_stock.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  {user.can_manage_stock ? (
                    <Link href={`/produk/${item.id}`} className="block font-medium hover:text-lamp">
                      {item.name}
                    </Link>
                  ) : (
                    <span className="block font-medium">{item.name}</span>
                  )}
                  <span className="text-muted">Minimum {number(item.minimum_stock)}</span>
                </span>
                <StockLevel stock={item.stock} minimum={item.minimum_stock} unit={item.unit} />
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
  const top = Math.max(1, ...items.map((item) => item.quantity));
  return (
    <section className="card p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {items.length === 0 && <p className="text-sm text-muted">Belum ada penjualan.</p>}
      <ol className="divide-y divide-line text-sm">
        {items.map((item) => (
          <li key={`${item.id}-${item.name}`} className="relative flex justify-between gap-3 py-2.5">
            <span
              aria-hidden="true"
              className="level absolute -bottom-px left-0 h-0.5 bg-chart-1"
              style={{ width: `${(Math.max(0, item.quantity) / top) * 100}%` }}
            />
            <span>
              <span className="block font-medium">{item.name}</span>
              <span className="text-muted">{number(item.quantity)} terjual</span>
            </span>
            <span className="whitespace-nowrap tabular-nums">{rupiah(item.revenue)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Reading({ label, value, icon, large }: { label: string; value: string; icon?: React.ReactNode; large?: boolean }) {
  return (
    <div className="@container">
      <dt className="flex items-center gap-2 text-sm text-muted">
        {icon}
        {label}
      </dt>
      <dd className={large ? "text-[clamp(1.4rem,13cqi,2.4rem)] font-bold tracking-tight" : "text-xl font-semibold"}>
        <Rolling value={value} />
      </dd>
    </div>
  );
}

/** Lampu panel: menyala dengan warna artinya, padam bila tidak ada masalah. */
function Telltale({ icon, on, text }: { icon: IconName; on: "lamp" | "oil" | "go" | false; text: ReactNode }) {
  const colors = { lamp: "text-lamp", oil: "text-oil", go: "text-go" };
  return (
    <li className="flex items-center gap-2 text-sm font-medium">
      <span className={`telltale ${on ? colors[on] : "text-edge"}`}>
        <Icon name={icon} className="size-6" />
      </span>
      <span className={on ? "text-ink" : "text-muted"}>{text}</span>
    </li>
  );
}

/** Meteran bensin: sisa stok dibanding batas minimum. */
function StockLevel({ stock, minimum, unit }: { stock: number; minimum: number; unit: string }) {
  const filled = stock <= 0 ? 0 : Math.max(1, Math.round((stock / Math.max(1, minimum)) * 5));
  return (
    <span className="shrink-0 text-right">
      <span className={`block font-semibold tabular-nums ${stock <= 0 ? "text-oil" : ""}`}>
        {number(stock)} {unit}
      </span>
      <span aria-hidden="true" className="mt-1 flex justify-end gap-0.5">
        {[0, 1, 2, 3, 4].map((index) => (
          <span key={index} className={`h-1.5 w-3 rounded-[1px] ${index < filled ? "bg-lamp" : "bg-line"}`} />
        ))}
      </span>
    </span>
  );
}
