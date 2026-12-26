import type { Metadata } from "next";
import { Alert, FilterBar, Labeled, PageHeader } from "@/components/ui";
import { apiWithFilter, one } from "@/lib/api";
import { monthName, number, rupiah } from "@/lib/format";
import type { ProfitLoss } from "@/lib/types";

export const metadata: Metadata = { title: "Laba rugi" };

export default async function ProfitLossPage(props: PageProps<"/laporan/laba-rugi">) {
  const requested = one((await props.searchParams).month);
  const { data, error } = await apiWithFilter<ProfitLoss>("/reports/profit-loss", { month: requested });
  const month = data?.month ?? requested;

  return (
    <>
      <PageHeader title="Laba rugi" note={data && monthName(data.month)} />
      <FilterBar path="/laporan/laba-rugi">
        <Labeled label="Bulan (tahun-bulan)">
          <input
            key={month}
            className="field"
            type="month"
            name="month"
            pattern="[0-9]{4}-[0-9]{2}"
            placeholder="2026-01"
            defaultValue={month}
          />
        </Labeled>
      </FilterBar>
      {error && <Alert>{error}</Alert>}
      {data && (
        <section className="card max-w-2xl p-5">
          <dl className="divide-y divide-line tabular-nums">
            <Row label="Penjualan produk" value={rupiah(data.breakdown.product_revenue)} />
            <Row label="Penjualan jasa" value={rupiah(data.breakdown.service_revenue)} />
            <Row label="Penjualan kotor" value={rupiah(data.summary.gross_sales)} strong />
            <Row label="Diskon" value={rupiah(-Number(data.summary.discount))} />
            <Row label="Modal barang terjual (HPP)" value={rupiah(-Number(data.summary.cogs))} />
            <Row label="Laba kotor" value={rupiah(data.summary.gross_profit)} strong />
          </dl>
          <p className="mt-4 text-sm text-muted">
            Dari {number(data.summary.transactions)} transaksi. Pajak yang ditagih {rupiah(data.summary.tax)}, tidak
            dihitung sebagai laba. Uang yang diterima {rupiah(data.summary.net_sales)}.{" "}
            {Number(data.summary.refunded) > 0 &&
              `Semua angka sudah dikurangi retur ${rupiah(data.summary.refunded)}. `}
            Biaya lain seperti listrik dan
            gaji belum dicatat di sistem ini.
          </p>
        </section>
      )}
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 py-3 ${strong ? "text-lg font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="whitespace-nowrap">{value}</dd>
    </div>
  );
}
